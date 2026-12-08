// 像素字体的排版：一个字像素占几个物理像素、字号、行高、一行多少个字像素宽、文字怎么排成行。纯函数，不碰 DOM。
//   created 2026-12-08 by Claude Fable 5.2（重写，取代 12-07 的 pixel-grid.ts；user 12-08「重新推翻写排版引擎，因为以后马上要接markdown」
//   「像素字我是希望我们自己计算pixel perfect markdown排版，然后也有12864(或者更大）和1602两种模式」）。
//
//   模型：**一行 = 若干个有宽度的东西从左到右依次排，单位是字像素（点）**。每个字多宽从字体里读（PixelGlyphs.adv）：
//     · 5 宽字体（TinyChinese）：每个字都占 6 个点；
//     · 3 宽字体（TinyChinese 3w）：西文字母数字标点占 4 个点，汉字和别的照旧占 6 个点。
//   上一版的前提是「一个字 = 一格」，折行、画字、光标、选区各自按格数算；现在这些全部从同一份排版结果（PixelLayout）问：
//     原文第几个字在哪一行的第几个点（rowOf / xOf）、某一行的第几个点是原文第几个字（posAt）。
//   以后的行内公式、图片也是「有宽度、能对回原文位置的东西」，进同一个模型；这一版只有字。
//
//   两种屏（PixelScreen）：
//     · cells  = 1602 那种字符液晶屏：每 6 个点一格，格里左边 5 列 × 8 行有点，格和格、行和行之间没有点。配 5 宽字体。
//     · matrix = 12864 那种整面点阵屏：每个字像素一个点，行和行之间也有点，字落在任意整数个点上。配 3 宽字体。屏多大跟纸走，不限 128×64。
//
//   规矩（字模台的液晶屏和读书 0.2.31 起 user 定的）：一个字像素 = 整数个物理像素（k），字号 = 8k ÷ 设备像素比；行高 = 整数个字像素；
//     一行按宽度硬折，不避头尾、不按词折。
//   现在浏览器里那个看不见字的文本框还管着光标、选区、输入法，它折的行必须和这里折的一样（lcd.ts 核行数）；所以只有每个字的宽度都知道的文字才走这里
//     （firstUnplaceable）。
import { PIXEL_TOFU_RANGES } from "../pixel-font.gen.ts";

/** 字高（点）、一格的宽（点）、一格里有点的列数。 */
export const DOT_ROWS = 8, CELL_DOTS = 6, CELL_INK = 5;
export type PixelScreen = "cells" | "matrix";

export interface PixelGrid {
  /** 设备像素比。 */
  dpr: number;
  /** 一个字像素 = 几个物理像素。 */
  k: number;
  /** 字号（CSS px）= 8k ÷ dpr。 */
  fontCss: number;
  /** 一个字像素的宽（CSS px）= k ÷ dpr。 */
  dotCss: number;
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
  const k = Math.max(1, Math.round((o.basePx * o.scale * dpr) / DOT_ROWS));
  const lineDots = Math.max(DOT_ROWS, Math.round(o.lineDots));
  return { dpr, k, fontCss: (DOT_ROWS * k) / dpr, dotCss: k / dpr, lineDots, lineCss: q64((lineDots * k) / dpr) };
}

/** 文本框宽 widthCss（CSS px）里一行排多少个点（整数格 × 6），一共要垫掉多少宽度（调用方左右各垫一半）。
 *  留 1 个点的余量：字的宽度都是偶数个点（4 或 6），一行的点数也是偶数，所以浏览器那边「排得下」和「排不下」至少差 2 个点；
 *  余量 1 个点（≥ 1 个物理像素）正好落在中间，它怎么取整都和这里折得一样。（上一版每个字都是 6 个点，留的是半格 = 3 个点；有了 4 个点宽的字，3 个点会让浏览器多塞一个字。） */
export function lineWidthFor(widthCss: number, dotCss: number): { cols: number; dots: number; pad: number } {
  const cols = Math.max(1, Math.floor((widthCss / dotCss - 1) / CELL_DOTS));
  return { cols, dots: cols * CELL_DOTS, pad: Math.max(0, widthCss - (cols * CELL_DOTS + 1) * dotCss) };
}

/** 一个码位占几个点；0 = 不知道（字体里没有、缺字方框也不管）。 */
export type Advance = (codePoint: number) => number;

const inTofu = (cp: number): boolean => { for (const [a, b] of PIXEL_TOFU_RANGES) if (cp >= a && cp <= b) return true; return false; };

/** 从字体做出「每个码位占几个点」。fontAdvance(cp) = 字体里这个码位的步进（点）；字体里没有 → 0。
 *  字体里没有、但落在缺字方框盖住的区间里的 = 一个方框，占一格（6 个点）。别的（表情、谚文、制表符、组合符号……）浏览器会换别的字体、宽度不定 → 0。 */
export function makeAdvance(fontAdvance: (cp: number) => number): Advance {
  const bmp = new Uint8Array(0x10000);   // 0 = 没查过，255 = 不知道，别的 = 点数
  const look = (cp: number): number => { const a = fontAdvance(cp); return a > 0 ? a : inTofu(cp) ? CELL_DOTS : 0; };
  return (cp) => {
    if (cp > 0xffff) return look(cp);
    let v = bmp[cp]!; if (v === 0) { const a = look(cp); v = a > 0 && a < 255 ? a : 255; bmp[cp] = v; }
    return v === 255 ? 0 : v;
  };
}

/** 这段文字里头一个不知道宽度的字符；每个字都知道 → null。换行不算字。 */
export function firstUnplaceable(text: string, adv: Advance): string | null {
  for (let i = 0; i < text.length; i++) {
    let cp = text.charCodeAt(i);
    if (cp === 10) continue;
    if (cp >= 0xd800 && cp <= 0xdbff) { const full = text.codePointAt(i)!; if (full > 0xffff) { cp = full; i++; } }
    if (adv(cp) === 0) return String.fromCodePoint(cp);
  }
  return null;
}

/** 排版结果：第 i 行 = 原文 [starts[i], ends[i])（UTF-16 下标；ends 不含换行符）。行数 = starts.length。 */
export interface PixelLayout { text: string; width: number; starts: number[]; ends: number[] }

/** 文字 → 行。按换行分段，每段从头排：这个字放下去之后超过 width 个点就另起一行（一行至少一个字）。
 *  空段 = 一个空行；末尾的换行后面也算一行（和文本框一样）。只用在 firstUnplaceable 通过的文字上（不知道宽度的字按一格算）。 */
export function layoutPixel(text: string, width: number, adv: Advance): PixelLayout {
  const starts: number[] = [], ends: number[] = [], W = Math.max(1, width);
  let rowStart = 0, x = 0, i = 0;
  const n = text.length;
  while (i < n) {
    let cp = text.charCodeAt(i), len = 1;
    if (cp === 10) { starts.push(rowStart); ends.push(i); i++; rowStart = i; x = 0; continue; }
    if (cp >= 0xd800 && cp <= 0xdbff) { const full = text.codePointAt(i)!; if (full > 0xffff) { cp = full; len = 2; } }
    const a = adv(cp) || CELL_DOTS;
    if (x + a > W && i > rowStart) { starts.push(rowStart); ends.push(i); rowStart = i; x = 0; }
    x += a; i += len;
  }
  starts.push(rowStart); ends.push(n);
  return { text, width: W, starts, ends };
}

/** 原文位置 pos 落在哪一行：最后一个起点 ≤ pos 的行。（位置正好在折行处 = 下一行开头。） */
export function rowOf(l: PixelLayout, pos: number): number {
  let lo = 0, hi = l.starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (l.starts[mid]! <= pos) lo = mid; else hi = mid - 1; }
  return lo;
}

/** 第 row 行里，原文位置 pos 左边一共多少个点（pos 夹在这一行的范围里）。 */
export function xOf(l: PixelLayout, row: number, pos: number, adv: Advance): number {
  const s = l.starts[row]!, e = Math.min(Math.max(pos, s), l.ends[row]!), t = l.text;
  let x = 0;
  for (let i = s; i < e; i++) {
    let cp = t.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff) { const full = t.codePointAt(i)!; if (full > 0xffff) { cp = full; i++; } }
    x += adv(cp) || CELL_DOTS;
  }
  return x;
}

/** 第 row 行的第 x 个点对着原文哪个位置：落在一个字的左半边 = 这个字前面，右半边 = 后面；超出行尾 = 行尾。（点击落点用；markdown 那一轮接。） */
export function posAt(l: PixelLayout, row: number, x: number, adv: Advance): number {
  const s = l.starts[row]!, e = l.ends[row]!, t = l.text;
  let at = 0;
  for (let i = s; i < e; ) {
    let cp = t.charCodeAt(i), len = 1;
    if (cp >= 0xd800 && cp <= 0xdbff) { const full = t.codePointAt(i)!; if (full > 0xffff) { cp = full; len = 2; } }
    const a = adv(cp) || CELL_DOTS;
    if (x < at + a / 2) return i;
    at += a; i += len;
  }
  return e;
}
