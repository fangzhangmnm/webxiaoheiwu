// 导出的稿纸：一行正文底下画什么（长图和 PDF 共用的纯算术）。created 2026-12-24 by Claude Code（会话 wxhw-md5）
//   和编辑器同一套：横线 / 点阵 / 方格，格子 = 一行高见方，从正文左边起（styles.css「稿纸几何」）。只画在正文行底下；章节名、图、封面照旧没有。
import type { PaperStyle } from "../ui/paper.ts";

/** 稿纸的样子 + 两种颜色：线（横线、方格）、点。 */
export interface PaperMarks { style: PaperStyle; line: string; dot: string }
export interface Stroke { x1: number; y1: number; x2: number; y2: number; ink: "line" | "dot"; width: number }
/** 一行：左右沿、上沿 y、行高、线在一行里的哪里、线宽、点的直径。crisp = 落在整像素上的那半个像素（长图 0.5，PDF 0）。 */
export interface MarkRow { x0: number; x1: number; y: number; height: number; ruleY: number; width: number; dot: number; crisp: number }

export function rowMarks(style: PaperStyle, r: MarkRow): Stroke[] {
  const at = r.y + r.ruleY + r.crisp, out: Stroke[] = [];
  if (style === "lines" || style === "squares") out.push({ x1: r.x0, y1: at, x2: r.x1, y2: at, ink: "line", width: r.width });
  if (style === "squares") for (let x = r.x0 + r.crisp; x <= r.x1; x += r.height) out.push({ x1: x, y1: r.y, x2: x, y2: r.y + r.height, ink: "line", width: r.width });
  if (style === "dots") for (let x = r.x0; x + r.dot <= r.x1; x += r.height) out.push({ x1: x, y1: at, x2: x + r.dot, y2: at, ink: "dot", width: r.dot });   // 一小段和自己一样宽的线 = 一个小方点
  return out;
}
