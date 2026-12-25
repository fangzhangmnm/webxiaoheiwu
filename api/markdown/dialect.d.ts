/** 链接定义的名字（labelKey）→ 它指向哪；url / title 是原文，没去掉尖括号、引号和转义。 */
export type Definitions = ReadonlyMap<string, {
    url: string;
    title: string;
}>;
/** "&…;" → 那个字；不认识 = null。 */
export declare function entity(raw: string): string | null;
/** 网址、图注里的 \* 和 &amp;。 */
export declare const unescape: (raw: string) => string;
/** text 里从 from 起第一个没被反斜杠转义的 close（"$$" / "\\]" / "\\)"）；没有 = -1。不过行尾。 */
export declare function closerIn(text: string, from: number, close: string): number;
/** 链接名字的比法（CommonMark：空白折成一个、不分大小写）。 */
export declare const labelKey: (label: string) => string;
/** 行内的一个标记。位置是全文的。 */
export interface Inline {
    name: string;
    from: number;
    to: number;
    children: Inline[];
}
/** 一段字里的行内标记。text 从全文第 offset 个字起。 */
export declare function parseInline(text: string, offset: number, definitions: Definitions): Inline[];
