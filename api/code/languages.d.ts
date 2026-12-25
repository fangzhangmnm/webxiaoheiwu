/** 一格：主键上的字、角上的字（⇧）。 */
export type Cell = readonly [main: string, corner: string];
export interface Language {
    readonly id: string;
    /** 围栏上会写的名字，全小写。 */
    readonly names: readonly string[];
    /** 符号排，十一格。 */
    readonly symbols: readonly Cell[];
    /** 摆成键的词，常用的在前；写的就是落下去的，连空格一起。开头的空格：光标前面已经是空白就不写（keys.ts 的 type）。 */
    readonly words: readonly string[];
    /** 其余的关键词：不摆键，打字时进候选。 */
    readonly more: readonly string[];
    /** 开块：写它，换行，深一级。 */
    readonly open: string;
    /** 收块：换行，退一级，写它。 */
    readonly close: string;
    /** 换一支：换行，退一级，写 text；opens = 后面不用写条件，接着开块。 */
    readonly branches: readonly {
        readonly text: string;
        readonly opens: boolean;
    }[];
    /** 这样开头的行不算缩进（注释、预处理）：找外面那一层时跳过。 */
    readonly loose: readonly string[];
    /** 名字最后还可以跟的字（Julia 的 push!）。 */
    readonly tail: string;
}
/** 数字排：角上的字照美式实体键盘，每种语言一样。 */
export declare const DIGITS: readonly Cell[];
/** 字母最后一排右边两格，每种语言一样。 */
export declare const POINTS: readonly Cell[];
/** 没写语言、或者还没有那一份数据：符号都打得到，块只管缩进，没有关键词。 */
export declare const GENERIC: Language;
export declare const LANGUAGES: readonly Language[];
/** 围栏上写的那个名字 → 哪一份数据。认 Python、{python}、{.python}、python:a.py、python{1,3} 这些写法；认不得 = 通用的。 */
export declare function languageOf(name: string): Language;
