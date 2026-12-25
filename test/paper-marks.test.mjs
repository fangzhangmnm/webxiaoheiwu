// 稿纸的四种样子：认值、导出时一行底下画什么。created 2026-12-24 by Claude Code（会话 wxhw-md5）
import { describe, it, eq, assert } from "./runner.mjs";
import { rowMarks } from "../src/export/paper-marks.ts";
import { asPaperStyle, PAPER_STYLES } from "../src/ui/paper.ts";

const same = (a, b) => eq(JSON.stringify(a), JSON.stringify(b));
const ROW = { x0: 10, x1: 110, y: 200, height: 40, ruleY: 33, width: 1, dot: 2, crisp: 0 };

describe("稿纸的四种样子", () => {
  it("稿纸的样子：不认识的、没写的都是横线", () => {
    for (const s of PAPER_STYLES) eq(asPaperStyle(s), s);
    for (const v of [undefined, null, "", "grid", true, 1]) eq(asPaperStyle(v), "lines");
  });
  it("导出的一行：无 = 什么都不画，横线 = 一条，线都在写字线的位置上", () => {
    same(rowMarks("none", ROW), []);
    same(rowMarks("lines", ROW), [{ x1: 10, y1: 233, x2: 110, y2: 233, ink: "line", width: 1 }]);
  });
  it("导出的一行：方格和点阵的格子 = 一行高见方，从正文左边起，不出正文右边", () => {
    const squares = rowMarks("squares", ROW), dots = rowMarks("dots", ROW);
    same(squares.filter((s) => s.x1 === s.x2).map((s) => [s.x1, s.y1, s.y2]), [[10, 200, 240], [50, 200, 240], [90, 200, 240]]);
    eq(squares.filter((s) => s.y1 === s.y2).length, 1);
    same(dots.map((s) => [s.x1, s.y1, s.ink]), [[10, 233, "dot"], [50, 233, "dot"], [90, 233, "dot"]]);
    assert([...squares, ...dots].every((s) => s.x2 <= ROW.x1));
  });
  });
  