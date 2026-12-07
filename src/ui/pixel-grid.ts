// 像素字体的格子：一个字像素占几个物理像素、字号、行高、一行几格、文字怎么落进格子。纯函数，不碰 DOM。created 2026-12-07 by Claude Fable 5.2
//   字体 = TinyChinese（vendor/fonts/README.md）：每个字一格，格子 6×8 个字像素，汉字守在左上 5×7。
//   规矩（照字模台的液晶屏和读书 0.2.31 起 user 定的那几条）：
//     · 一个字像素 = 整数个物理像素（k）。字号 = 8k ÷ 设备像素比，所以任何缩放比例下每个点都是整块的方块。
//     · 行高 = 整数个字像素（行宽 28 / 20 / 14 档 = 9 / 10 / 12；user 12-07「像素的话感觉行距有点太高了」，原来是 12 / 14 / 16）。
//     · 一行 = 整数格，按格子硬折：不避头尾、不按词折（字符液晶屏就是这样）。
//   文字 → 行 这一步和浏览器里那个看不见字的文本框必须折得一模一样（文本框管光标、选区、输入法；字由 lcd.ts 画）。
//   所以只有「每个字都正好占一格」的文字才走格子（fitsGrid）；有别的字符的页面退回浏览器自己排字。
import { PIXEL_TOFU_RANGES } from "../pixel-font.gen.ts";

/** 一格的宽、高（字像素），和汉字实际占的宽。 */
export const CELL_W = 6, CELL_H = 8, GLYPH_W = 5;

export interface PixelGrid {
  /** 设备像素比。 */
  dpr: number;
  /** 一个字像素 = 几个物理像素。 */
  k: number;
  /** 字号（CSS px）= 8k ÷ dpr。 */
  fontCss: number;
  /** 一格的宽（CSS px）= 6k ÷ dpr。 */
  cellCss: number;
  /** 一行的高（字像素，≥ 8）。 */
  lineDots: number;
  /** 一行的高（CSS px），已经取到浏览器排版能表示的最近值（1/64 px）。 */
  lineCss: number;
}

/** 浏览器排版的最小单位是 1/64 CSS px：行高先取到这个精度，自己算的位置才和它排出来的对得上。 */
const q64 = (v: number): number => Math.round(v * 64) / 64;

/** 每档行宽的行高（字像素）。字形 7 行 + 光标行 1 行，再往下空 1 / 2 / 4 个点。 */
export const PIXEL_LINE_DOTS: Readonly<Record<number, number>> = { 28: 9, 20: 10, 14: 12 };

/** basePx = 这台设备上像素字体的基准字号（CSS px，字号档为「标准」时）；scale = 字号档；lineDots = 一行几个字像素高（PIXEL_LINE_DOTS）。 */
export function pixelGrid(o: { dpr: number; basePx: number; scale: number; lineDots: number }): PixelGrid {
  const dpr = o.dpr > 0 ? o.dpr : 1;
  const k = Math.max(1, Math.round((o.basePx * o.scale * dpr) / CELL_H));
  const lineDots = Math.max(CELL_H, Math.round(o.lineDots));
  return { dpr, k, fontCss: (CELL_H * k) / dpr, cellCss: (CELL_W * k) / dpr, lineDots, lineCss: q64((lineDots * k) / dpr) };
}

/** 文本框宽 width（CSS px）里排几格，一共要垫掉多少宽度（调用方左右各垫一半）。留半格余量：浏览器那边不管怎么取整，都正好排得下 cols 格、排不下 cols + 1 格。 */
export function columnsFor(width: number, cellCss: number): { cols: number; padRight: number } {
  const cols = Math.max(1, Math.floor(width / cellCss - 0.5));
  return { cols, padRight: Math.max(0, width - (cols + 0.5) * cellCss) };
}

const inTofu = (cp: number): boolean => { for (const [a, b] of PIXEL_TOFU_RANGES) if (cp >= a && cp <= b) return true; return false; };

/** 判断一段文字是不是每个字都正好占一格。has(cp) = 像素字体里有没有这个码位。
 *  占一格的：像素字体里有的，或者落在缺字方框盖住的区间里的。换行不算字。
 *  别的（表情、谚文、制表符、组合符号……）浏览器会换别的字体、宽度不定 → 返回头一个这样的字符；全都占一格 → null。 */
export function makeGridCheck(has: (cp: number) => boolean): (text: string) => string | null {
  const bmp = new Uint8Array(0x10000);   // 0 = 没查过，1 = 占一格，2 = 不是
  const ok = (cp: number): boolean => {
    if (cp > 0xffff) return has(cp) || inTofu(cp);
    let v = bmp[cp]!; if (v === 0) { v = has(cp) || inTofu(cp) ? 1 : 2; bmp[cp] = v; }
    return v === 1;
  };
  return (text) => {
    for (let i = 0; i < text.length; i++) {
      let cp = text.charCodeAt(i);
      if (cp === 10) continue;
      if (cp >= 0xd800 && cp <= 0xdbff) { cp = text.codePointAt(i)!; if (cp > 0xffff) { if (!ok(cp)) return String.fromCodePoint(cp); i++; continue; } }
      if (!ok(cp)) return String.fromCodePoint(cp);
    }
    return null;
  };
}

/** 文字 → 一行一行（每行最多 cols 个字），连同每行在原文里从哪个下标（UTF-16）开始。按换行分段，每段从头按 cols 硬切；
 *  空段 = 一个空行；末尾的换行后面也算一行（和文本框一样）。只用在 makeGridCheck 通过的文字上。 */
export function layoutRowsAt(text: string, cols: number): { rows: string[]; starts: number[] } {
  const rows: string[] = [], starts: number[] = []; const n = Math.max(1, cols);
  let start = 0;
  for (;;) {
    const nl = text.indexOf("\n", start), end = nl < 0 ? text.length : nl;
    if (end === start) { rows.push(""); starts.push(start); }
    else {
      const para = text.slice(start, end);
      if (/[\ud800-\udfff]/.test(para)) { const cs = Array.from(para); let off = start; for (let i = 0; i < cs.length; i += n) { const r = cs.slice(i, i + n).join(""); rows.push(r); starts.push(off); off += r.length; } }
      else for (let i = 0; i < para.length; i += n) { rows.push(para.slice(i, i + n)); starts.push(start + i); }
    }
    if (nl < 0) break;
    start = nl + 1;
  }
  return { rows, starts };
}
export const layoutRows = (text: string, cols: number): string[] => layoutRowsAt(text, cols).rows;
