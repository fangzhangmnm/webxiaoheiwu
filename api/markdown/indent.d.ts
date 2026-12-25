export interface Edit {
    from: number;
    to: number;
    insert: string;
}
/** start、end = 改完之后的选区（新稿子里的位置，小的在前）。
 *  blank = 改完之后，光标所在的这一行只有程序刚补的空白：这一行的开头。人没在上面打字就走了，下一次改别处时顺手删掉（leftBehind）。 */
export interface KeyEdit extends Edit {
    start: number;
    end: number;
    blank: number | null;
}
export declare const STEP = 4;
export declare const startOf: (source: string, at: number) => number;
export declare const endOf: (source: string, at: number) => number;
export declare const lead: (line: string) => string;
export declare const isBlank: (line: string) => boolean;
export declare function columns(text: string): number;
/** 回车：换一行，照抄这一行开头的空白。光标停在空白中间：只抄光标左边的那些。不续记号。 */
export declare function newline(source: string, from: number, to: number): KeyEdit;
/** 退格：光标前面只有空白 → 退到上一个 4 的倍数。null = 不归这里，照常删一个字（或者选中的）。 */
export declare function backspace(source: string, from: number, to: number): KeyEdit | null;
/** Tab：没选中 = 补空格到下一个 4 的倍数；只有空白的行不看光标在哪、先补满一级；选了几行或者正好一整行 = 各缩进一级；一行里选了一截 = 换成空格。 */
export declare function indent(source: string, from: number, to: number): KeyEdit | null;
/** Shift+Tab：选区碰到的每一行各退一级，不看光标在行里哪儿。null = 没有可退的。 */
export declare const outdent: (source: string, from: number, to: number) => KeyEdit | null;
/** 人离开了程序补的那行空白（blank = 它的开头），现在改的是别处：要删掉的那些空白。改的就是这一行 = null，留着。只挪光标不删，同 VS Code 的 trimAutoWhitespace。 */
export declare function leftBehind(source: string, blank: number | null, edit: Edit): Edit | null;
/** 把上面那一截并进这一下：撤销是一步。 */
export declare function withLeftBehind(source: string, blank: number | null, key: KeyEdit): KeyEdit;
