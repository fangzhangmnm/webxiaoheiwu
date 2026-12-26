import { type MathEngine } from "../markdown/math-render.ts";
import { type Action, type Caret, type FormulaState, type Step } from "./edit.ts";
export interface FieldDeps {
    math: MathEngine;
    /** 用独立公式的大样式。 */
    display: boolean;
    /** 稿子里这条公式该是 tex（没填的空位已经去掉）；next = 写成之后编辑面的状态，这时 field.state 还是写之前的。写不进去 = false。 */
    write(tex: string, next: FormulaState): boolean;
    /** 每次重新排好、装进画面之前叫一次：宿主那边对排好的字还要做的事（行内公式的占位，markdown/view.ts）。只许包一层，不许换掉 KaTeX 的节点。 */
    arrange?(ink: HTMLElement): void;
    /** 装进画面之后、量光标之前：太宽的缩小（markdown/fit.ts）。纸变宽变窄、字体装好也叫。 */
    fit?(): void;
    /** 光标、选区或者字变了，已经画好。 */
    onChange?(): void;
}
export interface FormulaField {
    /** 能拿焦点（tabindex），拿不拿归宿主。 */
    readonly el: HTMLElement;
    readonly state: FormulaState;
    /** 键面的每个键都走这里。"leave" 由调用方接着把光标放回正文；copy / cut 的字在 clip 里。 */
    dispatch(action: Action): Step;
    /** 画成以前的某个状态（宿主的撤销、重做：稿子已经由宿主改好了，这里不写）。画不出 = false，什么都没动。 */
    restore(state: FormulaState): boolean;
    /** 光标放到屏幕上这一点（clientX / clientY）。extend = 从原来的光标选到这里。 */
    place(clientX: number, clientY: number, extend?: boolean): void;
    /** 光标现在在屏幕上哪里。 */
    caretRect(): DOMRect;
    /** 装进页面以后先叫一次，光标才画得出来。换了地方、前面的字变了（行内公式会换个地方折行）也要叫。纸变宽变窄、字体装好会自己来。 */
    refresh(): void;
    /** 光标下面写着正在打的命令名；null = 没有。wrong = 不认得。不进公式。 */
    typing(text: string | null, wrong?: boolean): void;
    /** 不再收手势，光标和底色收掉。排好的字留在原处，由宿主换掉。 */
    destroy(): void;
}
export declare function openField(tex: string, where: "start" | "end" | Caret, deps: FieldDeps): FormulaField | null;
