// 行首的前缀：引用的 >、列表的 - 和 1.、套在里面的缩进、任务的 [ ]。纯函数，不碰 DOM。created 2026-12-24 by Claude Code（会话 wxhw-md7；工单 ai-docs/workorders/markdown-epoch.md 第 7 刀）
//   认它只问 compile.ts，这里不另认一遍语法。
//   回车照 CodeMirror / Obsidian 的惯例：在列表、引用里回车，下一行接着是列表、引用；空着的一项再回车 = 退出来一层。
import type { Compiled, Line, Range, Span } from "./compile.ts";

export interface Piece extends Range { kind: "quote" | "list" | "indent" | "check" }

const HIDDEN: ReadonlySet<string> = new Set(["quote", "list", "indent"]);
/** 这个标记是不是行首的前缀（和 ** 这类成对的不一样：露不露看光标有没有走进来，不看整个引用）。 */
export const isPrefix = (s: Span): boolean => s.kind === "hide" && HIDDEN.has(s.mark);

/** 这一行开头的前缀，从外到里一段一段；没有 = 空。mine = 这一行的去向。任务的方框连后面那一个空格算最里面的一段。 */
export function prefixPieces(source: string, line: Line, mine: readonly Span[]): Piece[] {
  const out: Piece[] = [];
  let at = line.from;
  for (const s of mine) {
    if (s.from !== at) break;
    if (s.kind === "hide" && HIDDEN.has(s.mark)) { out.push({ from: s.from, to: s.to, kind: s.mark as Piece["kind"] }); at = s.to; continue; }
    if (s.kind === "box" && s.box.type === "check" && out.at(-1)?.kind === "list") out.push({ from: s.from, to: source[s.to] === " " ? s.to + 1 : s.to, kind: "check" });
    break;
  }
  return out;
}

/** 这一行的去向（从这一行里开头的）。 */
const spansOf = (spans: readonly Span[], line: Line): Span[] => spans.filter((s) => s.from >= line.from && s.from <= line.to);
/** 下一项的记号：编号加一，别的照抄。 */
const nextMarker = (marker: string): string => marker.replace(/\d+/, (n) => String(Number(n) + 1));

export interface Edit extends Range { insert: string }

/** 在 from–to 按下回车要改什么。soft（Shift + 回车）= 换行但还在这一项里，不开新的一项。 */
export function newline(source: string, { lines, spans }: Compiled, from: number, to: number, soft = false): Edit {
  const at = lines.findIndex((l) => from <= l.to), line = lines[at]!, plain: Edit = { from, to, insert: "\n" };
  const all = prefixPieces(source, line, spansOf(spans, line)), pieces = all.filter((p) => p.kind !== "check"), last = pieces.at(-1), lead = all.at(-1)?.to ?? line.from;
  if (!last || from < lead) return plain;   // 没有前缀，或者光标还在前缀里
  const text = (p: Range): string => source.slice(p.from, p.to);
  if (!soft && from === to && !source.slice(lead, line.to).trim()) {   // 空着的一项：退出来一层
    if (last.kind === "indent") return plain;
    const depth = pieces.length - 1, outer = line.in[depth - 1];
    let kept = pieces.slice(0, depth).map(text).join("");
    if (last.kind === "list" && outer?.type === "item" && line.in.length === pieces.length) {   // 外面还有一层列表：变成那一层的下一项
      const parent = lines.slice(0, at).reverse().find((l) => { const c = l.in[depth - 1]; return c?.type === "item" && c.first; });
      const marker = parent && prefixPieces(source, parent, spansOf(spans, parent))[depth - 1];
      if (marker?.kind === "list") kept = pieces.slice(0, depth - 1).map(text).join("") + nextMarker(text(marker));
    }
    return { from: line.from, to: line.to, insert: kept };
  }
  const inside = soft || line.role.type === "code";   // 代码块里：缩进跟着走，不开新的一项
  const lead2 = all.map((p) => (p.kind === "list" ? (inside ? " ".repeat(p.to - p.from) : nextMarker(text(p))) : p.kind === "check" ? (inside ? "" : "[ ] ") : text(p))).join("");
  return { from, to, insert: `\n${lead2}` };
}
