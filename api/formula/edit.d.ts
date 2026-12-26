import { type Item, type Range } from "./parse.ts";
/** 光标。row = 在哪一层（那一层内容的起点）；at = 插在原文第几个字前面。
 *  两个都要：x^2 的末尾，在上标里和在外面是同一个 at。 */
export interface Caret {
    readonly row: number;
    readonly at: number;
}
/** 编辑时加上的花括号，at 在它里面的开头。was = 加上之前那里光写着的字。
 *  里面又是这一段（或者上下标里只剩一个字）时拿掉：x^2 → x^{23} → x^2。原来就写着的花括号不在这里，一直留着。 */
export interface Brace {
    readonly at: number;
    readonly was: string;
}
/** 一段正在编辑的原文。 */
export interface Draft {
    readonly tex: string;
    /** 编辑出来的空位，在它的括号里面。{}_c 的 {} 也可能是空位：底字删掉了，标还在。 */
    readonly holes: readonly number[];
    readonly braces: readonly Brace[];
}
export interface FormulaState extends Draft {
    readonly caret: Caret;
    /** 选区的另一头。选中的是哪几项问 selection()。 */
    readonly anchor: Caret | null;
}
export type Direction = "left" | "right" | "up" | "down";
export type Action = 
/** 写一段 LaTeX：一个键的字，或者粘贴的一整段。有选区就替掉。 */
{
    type: "insert";
    tex: string;
}
/** 给左边那一项加标，已经有就进去改。own = 另列：不和前一个标叠在一列（f^{ab}{}_c）。 */
 | {
    type: "script";
    which: "sub" | "sup";
    own?: boolean;
}
/** 选区变成分子。command = 同一类的别的写法（dfrac、binom……），缺 = frac。
 *  刚开的空分数里再来一下 = 把它左边的收进分子，光标到分母（先打了分子才想起分数线）。收到哪为止见 upTo。 */
 | {
    type: "fraction";
    command?: string;
}
/** 选区放进根号。command = 里面同样是一层的别的写法（hat、overline……），缺 = sqrt。 */
 | {
    type: "root";
    command?: string;
}
/** 一对括号，光标在中间；有选区就括起来。 */
 | {
    type: "pair";
    open: string;
    close: string;
} | {
    type: "backspace";
} | {
    type: "move";
    dir: Direction;
    extend?: boolean;
}
/** 光标直接放到某处（点一下、拖选）。caret 要是 stops() 里的一个。 */
 | {
    type: "place";
    caret: Caret;
    extend?: boolean;
}
/** 退出一层。在最外层就停住。 */
 | {
    type: "out";
}
/** 回正文：空位都收掉，由调用方把光标放到公式右边。 */
 | {
    type: "leave";
} | {
    type: "selectAll";
} | {
    type: "copy";
} | {
    type: "cut";
};
export interface Step {
    readonly state: FormulaState;
    /** text = 稿子变了；caret = 只是光标、选区或空位变了；none = 没地方可去、没东西可删；refused = 接不了（粘贴的读不准）；leave = 回正文。 */
    readonly did: "text" | "caret" | "none" | "refused" | "leave";
    /** copy / cut 选中的那一段。 */
    readonly clip?: string;
}
/** 左右键依次停的每一处。先下标后上标，和原文写的先后无关。 */
export declare function stops(tex: string): Caret[];
/** 挂在左边那个字上的标。 */
export declare const attached: (item: Item | undefined) => item is Item;
/** {}_c 的 {} 是删掉底字留下的空位。 */
export declare const lostBase: (d: Draft, item: Item | undefined) => boolean;
/** 该写进稿子的那一份：没填的空位都不算。 */
export declare const texOf: (state: Draft) => string;
/** 打开一条公式（不带定界符的 LaTeX）。读不准 = null：用原文改。 */
export declare function open(tex: string, where?: "start" | "end" | Caret): FormulaState | null;
/** 选中的那一段原文。两头不在同一层时，取装得下它们的那一层里的整项。没选中 = null。 */
export declare function selection(s: FormulaState): Range | null;
export declare function apply(s: FormulaState, action: Action): Step;
