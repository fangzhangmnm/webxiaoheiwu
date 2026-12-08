/** 字高（点）、一格的宽（点）、一格里有点的列数。 */
export declare const DOT_ROWS = 8, CELL_DOTS = 6, CELL_INK = 5;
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
/** 每档行宽的行高（字像素）。字形 7 行 + 光标行 1 行，再往下空 1 / 2 / 4 个点。 */
export declare const PIXEL_LINE_DOTS: Readonly<Record<number, number>>;
/** basePx = 这台设备上像素字体的基准字号（CSS px，字号档为「标准」时）；scale = 字号档；lineDots = 一行几个字像素高（PIXEL_LINE_DOTS）。 */
export declare function pixelGrid(o: {
    dpr: number;
    basePx: number;
    scale: number;
    lineDots: number;
}): PixelGrid;
/** 文本框宽 widthCss（CSS px）里一行排多少个点（整数格 × 6），一共要垫掉多少宽度（调用方左右各垫一半）。
 *  留 1 个点的余量：字的宽度都是偶数个点（4 或 6），一行的点数也是偶数，所以浏览器那边「排得下」和「排不下」至少差 2 个点；
 *  余量 1 个点（≥ 1 个物理像素）正好落在中间，它怎么取整都和这里折得一样。（上一版每个字都是 6 个点，留的是半格 = 3 个点；有了 4 个点宽的字，3 个点会让浏览器多塞一个字。） */
export declare function lineWidthFor(widthCss: number, dotCss: number): {
    cols: number;
    dots: number;
    pad: number;
};
/** 一个码位占几个点；0 = 不知道（字体里没有、缺字方框也不管）。 */
export type Advance = (codePoint: number) => number;
/** 从字体做出「每个码位占几个点」。fontAdvance(cp) = 字体里这个码位的步进（点）；字体里没有 → 0。
 *  字体里没有、但落在缺字方框盖住的区间里的 = 一个方框，占一格（6 个点）。别的（表情、谚文、制表符、组合符号……）浏览器会换别的字体、宽度不定 → 0。 */
export declare function makeAdvance(fontAdvance: (cp: number) => number): Advance;
/** 这段文字里头一个不知道宽度的字符；每个字都知道 → null。换行不算字。 */
export declare function firstUnplaceable(text: string, adv: Advance): string | null;
/** 排版结果：第 i 行 = 原文 [starts[i], ends[i])（UTF-16 下标；ends 不含换行符）。行数 = starts.length。 */
export interface PixelLayout {
    text: string;
    width: number;
    starts: number[];
    ends: number[];
}
/** 文字 → 行。按换行分段，每段从头排：这个字放下去之后超过 width 个点就另起一行（一行至少一个字）。
 *  空段 = 一个空行；末尾的换行后面也算一行（和文本框一样）。只用在 firstUnplaceable 通过的文字上（不知道宽度的字按一格算）。 */
export declare function layoutPixel(text: string, width: number, adv: Advance): PixelLayout;
/** 原文位置 pos 落在哪一行：最后一个起点 ≤ pos 的行。（位置正好在折行处 = 下一行开头。） */
export declare function rowOf(l: PixelLayout, pos: number): number;
/** 第 row 行里，原文位置 pos 左边一共多少个点（pos 夹在这一行的范围里）。 */
export declare function xOf(l: PixelLayout, row: number, pos: number, adv: Advance): number;
/** 第 row 行的第 x 个点对着原文哪个位置：落在一个字的左半边 = 这个字前面，右半边 = 后面；超出行尾 = 行尾。（点击落点用；markdown 那一轮接。） */
export declare function posAt(l: PixelLayout, row: number, x: number, adv: Advance): number;
