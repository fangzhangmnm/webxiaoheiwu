// 像素字体的正文：按物理像素直接画。created 2026-12-07 by Claude Fable 5.2
//   user 12-07「液晶屏的效果看一下怎么做，之前jrb做的可能比较随意。你可以scrutinize一下」。
//   读书那一版是「浏览器排字 + CSS 渐变盖格子」：字清不清楚靠浏览器的抗锯齿模式，格子和字各自取整，设备像素比不是整数时对不上（那边直接不画点阵），
//   长章节上 WebKit 的渐变还会漏缝。这里照字体仓字模台液晶屏的做法：字的点阵从字体轮廓里取（pixel-glyphs.ts），每个点画成整数个物理像素的方块。
//
//   分工：
//     · 文本框（textarea）照旧在，字填成透明：光标、选区、输入法组字、撤销全归它。
//     · 这一层垫在文本框底下，把同样的文字按格子画出来。文字怎么折行由 pixel-grid.ts 算，文本框的 CSS 也调成按格子硬折，两边折得一样。
//     · 只有「每个字都正好占一格」的页面才这么画；有别的字符（表情、谚文、制表符……）或者两边行数对不上 → 这一层收起，文本框的字恢复可见，由浏览器排字。
//   画法：
//     · 每 TILE_ROWS 行一张 canvas（一块），只留屏幕附近的几块，滚远了收回（iPad 上 canvas 内存有上限）。
//     · canvas 的像素数 = 浏览器实际给它的物理像素数（ResizeObserver 的 device-pixel-content-box；没有这个接口的浏览器设备像素比都是整数，直接乘）。
//     · 液晶屏开着（dots）：每格左边 5 列 × 8 行画上没亮的点（1602 那种：字和字之间、行和行之间没有点），亮的点盖在上面；
//       点和点之间的缝 = 点距的 10%（读书 0.2.36 定的比例），不到 1 个物理像素时画 1 个物理像素、按比例减淡。
//     · 液晶屏关着：只画亮的点，实心方块，颜色跟正文。
import { CELL_W, CELL_H, GLYPH_W, layoutRows, type PixelGrid } from "./pixel-grid.ts";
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
  /** 一行几格。 */
  cols(): number;
  /** 点阵来源；字体还没解析好 → null。 */
  glyphs(): PixelGlyphs | null;
  /** 这段文字是不是每个字都占一格；不是 → 头一个不占一格的字符。 */
  check(text: string): string | null;
  /** 画不画液晶屏的点阵（没亮的点 + 缝）。 */
  dots(): boolean;
  /** 不画点阵时字的颜色（CSS 颜色串）。 */
  inkColor(): string;
  /** 这一层开 / 收的时候报一次。reason：char = 有不占一格的字符（detail = 那个字符）；rows = 和文本框的行数对不上。 */
  onMode?(on: boolean, reason?: "char" | "rows", detail?: string): void;
}
export interface Lcd {
  /** 文字或者格子可能变了：重排、重画变了的行。rowsInTextarea = 文本框实际排出来几行（给了就核对，对不上就收起这一层）。 */
  sync(rowsInTextarea?: number): void;
  /** 这一层现在是不是在画。 */
  active(): boolean;
}

interface Tile { el: HTMLCanvasElement; index: number; drawn: (string | undefined)[]; w: number; h: number }

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const pack = (c: readonly [number, number, number], a = 255): number => ((a << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;   // ImageData 的字节序是 RGBA，小端机上一个 32 位数 = ABGR

export function createLcd(d: LcdDeps): Lcd {
  const doc = d.textarea.ownerDocument;
  const layer = doc.createElement("div");
  layer.className = "lcd-layer"; layer.setAttribute("aria-hidden", "true");
  d.textarea.parentElement!.insertBefore(layer, d.textarea);

  let on = false;
  let text: string | null = null, rows: string[] = [], geoKey = "";
  let g: PixelGrid | null = null, cols = 0, dots = false, ink = 0;
  const tiles = new Map<number, Tile>(); const spare: HTMLCanvasElement[] = [];
  let strip: ImageData | null = null;   // 一行字的像素（宽 = 整行，高 = 8 个点），反复用
  let listening: HTMLElement | null = null, scrollQueued = false;

  // 浏览器实际给每块 canvas 多少物理像素（设备像素比不是整数时，CSS 尺寸换算过去可能差 1）：按它给的数开画布，才是一个画布像素对一个物理像素。
  let ro: ResizeObserver | null = null; const tileOf = new WeakMap<Element, Tile>();
  const View = doc.defaultView as (Window & typeof globalThis) | null;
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
  let state = "off:";
  function setMode(next: boolean, reason?: "char" | "rows", detail?: string): void {
    const st = next ? "on" : `off:${reason ?? ""}:${detail ?? ""}`;
    if (st === state) return;
    state = st; on = next;
    d.textarea.classList.toggle("lcd-ink", on);
    layer.hidden = !on;
    if (!on) dropAll();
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
    layer.appendChild(el);
    t = { el, index: i, drawn: new Array<string | undefined>(TILE_ROWS).fill(undefined), w, h };
    tiles.set(i, t); tileOf.set(el, t); observe(el);
    return t;
  }

  /** 画一块里变了的行。 */
  function paintTile(t: Tile): void {
    const G = g!, gl = d.glyphs(); if (!gl) return;
    const cx = t.el.getContext("2d"); if (!cx) return;
    const k = G.k, W = cols * CELL_W * k, H = CELL_H * k, top = ((G.lineDots - CELL_H) / 2) * k;
    if (!strip || strip.width !== W || strip.height !== H) strip = cx.createImageData(W, H);
    const px = new Uint32Array(strip.data.buffer);
    // 缝：点距的 10%；不到 1 个物理像素时画 1 个、按比例减淡。一个点只有 1 个物理像素时不画缝（整个点都成了缝）。
    const seam = dots && k >= 2 ? LCD_SEAM_RATIO * k : 0, seamPx = seam > 0 ? Math.max(1, Math.round(seam)) : 0, fade = seam > 0 ? Math.min(1, seam) : 0;
    const body = k - seamPx, edgeA = Math.round(255 * (1 - fade));
    const offC = rgb(LCD_COLORS.off), inkC = dots ? rgb(LCD_COLORS.ink) : ([ink & 255, (ink >> 8) & 255, (ink >> 16) & 255] as [number, number, number]);
    const offFull = pack(offC), offEdge = edgeA > 0 ? pack(offC, edgeA) : 0, inkFull = pack(inkC), inkEdge = edgeA > 0 ? pack(inkC, edgeA) : 0;
    const dot = (x0: number, y0: number, full: number, edge: number): void => {
      for (let yy = 0; yy < k; yy++) {
        const row = (y0 + yy) * W + x0, inBody = yy < body;
        for (let xx = 0; xx < k; xx++) px[row + xx] = inBody && xx < body ? full : edge;
      }
    };
    for (let r = 0; r < TILE_ROWS; r++) {
      const line = t.index * TILE_ROWS + r, want = line < rows.length ? rows[line] : undefined;
      if (t.drawn[r] === want) continue;
      const y = r * G.lineDots * k + top;
      if (want === undefined) { cx.clearRect(0, y, W, H); t.drawn[r] = undefined; continue; }
      px.fill(0);
      if (dots) for (let c = 0; c < cols; c++) for (let gy = 0; gy < CELL_H; gy++) for (let gx = 0; gx < GLYPH_W; gx++) dot((c * CELL_W + gx) * k, gy * k, offFull, offEdge);
      let c = 0;
      for (const ch of want) {
        if (c >= cols) break;
        const cp = ch.codePointAt(0)!, bits = gl.rows(cp) ?? TOFU_ROWS;
        for (let gy = 0; gy < CELL_H; gy++) { const b = bits[gy]!; if (b) for (let gx = 0; gx < CELL_W; gx++) if (b & (1 << gx)) dot((c * CELL_W + gx) * k, gy * k, inkFull, inkEdge); }
        c++;
      }
      cx.putImageData(strip, 0, y);
      t.drawn[r] = want;
    }
  }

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

  function sync(rowsInTextarea?: number): void {
    const G = d.grid(), gl = d.glyphs();
    if (!G || !gl || d.textarea.getClientRects().length === 0) { text = null; setMode(false); return; }
    const nCols = d.cols(), nDots = d.dots(), inkCss = nDots ? "" : d.inkColor();
    const key = `${G.dpr}|${G.k}|${G.lineDots}|${G.lineCss}|${nCols}|${nDots}|${inkCss}`;
    const value = d.textarea.value;
    if (key !== geoKey) {
      dropAll(); geoKey = key; g = G; cols = nCols; dots = nDots; text = null; strip = null;
      if (!nDots) { const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(inkCss); ink = m ? pack([+m[1]!, +m[2]!, +m[3]!]) : pack(rgb(LCD_COLORS.ink)); }
      layer.style.setProperty("--lcd-row", `${G.lineCss}px`);
    }
    if (value !== text) {
      const bad = d.check(value);
      if (bad !== null) { text = null; rows = []; setMode(false, "char", bad); return; }
      text = value; rows = layoutRows(value, cols);
    }
    if (rowsInTextarea !== undefined && rowsInTextarea !== rows.length) {
      console.warn(`[lcd] row count differs from the textarea (${rows.length} drawn vs ${rowsInTextarea} laid out by the browser); falling back to browser text`);
      text = null; setMode(false, "rows", `${rows.length}/${rowsInTextarea}`); return;
    }
    if (rowsInTextarea === undefined && state.startsWith("off:rows")) return;   // 上次行数没对上：等下一次带行数的核对
    setMode(true);
    // 这一层的盒子正好盖住文本框里有字的那几行（高度用负的下边距还回去，不占地方）；最后一块画布伸出去的部分被裁掉，不撑长纸
    const hpx = `${rows.length * G.lineCss}px`;
    if (layer.style.height !== hpx) { layer.style.height = hpx; layer.style.marginBottom = `-${hpx}`; }
    ensureTiles();
  }
  return { sync, active: () => on };
}
