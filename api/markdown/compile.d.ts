export interface Range {
    from: number;
    to: number;
}
/** 字的属性。code = 行内代码（代码块不在这里，看行的角色）。 */
export type Attr = "strong" | "em" | "strike" | "code" | "link";
/** 藏起来的是什么。heading = 开头结尾的 #、底下的 ===；fence = 代码块的围栏那一行；break = 行尾表示换行的反斜杠。 */
export type Mark = "strong" | "em" | "strike" | "code" | "link" | "escape" | "break" | "heading" | "fence";
export type Align = "left" | "center" | "right" | null;
/** 表格的一格：原文里的位置（两头的空白不算）和里面每个字的去向（位置照样是全文的）。 */
export interface Cell extends Range {
    spans: Span[];
}
export type Box = 
/** 公式。tex = 去掉定界符、行首的记号和缩进的 LaTeX；display = 用独立公式的大样式；block = 独占整行（可以跨几行）。
 *  body = 定界符里面的字在原文里是哪几段，一行一段。tex 是拿来画的：去了两头的空白，格子里的 \| 已经变成 |。写回去走 math-source.ts。 */
{
    type: "math";
    tex: string;
    display: boolean;
    block: boolean;
    body: Range[];
}
/** 图。src 照原文（去掉了尖括号和转义），指向书里的图片页还是网址由后端认；block = 这一行只有这张图。 */
 | {
    type: "image";
    src: string;
    alt: string;
    title: string;
    block: boolean;
}
/** 表格。align 的长度 = 列数；某一行的格数可以比列数多或少（多出来的也给，不丢字）。 */
 | {
    type: "table";
    align: Align[];
    head: Cell[];
    rows: Cell[][];
}
/** 分隔线。mark 分开记：12-08 定的写法里 --- 分共同看的和话，*** 分拍。 */
 | {
    type: "rule";
    mark: "-" | "*" | "_";
}
/** 任务列表的方框 [ ] / [x]。 */
 | {
    type: "check";
    done: boolean;
}
/** <br>。 */
 | {
    type: "break";
}
/** &amp; 这类字符引用，换成 text 这个字。 */
 | {
    type: "char";
    text: string;
};
/** 一段字的去向。href = 链接指到哪（去掉了尖括号和转义，没有查过协议：后端自己决定哪些能点）。 */
export type Span = (Range & {
    kind: "text";
    attrs: Attr[];
    href?: string;
})
/** of = 这个标记属于哪一段：光标走进 of 里，这个标记就该露出来。 */
 | (Range & {
    kind: "hide";
    mark: Mark;
    of: Range;
}) | (Range & {
    kind: "box";
    box: Box;
    attrs?: Attr[];
    href?: string;
});
/** 行首的一个记号，从左到右。from / to = 记号本身（> 、- 、3.），不连后面的空白。
 *  column = 它在这一层里的第几列（每剥掉一个 > 从头数）；text = 原文写的记号。 */
export interface Head extends Range {
    type: "quote" | "item";
    column: number;
    text: string;
}
export type Role = {
    type: "text";
} | {
    type: "blank";
} | {
    type: "heading";
    level: number;
}
/** 下划线式标题底下的 === / ---。 */
 | {
    type: "underline";
    level: number;
} | {
    type: "rule";
}
/** 代码块。part：open / close = 围栏那两行，body = 里面的字。没关上的围栏到这一层结束为止，没有 close。 */
 | {
    type: "code";
    part: "open" | "body" | "close";
    lang: string;
} | {
    type: "math";
} | {
    type: "table";
}
/** HTML 块、注释：照原文。 */
 | {
    type: "html";
}
/** 链接定义 [名字]: 网址。照原文（别的渲染器会让它整行消失）。 */
 | {
    type: "definition";
};
export interface Line extends Range {
    /** 剥掉行首的引用之后，前导空白占几列（制表符到下一个 4 的倍数）。 */
    column: number;
    /** 几层引用。 */
    quotes: number;
    /** 行首的记号。一行可以有好几个：`> - 甲`、`- 1. 甲`。 */
    heads: Head[];
    /** 这一行的字从原文第几个字起：记号和空白后面。代码、公式块里面的行 = 去掉这一层的缩进之后。空行 = to。 */
    start: number;
    /** 属于哪一行：上面最近的、列比它小的那一行的 from。null = 顶格，或者是空行。
     *  代码块、公式块、HTML 块、表格是一整块：里面的行跟着开头那一行走，后面的行也只会属于开头那一行。 */
    owner: number | null;
    role: Role;
}
export interface Compiled {
    lines: Line[];
    spans: Span[];
}
export declare function compile(source: string): Compiled;
