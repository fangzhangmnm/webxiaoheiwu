import type { Action, FormulaState } from "./edit.ts";
export interface FormulaKeyboardDeps {
    /** 正在编辑的公式。每个动作之前现问一次。 */
    state(): FormulaState;
    onAction(action: Action): void;
    /** copy = 选了一段就复制那一段，没选就是整式；source = 露出 LaTeX 原文手工修。剪贴板、撤销、露原文都归宿主。 */
    onCommand(command: "copy" | "paste" | "undo" | "source"): void;
    /** 收起、展开了。收起后只剩最上面一排，实体键盘照常能打。 */
    onOpen?(open: boolean): void;
    /** 正在打命令名（\frac）：给人看的字，连反斜杠；null = 没在打。wrong = 不认得。 */
    onTyping?(text: string | null, wrong: boolean): void;
    /** CapsLock 正当语音键用：打字母不看它，只看 Shift。 */
    foldCaps?(): boolean;
}
export interface FormulaKeyboard {
    readonly el: HTMLElement;
    readonly open: boolean;
    setOpen(open: boolean): void;
    /** 光标在公式里时，把实体键盘的按下递进来。true = 归公式，已经 preventDefault；false = 没碰，照原来的路走。 */
    keydown(e: KeyboardEvent): boolean;
    keyup(e: KeyboardEvent): void;
    /** 换了一条公式、离开了公式：按着的都作废，修饰键放开，字母表回到斜体。 */
    reset(): void;
}
export declare function createFormulaKeyboard(d: FormulaKeyboardDeps): FormulaKeyboard;
