import { type Action, type FormulaState } from "./edit.ts";
/** it = 平常的斜体。caps = 这一套只有大写：小写键也写大写。 */
export type Face = "it" | "bf" | "cal" | "bb" | "frak";
export declare const FACES: readonly {
    id: Face;
    command: string;
    caps: boolean;
}[];
/** 键帽上的字：这一套字母表里写出来的就是它。 */
export declare const letterCap: (face: Face, ch: string, upper: boolean) => string;
export declare function letterTex(face: Face, ch: string, upper: boolean): string;
export interface Greek {
    name: string;
    key: string;
    lower: string;
    upper: string;
}
/** 照字母表的顺序，固定三排。 */
export declare const GREEK: readonly (readonly Greek[])[];
/** 粗体对希腊字母也管用，别的字母表里没有希腊字母，照平常写。 */
export declare function greekTex(g: Greek, upper: boolean, face: Face): string;
export interface Mark {
    cap: string;
    action: Action;
}
/** 每个键两样：平常的、上档的。 */
export declare const SYMBOLS: readonly (readonly (readonly [Mark, Mark])[])[];
/** own = 另列一个，不和前面的标叠在一列：f^{ab} 后面另列下标 → f^{ab}{}_c。空标里再按一次同一个标也是它。 */
export declare function script(which: "sub" | "sup", s: FormulaState, own?: boolean): Action[];
export interface Latch {
    readonly mode: "off" | "once" | "lock";
    readonly at: number;
    readonly held: boolean;
    readonly wrote: boolean;
}
export declare const DOUBLE_TAP_MS = 350;
export declare const LATCH_OFF: Latch;
export declare const latchDown: (l: Latch, now: number) => Latch;
export declare const latchUp: (l: Latch) => Latch;
/** 按了别的键。letter = 写了一个归它管的字；数字、运算符、挪光标不用掉「只管一个字」。 */
export declare const latchUsed: (l: Latch, letter: boolean) => Latch;
/** 手指被系统拿走、滑出去了、窗口丢了焦点：没锁住就放开。 */
export declare const latchDrop: (l: Latch) => Latch;
/** 这一下滚轮走几档。鼠标滚轮一格 = 一档；触控板攒够 40 px 走一档，acc = 攒下的零头。 */
export declare function wheelSteps(e: Pick<WheelEvent, "deltaMode" | "deltaY">, acc: number): {
    steps: number;
    acc: number;
};
/** 命令名 → 做什么：一个动作，或者换字体写下一个字母。null = 不认得，或者这里写不了（\begin、\left、\text 这些）。 */
export declare function command(name: string): Action | Face | null;
/** \ 后面直接跟一个符号的那几个：\{ \} \| \, \; \: \! \% \# \& \_ \$ 。 */
export declare const isCommandMark: (ch: string) => boolean;
export type KeyLike = Pick<KeyboardEvent, "key" | "code" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey" | "repeat" | "getModifierState">;
/** 希腊修饰键 = 数字 1 左边那颗：公式里用不到 ` ，应用、语音、输入法都没占它，也按得住。同一颗加 Shift 打出来的 ~ 不算，那是 ∼。 */
export declare const isGreekKey: (e: KeyLike) => boolean;
export declare const isLetterKey: (e: KeyLike) => boolean;
/** 键面上的键对应实体键盘的哪一颗，键帽角上写着。 */
export declare const HINTS: {
    readonly greek: "`";
    readonly sup: "^";
    readonly sub: "_";
    readonly own: "_ _";
    readonly fraction: "%";
    readonly root: "@";
    readonly leave: "↵";
};
export interface Typing {
    greek: boolean;
    upper: boolean;
    face: Face; /** CapsLock 正当语音键用：大小写只看 Shift。 */
    foldCaps: boolean;
}
/** 放进一对圆括号里：代入的时候用（Ctrl+Shift+V）。 */
export declare const bracketed: (tex: string) => string;
/** 实体键盘按一下 → 依次做哪些动作。null = 不归公式，原样放行；空的 = 归公式，但没有事可做（这个字符在公式里不能直接写）。 */
export declare function physical(e: KeyLike, s: FormulaState, on: Typing): Action[] | null;
