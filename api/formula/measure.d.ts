import type { Caret } from "./edit.ts";
import type { Dressed, Owned } from "./dress.ts";
import type { Range } from "./parse.ts";
export interface Rect {
    left: number;
    top: number;
    right: number;
    bottom: number;
}
export interface CaretLine {
    x: number;
    top: number;
    bottom: number;
}
export interface Layout {
    /** 光标画在哪。 */
    caret(c: Caret): CaretLine;
    /** 点在这里 = 光标放哪。 */
    hit(x: number, y: number): Caret;
    /** 选中的那一段（edit.ts 的 selection()）：一行一块。 */
    cover(range: Range): Rect[];
    /** 一层占着的地方（row = 那一层的名字）。 */
    row(from: number): Rect;
    /** 整条公式占着的地方，一行一块。 */
    readonly whole: Rect[];
}
/** 字体刚装好的时候调一次：之前量的是替补字体。 */
export declare function forgetGlyphs(): void;
export declare function measure(dressed: Dressed, units: readonly Owned[], root: Element, origin: Element): Layout;
