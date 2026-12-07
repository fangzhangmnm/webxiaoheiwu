import type { TtfFont } from "../export/ttf.ts";
export interface PixelGlyphs {
    /** 像素字体里有没有这个码位。 */
    has(codePoint: number): boolean;
    /** 这个码位的点阵：8 行，每行一个字节，第 x 位（最低位 = 最左一列）亮 = 1。字体里没有 → null（调用方画缺字方框）。 */
    rows(codePoint: number): Uint8Array | null;
}
/** 缺字方框：5×7 的空心框（和缺字方框字体画的是同一个形状）。 */
export declare const TOFU_ROWS: Uint8Array;
export declare function createPixelGlyphs(font: TtfFont): PixelGlyphs;
