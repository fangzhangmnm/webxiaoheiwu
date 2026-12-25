// 一行的行首画成多宽：空白、列表的记号、引用的 > 各占多少，字从哪开始。纯函数，不碰 DOM；画在 view.ts。created 2026-12-25 by Claude Code（会话 wxhw-paper2；工单 ai-docs/workorders/markdown-paper.md 第 2 刀）
//   原文的字一个不少地留在行里，这里只定宽。同一列的东西在哪一行都落在同一处，折行的后几行也从这份宽度算。
import type { Compiled, Line, Range } from "./compile.ts";

/** 一列多宽（单位 = 正文的一个字）：两个半角字 = 一个汉字。 */
const COLUMN = 0.5;
/** 一行放不下这么多字的排版算窄的：前导空白收一半。 */
const NARROW = 20;
const QUOTE = 1;   // > 连它后面的那一格
const BULLETS = ["•", "◦", "▪"];
/** 排版照着的尺寸：正文一个字多大（CSS px）、一行放得下几个。 */
interface Measure { font: number; columns: number }
/** 行首的一段。x / width = 离这一行左边多远、多宽（px）。mark = 画成什么：圆点，或者照写的编号。 */
export interface Piece extends Range { kind: "spaces" | "tab" | "item" | "quote"; x: number; width: number; mark: string }
/** 行首画成什么样。width = 一共多宽；hang = 字和折行的后几行从哪开始（缩进深得离谱时不再往里让）。 */
export interface Lead { pieces: Piece[]; width: number; hang: number }

/** 这一行外面套着几层列表项。 */
export function depthIn({ lines }: Compiled): (line: Line) => number {
  const items = new Map<number, number>();
  for (const l of lines) items.set(l.from, (items.get(l.owner ?? -1) ?? 0) + l.heads.filter((h) => h.type === "item").length);
  return (line) => items.get(line.owner ?? -1) ?? 0;
}
export function leadOf(source: string, line: Line, depth: number, { font, columns }: Measure): Lead {
  const pieces: Piece[] = [], heads = [...line.heads], inner = (columns < NARROW ? COLUMN / 2 : COLUMN) * font;
  let at = line.from, column = 0, x = 0, unit = inner;   // unit = 眼前的空白一列多宽：记号和字之间的不收窄
  const put = (kind: Piece["kind"], to: number, width: number, mark = ""): void => { pieces.push({ kind, from: at, to, x, width, mark }); at = to; x += width; };
  while (at < line.start) {
    const head = heads[0]?.from === at ? heads.shift()! : null;
    if (head?.type === "quote") {
      const space = head.to < line.to && source[head.to] === " " ? 1 : 0;
      put("quote", head.to + space, QUOTE * font); column += 1 + space; unit = inner;
    } else if (head) {
      put("item", head.to, head.text.length * COLUMN * font, /\d/.test(head.text) ? head.text : BULLETS[depth % BULLETS.length]!);
      column += head.text.length; depth++; unit = COLUMN * font;
    } else if (source[at] === "\t") {
      const size = 4 - (column % 4);
      put("tab", at + 1, size * unit); column += size;
    } else {
      let to = at + 1;
      while (to < line.start && source[to] === " ") to++;
      column += to - at; put("spaces", to, (to - at) * unit);
    }
  }
  return { pieces, width: x, hang: Math.min(x, Math.floor(columns / 2) * font) };
}
export const leadAt = (source: string, compiled: Compiled, line: Line, layout: Measure): Lead => leadOf(source, line, depthIn(compiled)(line), layout);

/** 编辑时行首那几样后面字从哪开始：任务的方框也跳过去。 */
export function textStart(source: string, { lines, spans }: Compiled, lineStart: number): number {
  const line = lines.find((l) => l.from === lineStart);
  if (!line) return lineStart;
  const check = spans.find((s) => s.from === line.start && s.kind === "box" && s.box.type === "check");
  return check ? check.to + (/[ \t]/.test(source[check.to] ?? "") ? 1 : 0) : line.start;
}
