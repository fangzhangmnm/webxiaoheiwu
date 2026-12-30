import type { TreeListRow } from "@internal/workbench-elements";
import { type TreeNode } from "./format.ts";
/** 不是页的行。页的路径不以斜杠开头，所以撞不上。 */
export declare const BOOK = "//book", OUTSIDE = "//outside";
export declare const isPageRow: (id: string) => boolean;
export interface TocSource {
    title: string;
    tree: readonly TreeNode[];
    loose: readonly TreeNode[];
    /** 书里所有的页。 */
    names: Iterable<string>;
    /** 正文用着的图片页。 */
    figures: ReadonlySet<string>;
    current: string | null;
}
export interface TocView {
    /** 展开着的行（页的路径，或者上面那几种组的 id）。 */
    open: ReadonlySet<string>;
    hideDate: boolean;
    canEdit: boolean;
    /** 不出门的页（自己藏的、跟着上级藏的）。 */
    hidden: (name: string) => boolean;
    discarded: (name: string) => boolean;
    /** 日期那几个字的悬停提示。 */
    tip: (name: string) => string;
    text: {
        outside: (n: number) => string;
        used: (n: number) => string;
        unused: (n: number) => string;
    };
}
export declare function pageRow(name: string, depth: number, v: TocView, current: string | null, caret: "open" | "closed" | null, drag: boolean): TreeListRow;
export declare function tocRows(s: TocSource, v: TocView): TreeListRow[];
/** 要让 name 露出来，得展开哪几行（不含它自己）。 */
export declare function rowsAbove(s: TocSource, name: string): string[];
/** 所有能展开的行。 */
export declare function foldableRows(s: TocSource): string[];
/** 放下之后那一层的先后：把 name 插到 before 前面（null、或者不在这一层里 = 排最后）。 */
export declare function placeBefore(siblings: readonly string[], name: string, before: string | null): string[];
