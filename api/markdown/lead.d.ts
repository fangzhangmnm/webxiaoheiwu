import type { Compiled, Line, Range } from "./compile.ts";
/** 排版照着的尺寸：正文一个字多大（CSS px）、一行放得下几个。 */
interface Measure {
    font: number;
    columns: number;
}
/** 行首的一段。x / width = 离这一行左边多远、多宽（px）。mark = 画成什么：圆点，或者照写的编号。 */
export interface Piece extends Range {
    kind: "spaces" | "tab" | "item" | "quote";
    x: number;
    width: number;
    mark: string;
}
/** 行首画成什么样。width = 一共多宽；hang = 字和折行的后几行从哪开始（缩进深得离谱时不再往里让）。 */
export interface Lead {
    pieces: Piece[];
    width: number;
    hang: number;
}
/** 这一行外面套着几层列表项。 */
export declare function depthIn({ lines }: Compiled): (line: Line) => number;
export declare function leadOf(source: string, line: Line, depth: number, { font, columns }: Measure): Lead;
export declare const leadAt: (source: string, compiled: Compiled, line: Line, layout: Measure) => Lead;
/** 编辑时行首那几样后面字从哪开始：任务的方框也跳过去。 */
export declare function textStart(source: string, { lines, spans }: Compiled, lineStart: number): number;
export {};
