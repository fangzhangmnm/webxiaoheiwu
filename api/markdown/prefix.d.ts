import type { Compiled, Line, Range, Span } from "./compile.ts";
export interface Piece extends Range {
    kind: "quote" | "list" | "indent" | "check";
}
/** 这个标记是不是行首的前缀（和 ** 这类成对的不一样：露不露看光标有没有走进来，不看整个引用）。 */
export declare const isPrefix: (s: Span) => boolean;
/** 这一行开头的前缀，从外到里一段一段；没有 = 空。mine = 这一行的去向。任务的方框连后面那一个空格算最里面的一段。 */
export declare function prefixPieces(source: string, line: Line, mine: readonly Span[]): Piece[];
export interface Edit extends Range {
    insert: string;
}
/** 在 from–to 按下回车要改什么。soft（Shift + 回车）= 换行但还在这一项里，不开新的一项。 */
export declare function newline(source: string, { lines, spans }: Compiled, from: number, to: number, soft?: boolean): Edit;
