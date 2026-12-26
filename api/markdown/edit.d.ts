import type { Field } from "../input/field.ts";
import { type FormulaDesk } from "./edit-formula.ts";
import { type FinishedPage, type Layout, type ViewDeps } from "./view.ts";
/** 选区：从哪选到哪（head = 光标）。 */
export interface Caret {
    anchor: number;
    head: number;
}
/** 一截改动：全文第 at 个字起，去掉 del 个字，换成 ins。before = 改之前的全文。 */
export interface Splice {
    at: number;
    del: number;
    ins: string;
    before: string;
}
export interface EditHooks {
    /** 人在这里改了字、或者挪了光标。edit = null：只挪了光标。 */
    onChange(edit: Splice | null, caret: Caret): void;
    /** 光标那一行该露在屏上。 */
    onFollow(): void;
    /** 公式预览最高能到多少（px）。 */
    room(): number;
    /** 公式开始在排好的样子上改了：给输入管线的那一面；改完了 = null。叫的时候还没给焦点。 */
    onFormula(face: Field | null): void;
    /** 内置输入法里还有没选完的拼音：点公式先不进去，这一下什么都不动。 */
    holdFormula(): boolean;
    /** 点了一张能打开的图（PageImage.open）。光标没动。 */
    onPicture(page: string): void;
    /** 给读屏的名字。 */
    label: string;
}
export interface EditingPage extends FinishedPage {
    /** 给输入管线的那一面。一直是同一个。 */
    field: Field;
    formula: FormulaDesk;
    /** 换成另一份字：换页、云端换过、重载。撤销清掉。 */
    reset(text: string, caret: Caret): void;
    /** 同一份字被别处改了一截（规整标点、拖进来的字）：跟上，能撤销。 */
    adopt(text: string, caret: Caret): void;
    select(caret: Caret): void;
    /** 光标放到屏幕上这一点（视口坐标）最近的字后面。 */
    selectAt(x: number, y: number): void;
    /** 暂时不收字（云端快进、换稿途中）。 */
    freeze(on: boolean): void;
    /** 纸的尺寸变了（字号、行宽、上下对行、字体到了）：照新的尺寸重画，字、选区、撤销都不动。 */
    renew(layout: Layout): void;
    /** 光标那一行的上下沿（视口坐标）；公式预览露着时 below = 它的下沿。 */
    caretRow(): {
        top: number;
        bottom: number;
        below: number | null;
    } | null;
    /** 光标在代码块里（围栏那两行不算）：围栏上写的语言，这种语言的全部代码连在一起，光标在它里面的第几个字。same = 两个名字是不是同一种语言。不在 = null。 */
    code(same: (a: string, b: string) => boolean): {
        lang: string;
        text: string;
        at: number;
    } | null;
}
/** 把一页开成能写的，画进 host。read = 现在的字和选区（等公式引擎的那一下里还可能在变，所以装上去的那一刻才读）。等的时候用不着了（stale）返回 null。 */
export declare function openEditing(host: HTMLElement, read: () => {
    text: string;
    caret: Caret;
}, deps: ViewDeps, first: Layout, hooks: EditHooks, stale: () => boolean): Promise<EditingPage | null>;
