import { type MathEngine } from "../markdown/math-render.ts";
import { type Action, type Caret, type FormulaState, type Step } from "./edit.ts";
export interface FieldDeps {
    math: MathEngine;
    /** 用独立公式的大样式。 */
    display: boolean;
    /** 稿子里这条公式该是 tex（没填的空位已经去掉）。写不进去 = false。 */
    write(tex: string): boolean;
    /** 光标、选区或者字变了，已经画好。 */
    onChange?(): void;
}
export interface FormulaField {
    readonly el: HTMLElement;
    readonly state: FormulaState;
    /** 键面的每个键都走这里。"leave" 由调用方接着把光标放回正文；copy / cut 的字在 clip 里。 */
    dispatch(action: Action): Step;
    /** 撤回一次改字，光标和选区回到那时候。没有可撤的 = false。 */
    undo(): boolean;
    redo(): boolean;
    /** 光标放到屏幕上这一点（clientX / clientY）。extend = 从原来的光标选到这里。 */
    place(clientX: number, clientY: number, extend?: boolean): void;
    /** 光标现在在屏幕上哪里。 */
    caretRect(): DOMRect;
    /** 装进页面以后先叫一次，光标才画得出来。换了地方、前面的字变了（行内公式会换个地方折行）也要叫。纸变宽变窄、字体装好会自己来。 */
    refresh(): void;
    destroy(): void;
}
export declare function openField(tex: string, where: "start" | "end" | Caret, deps: FieldDeps): FormulaField | null;
