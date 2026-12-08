import { type PixelGrid, type PixelScreen } from "./pixel-layout.ts";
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
export declare function createLcd(d: LcdDeps): Lcd;
