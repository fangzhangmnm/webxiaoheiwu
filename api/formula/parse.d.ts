export interface Range {
    readonly from: number;
    readonly to: number;
}
/** 这一层两头是什么：none = 整条公式、\left…\right 之间；brace = {…}；bare = 只有一个字、没写花括号（x^2）。 */
export type Wrap = "none" | "brace" | "bare";
/** from..to 是里面的内容，不含两头的括号。每一层的 from 都不一样，拿它当这一层的名字。 */
export interface Row extends Range {
    readonly wrap: Wrap;
    readonly items: readonly Item[];
}
export type SlotName = "sub" | "sup" | "num" | "den" | "body";
/** from..to 连括号，上下标还连着 ^ 或 _。 */
export interface Slot extends Range {
    readonly name: SlotName;
    readonly row: Row;
}
export interface Item extends Range {
    /** group = 光秃秃的 {…}；cover = \hat、\overline 这类盖在上面的。 */
    readonly kind: "atom" | "scripts" | "fraction" | "root" | "fence" | "cover" | "group";
    /** 按原文的先后。 */
    readonly slots: readonly Slot[];
    /** 只有 scripts 有：前面自带 {}，不挂在左边那一项上。 */
    readonly own?: boolean;
    /** 只有 scripts 有：撇号那几个字。 */
    readonly primes?: Range;
}
/** 读不准 = null。 */
export declare function parse(tex: string): Row | null;
