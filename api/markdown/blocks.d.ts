import { type Definitions } from "./dialect.ts";
import type { Align, Line, Range } from "./compile.ts";
/** 一块。行都是 lines 的下标，to 那一行也算在里面。段落和标题以外的块，字里没有行内的标记要认（表格的格子除外）。 */
export type Block = {
    type: "text";
    from: number;
    to: number;
}
/** underline = 下划线式的：底下那一行 === / --- 是第几行。mark / tail = # 式的：开头、结尾的 # 连着旁边的空白。 */
 | {
    type: "heading";
    from: number;
    to: number;
    underline: number;
} | {
    type: "atx";
    line: number;
    mark: Range;
    tail: Range;
} | {
    type: "rule";
    line: number;
} | {
    type: "fence";
    from: number;
    to: number;
    closed: boolean;
}
/** body = 定界符里面的字，一行一段；end = 右边定界符的末尾。 */
 | {
    type: "math";
    from: number;
    to: number;
    body: Range[];
    end: number;
}
/** tags = 标签；false = 注释、<? … ?>。 */
 | {
    type: "html";
    from: number;
    to: number;
    tags: boolean;
} | {
    type: "table";
    from: number;
    to: number;
    align: Align[];
    rows: Range[][];
};
export interface Blocks {
    lines: Line[];
    blocks: Block[];
    definitions: Definitions;
}
export declare function readBlocks(source: string): Blocks;
