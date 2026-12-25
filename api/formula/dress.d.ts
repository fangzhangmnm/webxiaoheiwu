import { type Draft } from "./edit.ts";
import { type Row } from "./parse.ts";
/** 画出来的一样东西归谁：row = 哪一层（parse.ts 的名字），item = 那一层的第几项；-1 = 这一层是空的。hole = 画的是空位的方框。 */
export interface Owner {
    readonly row: number;
    readonly item: number;
    readonly hole?: boolean;
}
export interface Dressed {
    readonly top: Row;
    readonly shown: string;
    readonly tagged: string;
    readonly owners: readonly Owner[];
}
export declare function dress(d: Draft): Dressed | null;
/** 画出来的一样东西：文字节点里的一个字，或者一条线、一个 svg（text = null）。 */
export interface Unit {
    readonly node: Element;
    readonly text: Text | null;
    readonly from: number;
    readonly to: number;
    readonly char: string;
}
export interface Owned extends Unit {
    readonly owner: Owner | null;
}
/** shown / tagged = 两份各自的 .katex-html。 */
export declare function matchUp(shown: Element, tagged: Element, owners: readonly Owner[]): Owned[] | null;
