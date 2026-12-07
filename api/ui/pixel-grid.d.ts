/** 一格的宽、高（字像素），和汉字实际占的宽。 */
export declare const CELL_W = 6, CELL_H = 8, GLYPH_W = 5;
export interface PixelGrid {
    /** 设备像素比。 */
    dpr: number;
    /** 一个字像素 = 几个物理像素。 */
    k: number;
    /** 字号（CSS px）= 8k ÷ dpr。 */
    fontCss: number;
    /** 一格的宽（CSS px）= 6k ÷ dpr。 */
    cellCss: number;
    /** 一行的高（字像素；偶数，≥ 8）。 */
    lineDots: number;
    /** 一行的高（CSS px），已经取到浏览器排版能表示的最近值（1/64 px）。 */
    lineCss: number;
}
/** basePx = 这台设备上像素字体的基准字号（CSS px，字号档为「标准」时）；scale = 字号档；lineRatio = 这一档行宽的行距倍数。 */
export declare function pixelGrid(o: {
    dpr: number;
    basePx: number;
    scale: number;
    lineRatio: number;
}): PixelGrid;
/** 文本框宽 width（CSS px）里排几格，一共要垫掉多少宽度（调用方左右各垫一半）。留半格余量：浏览器那边不管怎么取整，都正好排得下 cols 格、排不下 cols + 1 格。 */
export declare function columnsFor(width: number, cellCss: number): {
    cols: number;
    padRight: number;
};
/** 判断一段文字是不是每个字都正好占一格。has(cp) = 像素字体里有没有这个码位。
 *  占一格的：像素字体里有的，或者落在缺字方框盖住的区间里的。换行不算字。
 *  别的（表情、谚文、制表符、组合符号……）浏览器会换别的字体、宽度不定 → 返回头一个这样的字符；全都占一格 → null。 */
export declare function makeGridCheck(has: (cp: number) => boolean): (text: string) => string | null;
/** 文字 → 一行一行（每行最多 cols 个字）。按换行分段，每段从头按 cols 硬切；空段 = 一个空行；末尾的换行后面也算一行（和文本框一样）。
 *  只用在 fitsGrid 通过的文字上。 */
export declare function layoutRows(text: string, cols: number): string[];
