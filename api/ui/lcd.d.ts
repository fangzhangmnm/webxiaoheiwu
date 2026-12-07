import { type PixelGrid } from "./pixel-grid.ts";
import { type PixelGlyphs } from "./pixel-glyphs.ts";
/** 字模台主液晶屏的三个色：底、没亮的点、亮的点。 */
export declare const LCD_COLORS: {
    readonly glass: "#B9C98A";
    readonly off: "#ADBE7E";
    readonly ink: "#1D2A12";
};
/** 点和点之间的缝占点距的比例（真 1602 约 9%）。 */
export declare const LCD_SEAM_RATIO = 0.1;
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
export declare function createLcd(d: LcdDeps): Lcd;
