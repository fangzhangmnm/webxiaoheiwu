/** 一格：主键上的字、角上的字（⇧）；角上没有 = ""。 */
export type Cell = readonly [main: string, corner: string];
export interface Language {
    readonly id: string;
    /** 围栏上会写的名字，全小写。 */
    readonly names: readonly string[];
    /** 符号排，十一格。 */
    readonly symbols: readonly Cell[];
    /** 位置永远不动的六个词，写的就是落下去的，连空格一起。同一个意思在各语言里同一个位置。 */
    readonly words: readonly string[];
    /** 没在打词的时候摆在候选那半边的词，常用的在前。 */
    readonly idle: readonly string[];
    /** 其余的关键词：不摆，打字时进候选。 */
    readonly more: readonly string[];
    /** 名字最后还可以跟的字（Julia 的 push!）。 */
    readonly tail: string;
}
/** 数字排，在符号排下面、挨着字母。角上照美式实体键盘。第十一格 = 下划线：写名字常用，不用按 ⇧。 */
export declare const DIGITS: readonly Cell[];
/** 字母最后一排右边两格，和平常的英文键盘一样。 */
export declare const POINTS: readonly Cell[];
/** 没写语言、或者还没有那一份数据：符号都打得到，没有关键词。 */
export declare const GENERIC: Language;
export declare const LANGUAGES: readonly Language[];
/** 围栏上写的那个名字 → 哪一份数据。认 Python、{python}、{.python}、python:a.py、python{1,3} 这些写法；认不得 = 通用的。 */
export declare function languageOf(name: string): Language;
