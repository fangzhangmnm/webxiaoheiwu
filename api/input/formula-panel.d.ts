import type { FormulaDesk } from "../markdown/edit-formula.ts";
import type { Field } from "./field.ts";
export interface FormulaPanelDeps {
    /** 设置里开着「原版＋公式」，而且用的是内置键盘。 */
    enabled(): boolean;
    desk(): FormulaDesk | null;
    /** 焦点所在的那条公式给输入管线的那一面；焦点不在公式里 = null。 */
    field(): Field | null;
    /** 软键盘这会儿该露着。 */
    softKeys(): boolean;
    /** 设置里不用软键盘：键面一点都不露。 */
    hidden(): boolean;
    /** 有实体键盘的时候，人上一次把键面留在展开还是收着。跟设备记。 */
    kept(): boolean;
    keep(open: boolean): void;
    foldCaps(): boolean;
    copyText(text: string): Promise<void>;
    readText(): Promise<string>;
    /** 说一句。none = 剪贴板里没有字、读不到；unread = 粘贴的读不准；copied = 复制好了；failed = 系统剪贴板没写进去，只在键面里能粘；empty = 空公式没有原文可修。 */
    tell(what: "none" | "unread" | "copied" | "failed" | "empty"): void;
}
export interface FormulaPanel {
    /** 照现在的焦点对一遍；要露在屏幕底下的那一块，不露 = null。随便多叫。 */
    sync(): HTMLElement | null;
    /** 实体键盘按下，f = 按在哪个框里。true = 键面接走了。 */
    keydown(f: Field | null, e: KeyboardEvent): boolean;
    keyup(e: KeyboardEvent): void;
}
export declare function createFormulaPanel(d: FormulaPanelDeps): FormulaPanel;
