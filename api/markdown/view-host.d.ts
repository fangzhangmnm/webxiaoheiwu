import { type Field } from "../input/field.ts";
import type { EditingPage } from "./edit.ts";
import type { FormulaDesk } from "./edit-formula.ts";
import type { Layout, PageImage, ViewDeps } from "./view.ts";
export interface MarkdownDisplayDeps {
    /** 成品、编辑面都画在这里（正文框的兄弟）。 */
    host: HTMLElement;
    editor: HTMLTextAreaElement;
    /** 现在该换一种显示的那一页；照原文 = null。
     *  id = 是不是同一页；seat = 正文框的字被整个换过几次；version = 字没变、画出来的可能变了（书重读过、图多了一张）就换一个；edit = 能写的那一种。 */
    page(): {
        id: string;
        seat: number;
        version: unknown;
        edit: boolean;
    } | null;
    /** 原文里的图地址 → 图。地址是临时造的（blob:）就经 own 登记，收掉时一起回收。 */
    image(src: string, own: (url: string) => string): PageImage;
    brokenImage: ViewDeps["brokenImage"];
    mathError: ViewDeps["mathError"];
    /** 纸在哪滚；它上沿那条看得见的线（顶栏之下）在视口的哪里。 */
    scroller(): HTMLElement;
    /** 现在的行高、字号、对不对行。变了就重画（停在读到的那一行）。 */
    layout(): Layout;
    /** 正文框里第 offset 个字那一行的上沿，相对框上沿。 */
    rowTop(offset: number): number;
    /** 编辑面里光标那一行该露在屏上。 */
    onFollow(): void;
    /** 编辑面里公式预览最高能到多少（px）。 */
    room(): number;
    /** 内置输入法里还有没选完的拼音：点公式先不进去。要不要说一句由这里定。 */
    holdFormula(): boolean;
    /** 编辑面里点了一张能打开的图（PageImage.open）。 */
    onPicture(page: string): void;
    /** 编辑面给读屏的名字。 */
    label: string;
    /** 换了显示方式（新的那一种还没拿到焦点）：纸面上的件重排。 */
    onSwitched(): void;
    onFailed(what: "view" | "math", error: unknown): void;
}
export interface MarkdownDisplay {
    /** 照现在的状态对一遍：该换上换上，该收掉收掉，没变就什么都不做。随便多叫。 */
    sync(): void;
    /** 正文框没在显示（显示的是成品或者编辑面）。 */
    shown(): boolean;
    /** 显示的是能写的那一种。 */
    editing(): boolean;
    /** 焦点在编辑面里。 */
    focused(): boolean;
    /** 编辑面给输入管线的那一面；没在显示编辑面 = null。 */
    field(): Field | null;
    /** f 是不是正文：编辑面那一面，或者里面正在排好的样子上改的那条公式。 */
    owns(f: Field): boolean;
    /** 正在改的那条公式给输入管线的那一面；没在改 = null。 */
    formulaField(): Field | null;
    /** 公式在排好的样子上改（插入、进去、键面的每个键）。没在显示编辑面 = null。 */
    formula(): FormulaDesk | null;
    /** 光标走到公式上，是在排好的样子上改，还是露 LaTeX（缺省）。换一页照旧。 */
    enableFormula(on: boolean): void;
    /** 焦点给成品 / 编辑面。编辑面的光标 = 正文框现在记着的选区。 */
    focus(options?: FocusOptions): void;
    /** 编辑面的光标放到屏幕上这一点。没在显示编辑面 = 不动。 */
    selectAt(x: number, y: number): void;
    /** 编辑面里光标那一行（视口坐标）；below = 底下那块公式预览的下沿。没在显示编辑面 = null。 */
    caretRow(): ReturnType<EditingPage["caretRow"]>;
    /** 编辑面里光标在哪种语言的代码里（edit.ts 的 code）。没在显示编辑面、不在代码里 = null。 */
    code: EditingPage["code"];
}
export declare function createMarkdownDisplay(d: MarkdownDisplayDeps): MarkdownDisplay;
