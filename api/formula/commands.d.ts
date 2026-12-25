/** 分子在上、分母在下，两层都能进去改。 */
export declare const FRACTIONS: ReadonlySet<string>;
/** 里面还是普通公式，能进去改的一层。 */
export declare const COVERS: ReadonlySet<string>;
/** 整个当一个字：字体、文字、颜色、别的。值 = 几个参数。 */
export declare const ARGS: ReadonlyMap<string, number>;
/** 后面要跟一个括号之类的定界符：\bigl( 。 */
export declare const SIZED: ReadonlySet<string>;
/** 后面直接跟一个长度，不带花括号：\kern1em 。 */
export declare const LENGTHS: ReadonlySet<string>;
/** 会改变后面怎么读的（定义新命令、改括号、按字符读），看不准就不接手，整条公式退回原文编辑。 */
export declare const UNSUPPORTED: ReadonlySet<string>;
export declare function canCarryScripts(text: string): boolean;
/** 管着后面所有字的，或者把一层劈开的：不能单独包进一层里。 */
export declare function startsMode(text: string): boolean;
/** 不要参数的：\alpha、\sum、\to、\quad。\log{n} 的 {n} 不归它。 */
export declare const SYMBOLS: ReadonlySet<string>;
export declare const known: (name: string) => boolean;
