import type { PaperStyle } from "../ui/paper.ts";
/** 稿纸的样子 + 两种颜色：线（横线、方格）、点。 */
export interface PaperMarks {
    style: PaperStyle;
    line: string;
    dot: string;
}
export interface Stroke {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    ink: "line" | "dot";
    width: number;
}
/** 一行：左右沿、上沿 y、行高、线在一行里的哪里、线宽、点的直径。crisp = 落在整像素上的那半个像素（长图 0.5，PDF 0）。 */
export interface MarkRow {
    x0: number;
    x1: number;
    y: number;
    height: number;
    ruleY: number;
    width: number;
    dot: number;
    crisp: number;
}
export declare function rowMarks(style: PaperStyle, r: MarkRow): Stroke[];
