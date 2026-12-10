// 像素字体的字：按物理像素直接画（正文和章节名各用一份）。created 2026-12-07 by Claude Fable 5.2；光标 / 选区 / 章节名 2026-12-07 by Claude Opus 5.5
//   user 12-07「液晶屏的效果看一下怎么做，之前jrb做的可能比较随意。你可以scrutinize一下」；同日「光标应该换成像素下划线」「标题的对齐和液晶效果也记得做」
//   「最好选区也能做成像素的效果」。
//   2026-12-08 Claude Fable 5.2：排版换成 pixel-layout.ts（一行 = 若干个有宽度的东西，单位是点；字宽从字体读），这里不再有「一个字一格」的假定；
//   加整面点阵屏（matrix，12864 那种，配 3 宽字体）。user 12-08「也有12864(或者更大）和1602两种模式」。
//   读书那一版是「浏览器排字 + CSS 渐变盖格子」：字清不清楚靠浏览器的抗锯齿模式，格子和字各自取整，设备像素比不是整数时对不上（那边直接不画点阵），
//   长章节上 WebKit 的渐变还会漏缝。这里照字体仓字模台液晶屏的做法：字的点阵从字体轮廓里取（pixel-glyphs.ts），每个点画成整数个物理像素的方块。
//
//   分工：
//     · 文本框（textarea）照旧在，字、光标、选区色都填成透明：输入、光标位置、选区、输入法组字、撤销全归它。
//     · 这一层是文本框定位祖先（.page）里一个绝对定位的盒子，盖在文本框的内容区上、垫在字底下，把同样的文字按格子画出来；
//       文字怎么折行由 pixel-layout.ts 算，文本框的 CSS 也调成按宽度硬折，两边折得一样。
//     · 只有每个字的宽度都知道的文字才这么画；有别的字符（表情、谚文、制表符……）或者两边行数对不上 → 这一层收起，文本框的字恢复可见，由浏览器排字。
//   画法：
//     · 每 TILE_ROWS 行一张 canvas（一块），只留屏幕附近的几块，滚远了收回（iPad 上 canvas 内存有上限）。
//     · canvas 的像素数 = 浏览器实际给它的物理像素数（ResizeObserver 的 device-pixel-content-box；没有这个接口的浏览器设备像素比都是整数，直接乘）。
//     · 液晶屏开着（dots）：cells 屏 = 每格左边 5 列 × 8 行画上没亮的点（1602 那种：字和字之间、行和行之间没有点）；
//       matrix 屏 = 每个字像素都画一个没亮的点，行和行之间也画（12864 那种）。亮的点盖在上面；
//       点和点之间的缝 = 点距的 10%（读书 0.2.36 定的比例），不到 1 个物理像素时画 1 个物理像素、按比例减淡。液晶屏关着：只画亮的点，实心方块。
//     · 光标 = 下划线光标：第 8 行（字形下面空着的那一行）亮一段，一闪一闪；cells 屏 5 个点，matrix 屏 = 光标后面那个字的宽度减 1。有选区、文本框没焦点时不画。
//     · 选区 = 反显：选中的那一段点亮成字色，字的点画成底色。
import { CELL_DOTS, DOT_ROWS, CELL_INK, layoutPixel, rowOf, xOf, firstUnplaceable, type PixelGrid, type PixelLayout, type PixelScreen } from "./pixel-layout.ts";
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
  /** 一行多少个点宽（字排在这个宽度里）。 */
  width(): number;
  /** 字左边还要多画多少个点宽的屏（章节名：字居中，左右两边都画点；cells 屏给 6 的倍数）。不给 = 0。 */
  lead?(): number;
  /** 哪种屏。 */
  screen(): PixelScreen;
  /** 整面点阵屏（matrix）开着液晶屏时，没有字的地方也铺上没亮的点，一直到纸（文本框的定位祖先）的底边（user 12-08「12864的话像素不应该是只到行末尾」）。不给 = 不铺。 */
  fillPage?(): boolean;
  /** 点阵来源；字体还没解析好 → null。 */
  glyphs(): PixelGlyphs | null;
  /** 画不画液晶屏的点阵（没亮的点 + 缝）。 */
  dots(): boolean;
  /** 不画点阵时字的颜色、底色（CSS 颜色串）。 */
  inkColor(): string;
  paperColor(): string;
  /** 这一层开 / 收的时候报一次。reason：char = 有不知道宽度的字符（detail = 那个字符）；rows = 和文本框的行数对不上。 */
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
  let L: PixelLayout | null = null, geoKey = "";   // 排版结果；null = 现在没有可画的文字
  let g: PixelGrid | null = null, total = 0, lead = 0, dots = false, screen: PixelScreen = "cells";   // total = 画的总点数（= lead + 字能排的点数）
  let gl: PixelGlyphs | null = null;
  let fillRows = 0;   // 铺到纸底一共要几行（place 里算）；0 = 不铺
  /** 这一层一共画几行：有字的行，或者铺到纸底的行数，取大的。 */
  const totalRows = (): number => Math.max(L ? L.starts.length : 0, fillRows);
  let pal = { ink: rgb(LCD_COLORS.ink), paper: rgb(LCD_COLORS.glass) };
  let sel = { a: -1, b: -1, focused: false };
  const tiles = new Map<number, Tile>(); const spare: HTMLCanvasElement[] = [];
  let strip: ImageData | null = null;   // 一行的像素（宽 = 整行，高 = 一行的高），反复用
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
    const w = total * G.k, h = TILE_ROWS * G.lineDots * G.k;
    el.width = w; el.height = h;
    el.style.top = `${i * TILE_ROWS * G.lineCss}px`; el.style.width = `${w / G.dpr}px`; el.style.height = `${TILE_ROWS * G.lineCss}px`;
    layer.insertBefore(el, caret);
    t = { el, index: i, drawn: new Array<string | undefined>(TILE_ROWS).fill(undefined), w, h };
    tiles.set(i, t); tileOf.set(el, t); observe(el);
    return t;
  }

  /** 字在一行里从第几个点画起（行高比 8 多出来的点，上面分一半，往下取整）。 */
  const topDots = (): number => Math.floor((g!.lineDots - DOT_ROWS) / 2);
  /** 一行里被选中的那一段 [起, 止)（从这一层左边数的点）；没有 = null。 */
  function rowSel(line: number): [number, number] | null {
    if (sel.a >= sel.b) return null;
    const s = L!.starts[line]!, e = L!.ends[line]!;
    const a = Math.max(sel.a, s), b = Math.min(sel.b, e);
    if (a >= b) return null;
    return [lead + xOf(L!, line, a, gl!.adv), lead + xOf(L!, line, b, gl!.adv)];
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

  /** 画一块里变了的行。一行的画布条 = 整行宽 × 一行高；字在里面从 topDots 那一行画起。 */
  function paintTile(t: Tile): void {
    const G = g!; if (!gl || !L) return;
    const cx = t.el.getContext("2d"); if (!cx) return;
    const k = G.k, W = total * k, H = G.lineDots * k, top = topDots(), matrix = screen === "matrix";
    if (!strip || strip.width !== W || strip.height !== H) strip = cx.createImageData(W, H);
    const px = new Uint32Array(strip.data.buffer), P = painter(px, W), n = L.starts.length, text = L.text, adv = gl.adv;
    const y0 = matrix ? 0 : top, y1 = matrix ? G.lineDots : top + DOT_ROWS;   // 没亮的点、反显占哪几行：整面点阵 = 整行高；字符屏 = 字的 8 行
    for (let r = 0; r < TILE_ROWS; r++) {
      const line = t.index * TILE_ROWS + r;
      const rs = line < n ? rowSel(line) : null;
      const want = line < n ? `${text.slice(L.starts[line]!, L.ends[line]!)}\u0000${rs ? rs.join(",") : ""}` : line < fillRows ? "\u0001" : undefined;   // \u0001 = 没有字、只铺点的行
      if (t.drawn[r] === want) continue;
      const y = r * G.lineDots * k;
      if (want === undefined) { cx.clearRect(0, y, W, H); t.drawn[r] = undefined; continue; }
      px.fill(0);
      if (dots) {
        if (matrix) { for (let gy = y0; gy < y1; gy++) for (let x = 0; x < total; x++) P.put(x * k, gy * k, P.off); }
        else for (let c = 0; c + CELL_INK <= total; c += CELL_DOTS) for (let gy = y0; gy < y1; gy++) for (let gx = 0; gx < CELL_INK; gx++) P.put((c + gx) * k, gy * k, P.off);
      }
      if (rs) for (let gy = y0; gy < y1; gy++) for (let x = rs[0]; x < rs[1] && x < total; x++) P.put(x * k, gy * k, P.ink);   // 反显：这一段点亮
      let x = lead;
      if (line < n) for (let i = L.starts[line]!, e = L.ends[line]!; i < e; ) {
        let cp = text.charCodeAt(i), len = 1;
        if (cp >= 0xd800 && cp <= 0xdbff) { const full = text.codePointAt(i)!; if (full > 0xffff) { cp = full; len = 2; } }
        const a = adv(cp) || CELL_DOTS;
        if (x + a > total) break;
        const bits = gl.rows(cp) ?? TOFU_ROWS;
        const col = rs != null && x >= rs[0] && x < rs[1] ? P.paper : P.ink;   // 选中的那一段里字的点画成底色
        for (let gy = 0; gy < DOT_ROWS; gy++) { const b = bits[gy]!; if (b) for (let gx = 0; gx < a; gx++) if (b & (1 << gx)) P.put((x + gx) * k, (top + gy) * k, col); }
        x += a; i += len;
      }
      cx.putImageData(strip, 0, y);
      t.drawn[r] = want;
    }
  }

  /** 光标画在哪：行、从这一层左边数第几个点、几个点宽。
   *  宽：cells 屏 5 个点；matrix 屏 = 光标后面那个字的宽度减 1（行尾 = 3）。光标在一行末尾、而这一行正好排满：下一行接着这一段 → 落到下一行开头
   *  （rowOf 就是这么找的）；这一段到头了 → 往左收，停在这一行最右边。 */
  function caretSpot(pos: number): { row: number; x: number; w: number } {
    const row = rowOf(L!, pos), adv = gl!.adv;
    let w = CELL_INK;
    if (screen === "matrix") { const cp = pos < L!.ends[row]! ? L!.text.codePointAt(pos)! : 0; w = (cp ? adv(cp) || CELL_DOTS : 4) - 1; }
    let x = lead + xOf(L!, row, pos, adv);
    if (x + w > total) x = Math.max(0, total - (screen === "matrix" ? w : CELL_DOTS));
    return { row, x, w };
  }
  let caretKey = "", blinkFlip = false;
  function paintCaret(): void {
    if (!on || !sel.focused || sel.a !== sel.b || !L || !gl) { caret.hidden = true; caretKey = ""; return; }
    const G = g!, k = G.k, { row, x, w: wd } = caretSpot(sel.b);
    caret.hidden = false;
    const key = `${row},${x},${wd}|${geoKey}`;
    if (key === caretKey) return;
    caretKey = key;
    const w = wd * k, h = k;
    if (caret.width !== w || caret.height !== h) { caret.width = w; caret.height = h; }
    const cx = caret.getContext("2d");
    if (cx) {
      const img = cx.createImageData(w, h), P = painter(new Uint32Array(img.data.buffer), w);
      for (let gx = 0; gx < wd; gx++) P.put(gx * k, 0, P.ink);
      cx.putImageData(img, 0, 0);
    }
    caret.style.width = `${w / G.dpr}px`; caret.style.height = `${h / G.dpr}px`;
    caret.style.left = `${(x * k) / G.dpr}px`;
    caret.style.top = `${row * G.lineCss + ((topDots() + DOT_ROWS - 1) * k) / G.dpr}px`;
    blinkFlip = !blinkFlip; caret.classList.toggle("blink-a", blinkFlip); caret.classList.toggle("blink-b", !blinkFlip);   // 挪了就从亮着开始闪：换一个同样的动画名 = 动画从头开始，不用强制重排
  }

  /** 选区 / 焦点变了：重画碰到的行和光标。 */
  function onSelection(): void {
    if (!on || !L) return;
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
    if (!on || !g || !L) return;
    const sc = d.scroller();
    if (sc !== listening) { listening?.removeEventListener("scroll", onScroll); sc.addEventListener("scroll", onScroll, { passive: true }); listening = sc; }
    const lr = layer.getBoundingClientRect(), sr = sc.getBoundingClientRect(), margin = Math.max(200, sr.height);
    const tileH = TILE_ROWS * g.lineCss, last = Math.max(0, Math.ceil(totalRows() / TILE_ROWS) - 1);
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
    const left = tr.left - hr.left - host.clientLeft + ta.clientLeft + (parseFloat(cs.paddingLeft) || 0) - lead * g!.dotCss;
    const top = tr.top - hr.top - host.clientTop + ta.clientTop + (parseFloat(cs.paddingTop) || 0);
    fillRows = 0;
    if (dots && screen === "matrix" && d.fillPage?.()) {
      // 铺到纸底 = 铺到文本框后面第一个显示出来的东西（子节目录、页脚那一行 ‹ 字数 ›）的上沿；都没有才到纸的内容底
      let bottom = host.clientHeight - (parseFloat(getComputedStyle(host).paddingBottom) || 0);
      for (let el: Element | null = ta; el && el !== host; el = el.parentElement)
        for (let s = el.nextElementSibling; s; s = s.nextElementSibling) {
          const r = s.getBoundingClientRect(), pos = getComputedStyle(s).position;
          if (r.height <= 0 || pos === "absolute" || pos === "fixed") continue;   // 液晶层自己、章节名那一份、浮着的钮不算
          const y = r.top - hr.top - host.clientTop;
          if (y >= top) bottom = Math.min(bottom, y);
        }
      fillRows = Math.max(0, Math.floor((bottom - top) / g!.lineCss + 1e-6));
    }
    const st = layer.style, w = `${total * g!.dotCss}px`, h = `${totalRows() * g!.lineCss}px`;
    if (st.left !== `${left}px`) st.left = `${left}px`;
    if (st.top !== `${top}px`) st.top = `${top}px`;
    if (st.width !== w) st.width = w;
    if (st.height !== h) st.height = h;
  }

  function sync(rowsInTextarea?: number): void {
    const G = d.grid(), glNow = d.glyphs();
    if (!G || !glNow || ta.getClientRects().length === 0) { L = null; setMode(false); return; }
    const nLead = Math.max(0, Math.round(d.lead?.() ?? 0)), nTotal = nLead + Math.max(1, Math.round(d.width())), nDots = d.dots(), nScreen = d.screen();
    const nPal = nDots ? { ink: rgb(LCD_COLORS.ink), paper: rgb(LCD_COLORS.glass) } : { ink: cssRgb(d.inkColor(), rgb(LCD_COLORS.ink)), paper: cssRgb(d.paperColor(), [255, 255, 255]) };
    const key = `${G.dpr}|${G.k}|${G.lineDots}|${G.lineCss}|${nLead}|${nTotal}|${nDots}|${nScreen}|${nPal.ink.join()}|${nPal.paper.join()}`;
    if (key !== geoKey || glNow !== gl) { dropAll(); geoKey = key; g = G; gl = glNow; total = nTotal; lead = nLead; dots = nDots; screen = nScreen; pal = nPal; L = null; strip = null; caretKey = ""; }
    const value = ta.value;
    if (!L || value !== L.text) {
      const bad = firstUnplaceable(value, glNow.adv);
      if (bad !== null) { L = null; setMode(false, "char", bad); return; }
      L = layoutPixel(value, total - lead, glNow.adv);
      sel.a = -1;   // 文字变了，选区的下标也跟着变了：让 onSelection 重新读
    }
    if (rowsInTextarea !== undefined && rowsInTextarea !== L.starts.length) {
      console.warn(`[lcd] row count differs from the textarea (${L.starts.length} drawn vs ${rowsInTextarea} laid out by the browser); falling back to browser text`);
      const detail = `${L.starts.length}/${rowsInTextarea}`; L = null; setMode(false, "rows", detail); return;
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
