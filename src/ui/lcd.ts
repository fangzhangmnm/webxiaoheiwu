// 像素字体的字：按物理像素直接画（正文和章节名各用一份）。created 2026-12-07 by Claude Fable 5.2；光标 / 选区 / 章节名 2026-12-07 by Claude Opus 5.5
//   user 12-07「液晶屏的效果看一下怎么做，之前jrb做的可能比较随意。你可以scrutinize一下」；同日「光标应该换成像素下划线」「标题的对齐和液晶效果也记得做」
//   「最好选区也能做成像素的效果」。
//   读书那一版是「浏览器排字 + CSS 渐变盖格子」：字清不清楚靠浏览器的抗锯齿模式，格子和字各自取整，设备像素比不是整数时对不上（那边直接不画点阵），
//   长章节上 WebKit 的渐变还会漏缝。这里照字体仓字模台液晶屏的做法：字的点阵从字体轮廓里取（pixel-glyphs.ts），每个点画成整数个物理像素的方块。
//
//   分工：
//     · 文本框（textarea）照旧在，字、光标、选区色都填成透明：输入、光标位置、选区、输入法组字、撤销全归它。
//     · 这一层是文本框定位祖先（.page）里一个绝对定位的盒子，盖在文本框的内容区上、垫在字底下，把同样的文字按格子画出来；
//       文字怎么折行由 pixel-grid.ts 算，文本框的 CSS 也调成按格子硬折，两边折得一样。
//     · 只有「每个字都正好占一格」的文字才这么画；有别的字符（表情、谚文、制表符……）或者两边行数对不上 → 这一层收起，文本框的字恢复可见，由浏览器排字。
//   画法：
//     · 每 TILE_ROWS 行一张 canvas（一块），只留屏幕附近的几块，滚远了收回（iPad 上 canvas 内存有上限）。
//     · canvas 的像素数 = 浏览器实际给它的物理像素数（ResizeObserver 的 device-pixel-content-box；没有这个接口的浏览器设备像素比都是整数，直接乘）。
//     · 液晶屏开着（dots）：每格左边 5 列 × 8 行画上没亮的点（1602 那种：字和字之间、行和行之间没有点），亮的点盖在上面；
//       点和点之间的缝 = 点距的 10%（读书 0.2.36 定的比例），不到 1 个物理像素时画 1 个物理像素、按比例减淡。液晶屏关着：只画亮的点，实心方块。
//     · 光标 = 1602 的下划线光标：所在那一格第 8 行（字形下面空着的那一行）亮 5 个点，一闪一闪；有选区、文本框没焦点时不画。
//     · 选区 = 反显：选中的格子整格 6 × 8 个点亮成字色，字的点画成底色。
import { CELL_W, CELL_H, GLYPH_W, layoutRowsAt, type PixelGrid } from "./pixel-grid.ts";
import { TOFU_ROWS, type PixelGlyphs } from "./pixel-glyphs.ts";

/** 字模台主液晶屏的三个色：底、没亮的点、亮的点。 */
export const LCD_COLORS = { glass: "#B9C98A", off: "#ADBE7E", ink: "#1D2A12" } as const;
/** 点和点之间的缝占点距的比例（真 1602 约 9%）。 */
export const LCD_SEAM_RATIO = 0.1;
const TILE_ROWS = 12;

export interface LcdDeps {
  textarea: HTMLTextAreaElement;
  /** 滚动容器（纸在小窗里时是小窗的 body）。 */
  scroller(): HTMLElement;
  /** 现在的格子；不是像素字体 → null。 */
  grid(): PixelGrid | null;
  /** 一行几格（字排在这些格里）。 */
  cols(): number;
  /** 字左边还要多画几格没亮的点（章节名：字居中，左右两边都画点）。不给 = 0。 */
  lead?(): number;
  /** 点阵来源；字体还没解析好 → null。 */
  glyphs(): PixelGlyphs | null;
  /** 这段文字是不是每个字都占一格；不是 → 头一个不占一格的字符。 */
  check(text: string): string | null;
  /** 画不画液晶屏的点阵（没亮的点 + 缝）。 */
  dots(): boolean;
  /** 不画点阵时字的颜色、底色（CSS 颜色串）。 */
  inkColor(): string;
  paperColor(): string;
  /** 这一层开 / 收的时候报一次。reason：char = 有不占一格的字符（detail = 那个字符）；rows = 和文本框的行数对不上。 */
  onMode?(on: boolean, reason?: "char" | "rows", detail?: string): void;
}
export interface Lcd {
  /** 文字、格子或者位置可能变了：重排、重画变了的行。rowsInTextarea = 文本框实际排出来几行（给了就核对，对不上就收起这一层）。 */
  sync(rowsInTextarea?: number): void;
  /** 这一层现在是不是在画。 */
  active(): boolean;
}

interface Tile { el: HTMLCanvasElement; index: number; drawn: (string | undefined)[]; w: number; h: number }
type Rgb = [number, number, number];

const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const cssRgb = (css: string, fb: Rgb): Rgb => { const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(css); return m ? [+m[1]!, +m[2]!, +m[3]!] : fb; };
const pack = (c: Rgb, a = 255): number => ((a << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;   // ImageData 的字节序是 RGBA，小端机上一个 32 位数 = ABGR

export function createLcd(d: LcdDeps): Lcd {
  const ta = d.textarea, doc = ta.ownerDocument;
  const layer = doc.createElement("div");
  layer.className = "lcd-layer"; layer.setAttribute("aria-hidden", "true"); layer.hidden = true;
  const caret = doc.createElement("canvas"); caret.className = "lcd-caret"; caret.hidden = true; layer.appendChild(caret);

  let on = false, state = "off:";
  let text: string | null = null, rows: string[] = [], starts: number[] = [], geoKey = "";
  let g: PixelGrid | null = null, cols = 0, lead = 0, dots = false;   // cols = 画的总格数（= lead + 字能排的格数）
  let pal = { ink: rgb(LCD_COLORS.ink), paper: rgb(LCD_COLORS.glass) };
  let sel = { a: -1, b: -1, focused: false };
  const tiles = new Map<number, Tile>(); const spare: HTMLCanvasElement[] = [];
  let strip: ImageData | null = null;   // 一行字的像素（宽 = 整行，高 = 8 个点），反复用
  let listening: HTMLElement | null = null, scrollQueued = false;
  const View = doc.defaultView as (Window & typeof globalThis) | null;

  // 浏览器实际给每块 canvas 多少物理像素（设备像素比不是整数时，CSS 尺寸换算过去可能差 1）：按它给的数开画布，才是一个画布像素对一个物理像素。
  let ro: ResizeObserver | null = null; const tileOf = new WeakMap<Element, Tile>();
  if (View && typeof View.ResizeObserver === "function") {
    ro = new View.ResizeObserver((entries) => {
      for (const e of entries) {
        const box = (e as ResizeObserverEntry & { devicePixelContentBoxSize?: readonly ResizeObserverSize[] }).devicePixelContentBoxSize?.[0];
        if (!box) continue;
        const t = tileOf.get(e.target); if (!t) continue;
        const w = Math.round(box.inlineSize), h = Math.round(box.blockSize);
        if (w > 0 && h > 0 && (w !== t.w || h !== t.h)) { t.w = w; t.h = h; t.el.width = w; t.el.height = h; t.drawn.fill(undefined); paintTile(t); }
      }
    });
  }
  function observe(el: HTMLCanvasElement): void {
    if (!ro) return;
    try { ro.observe(el, { box: "device-pixel-content-box" as ResizeObserverBoxOptions }); } catch { /* 没有这个接口的浏览器（WebKit）设备像素比是整数，预先算的尺寸就是准的 */ }
  }

  /** state：on，或者 off 加原因。rows 这个原因是粘住的：要等下一次带行数的核对通过才回来（不然每敲一个字来回切）。 */
  function setMode(next: boolean, reason?: "char" | "rows", detail?: string): void {
    const st = next ? "on" : `off:${reason ?? ""}:${detail ?? ""}`;
    if (st === state) return;
    state = st; on = next;
    ta.classList.toggle("lcd-ink", on);
    layer.hidden = !on;
    if (!on) { dropAll(); caret.hidden = true; caretKey = ""; }
    d.onMode?.(on, reason, detail);
  }
  function dropAll(): void { for (const t of tiles.values()) release(t); tiles.clear(); }
  function release(t: Tile): void { ro?.unobserve(t.el); t.el.width = 0; t.el.height = 0; t.el.remove(); if (spare.length < 12) spare.push(t.el); }   // 宽高先清零：WebKit 才马上放掉这块画布的内存

  function tileFor(i: number): Tile {
    let t = tiles.get(i); if (t) return t;
    const G = g!, el = spare.pop() ?? doc.createElement("canvas");
    const w = cols * CELL_W * G.k, h = TILE_ROWS * G.lineDots * G.k;
    el.width = w; el.height = h;
    el.style.top = `${i * TILE_ROWS * G.lineCss}px`; el.style.width = `${w / G.dpr}px`; el.style.height = `${TILE_ROWS * G.lineCss}px`;
    layer.insertBefore(el, caret);
    t = { el, index: i, drawn: new Array<string | undefined>(TILE_ROWS).fill(undefined), w, h };
    tiles.set(i, t); tileOf.set(el, t); observe(el);
    return t;
  }

  /** 字在一行里从第几个点画起（行高比 8 多出来的点，上面分一半，往下取整）。 */
  const topDots = (): number => Math.floor((g!.lineDots - CELL_H) / 2);
  /** 一行里被选中的格子 [起, 止)（这一行的格号）；没有 = null。 */
  function rowSel(line: number): [number, number] | null {
    if (sel.a >= sel.b) return null;
    const s = starts[line]!, e = s + rows[line]!.length;
    const a = Math.max(sel.a, s), b = Math.min(sel.b, e);
    if (a >= b) return null;
    return [lead + Array.from(text!.slice(s, a)).length, lead + Array.from(text!.slice(s, b)).length];   // 下标是 UTF-16，格号按码点数
  }

  /** 一个点怎么画：put(x0, y0, 颜色对) 把一个 k × k 的点写进像素数组；颜色对 = [点心, 缝]（缝 = 点的颜色按比例淡掉，透出底色）。 */
  function painter(px: Uint32Array, W: number): { put: (x0: number, y0: number, c: readonly [number, number]) => void; off: [number, number]; ink: [number, number]; paper: [number, number] } {
    const k = g!.k;
    const seam = dots && k >= 2 ? LCD_SEAM_RATIO * k : 0, seamPx = seam > 0 ? Math.max(1, Math.round(seam)) : 0, fade = seam > 0 ? Math.min(1, seam) : 0;
    const body = k - seamPx, edgeA = Math.round(255 * (1 - fade));
    const two = (c: Rgb): [number, number] => [pack(c), edgeA > 0 ? pack(c, edgeA) : 0];
    const put = (x0: number, y0: number, c: readonly [number, number]): void => {
      for (let yy = 0; yy < k; yy++) {
        const row = (y0 + yy) * W + x0, inBody = yy < body;
        for (let xx = 0; xx < k; xx++) px[row + xx] = inBody && xx < body ? c[0] : c[1];
      }
    };
    return { put, off: two(rgb(LCD_COLORS.off)), ink: two(pal.ink), paper: two(pal.paper) };
  }

  /** 画一块里变了的行。 */
  function paintTile(t: Tile): void {
    const G = g!, gl = d.glyphs(); if (!gl) return;
    const cx = t.el.getContext("2d"); if (!cx) return;
    const k = G.k, W = cols * CELL_W * k, H = CELL_H * k, top = topDots() * k;
    if (!strip || strip.width !== W || strip.height !== H) strip = cx.createImageData(W, H);
    const px = new Uint32Array(strip.data.buffer), P = painter(px, W);
    for (let r = 0; r < TILE_ROWS; r++) {
      const line = t.index * TILE_ROWS + r;
      const rs = line < rows.length ? rowSel(line) : null;
      const want = line < rows.length ? `${rows[line]}\u0000${rs ? rs.join(",") : ""}` : undefined;
      if (t.drawn[r] === want) continue;
      const y = r * G.lineDots * k + top;
      if (want === undefined) { cx.clearRect(0, y, W, H); t.drawn[r] = undefined; continue; }
      px.fill(0);
      if (dots) for (let c = 0; c < cols; c++) for (let gy = 0; gy < CELL_H; gy++) for (let gx = 0; gx < GLYPH_W; gx++) P.put((c * CELL_W + gx) * k, gy * k, P.off);
      if (rs) for (let c = rs[0]; c < rs[1]; c++) for (let gy = 0; gy < CELL_H; gy++) for (let gx = 0; gx < CELL_W; gx++) P.put((c * CELL_W + gx) * k, gy * k, P.ink);   // 反显：整格点亮
      let c = lead;
      for (const ch of rows[line]!) {
        if (c >= cols) break;
        const bits = gl.rows(ch.codePointAt(0)!) ?? TOFU_ROWS;
        const col = rs != null && c >= rs[0] && c < rs[1] ? P.paper : P.ink;   // 选中的格子里字的点画成底色
        for (let gy = 0; gy < CELL_H; gy++) { const b = bits[gy]!; if (b) for (let gx = 0; gx < CELL_W; gx++) if (b & (1 << gx)) P.put((c * CELL_W + gx) * k, gy * k, col); }
        c++;
      }
      cx.putImageData(strip, 0, y);
      t.drawn[r] = want;
    }
  }

  /** 光标所在的格。光标在一行末尾、而这一行正好排满：下一行接着这一段 → 落到下一行开头；这一段到头了 → 停在这一行最后一格。 */
  function caretCell(pos: number): { row: number; col: number } {
    let row = 0; while (row + 1 < rows.length && starts[row + 1]! <= pos) row++;
    let col = lead + Array.from(text!.slice(starts[row]!, pos)).length;
    if (col >= cols) col = cols - 1;
    return { row, col };
  }
  let caretKey = "", blinkFlip = false;
  function paintCaret(): void {
    if (!on || !sel.focused || sel.a !== sel.b || text === null) { caret.hidden = true; caretKey = ""; return; }
    const G = g!, k = G.k, { row, col } = caretCell(sel.b);
    caret.hidden = false;
    const key = `${row},${col}|${geoKey}`;
    if (key === caretKey) return;
    caretKey = key;
    const w = GLYPH_W * k, h = k;
    if (caret.width !== w || caret.height !== h) { caret.width = w; caret.height = h; }
    const cx = caret.getContext("2d");
    if (cx) {
      const img = cx.createImageData(w, h), P = painter(new Uint32Array(img.data.buffer), w);
      for (let gx = 0; gx < GLYPH_W; gx++) P.put(gx * k, 0, P.ink);
      cx.putImageData(img, 0, 0);
    }
    caret.style.width = `${w / G.dpr}px`; caret.style.height = `${h / G.dpr}px`;
    caret.style.left = `${(col * CELL_W * k) / G.dpr}px`;
    caret.style.top = `${row * G.lineCss + ((topDots() + CELL_H - 1) * k) / G.dpr}px`;
    blinkFlip = !blinkFlip; caret.classList.toggle("blink-a", blinkFlip); caret.classList.toggle("blink-b", !blinkFlip);   // 挪了就从亮着开始闪：换一个同样的动画名 = 动画从头开始，不用强制重排
  }

  /** 选区 / 焦点变了：重画碰到的行和光标。 */
  function onSelection(): void {
    if (!on || text === null) return;
    const focused = doc.activeElement === ta;
    const s0 = ta.selectionStart ?? 0, s1 = ta.selectionEnd ?? 0, a = Math.min(s0, s1), b = Math.max(s0, s1);
    if (a === sel.a && b === sel.b && focused === sel.focused) return;
    sel = { a, b, focused };
    if (!syncing) { for (const t of tiles.values()) paintTile(t); paintCaret(); }   // sync 里面：画块之后再画光标（ensureTiles 先读位置，再写光标的样式，省一次重排）
  }
  let syncing = false;
  doc.addEventListener("selectionchange", onSelection);
  for (const ev of ["select", "focus", "blur", "keyup", "pointerup"]) ta.addEventListener(ev, onSelection);

  /** 屏幕附近要哪几块：没有的补上，远的收回，然后把变了的行画掉。 */
  function ensureTiles(): void {
    if (!on || !g) return;
    const sc = d.scroller();
    if (sc !== listening) { listening?.removeEventListener("scroll", onScroll); sc.addEventListener("scroll", onScroll, { passive: true }); listening = sc; }
    const lr = layer.getBoundingClientRect(), sr = sc.getBoundingClientRect(), margin = Math.max(200, sr.height);
    const tileH = TILE_ROWS * g.lineCss, last = Math.max(0, Math.ceil(rows.length / TILE_ROWS) - 1);
    const a = Math.max(0, Math.min(last, Math.floor((sr.top - margin - lr.top) / tileH))), b = Math.max(0, Math.min(last, Math.floor((sr.bottom + margin - lr.top) / tileH)));
    for (const [i, t] of tiles) if (i < a || i > b) { release(t); tiles.delete(i); }
    for (let i = a; i <= b; i++) paintTile(tileFor(i));
  }
  function onScroll(): void {
    if (scrollQueued || !on) return;
    scrollQueued = true;
    (View ?? window).requestAnimationFrame(() => { scrollQueued = false; ensureTiles(); });
  }

  /** 这一层盖在文本框的内容区上：位置相对文本框的定位祖先（.page）算，宽高 = 格子数（画布伸出去的部分被裁掉）。 */
  function place(): void {
    const host = ta.offsetParent as HTMLElement | null; if (!host) return;
    if (layer.parentElement !== host) host.appendChild(layer);
    const cs = getComputedStyle(ta), tr = ta.getBoundingClientRect(), hr = host.getBoundingClientRect();
    const left = tr.left - hr.left - host.clientLeft + ta.clientLeft + (parseFloat(cs.paddingLeft) || 0) - lead * g!.cellCss;
    const top = tr.top - hr.top - host.clientTop + ta.clientTop + (parseFloat(cs.paddingTop) || 0);
    const st = layer.style, w = `${cols * g!.cellCss}px`, h = `${rows.length * g!.lineCss}px`;
    if (st.left !== `${left}px`) st.left = `${left}px`;
    if (st.top !== `${top}px`) st.top = `${top}px`;
    if (st.width !== w) st.width = w;
    if (st.height !== h) st.height = h;
  }

  function sync(rowsInTextarea?: number): void {
    const G = d.grid(), gl = d.glyphs();
    if (!G || !gl || ta.getClientRects().length === 0) { text = null; setMode(false); return; }
    const nLead = Math.max(0, Math.round(d.lead?.() ?? 0)), nText = d.cols(), nCols = nLead + nText, nDots = d.dots();
    const nPal = nDots ? { ink: rgb(LCD_COLORS.ink), paper: rgb(LCD_COLORS.glass) } : { ink: cssRgb(d.inkColor(), rgb(LCD_COLORS.ink)), paper: cssRgb(d.paperColor(), [255, 255, 255]) };
    const key = `${G.dpr}|${G.k}|${G.lineDots}|${G.lineCss}|${nLead}|${nCols}|${nDots}|${nPal.ink.join()}|${nPal.paper.join()}`;
    if (key !== geoKey) { dropAll(); geoKey = key; g = G; cols = nCols; lead = nLead; dots = nDots; pal = nPal; text = null; strip = null; caretKey = ""; }
    const value = ta.value;
    if (value !== text) {
      const bad = d.check(value);
      if (bad !== null) { text = null; rows = []; starts = []; setMode(false, "char", bad); return; }
      text = value; ({ rows, starts } = layoutRowsAt(value, cols - lead));
      sel.a = -1;   // 文字变了，选区的下标也跟着变了：让 onSelection 重新读
    }
    if (rowsInTextarea !== undefined && rowsInTextarea !== rows.length) {
      console.warn(`[lcd] row count differs from the textarea (${rows.length} drawn vs ${rowsInTextarea} laid out by the browser); falling back to browser text`);
      text = null; setMode(false, "rows", `${rows.length}/${rowsInTextarea}`); return;
    }
    if (rowsInTextarea === undefined && state.startsWith("off:rows")) return;   // 上次行数没对上：等下一次带行数的核对
    setMode(true);
    place();
    syncing = true; try { onSelection(); } finally { syncing = false; }
    ensureTiles();
    paintCaret();
  }
  return { sync, active: () => on };
}
