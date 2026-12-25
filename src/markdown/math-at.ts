// 光标在哪条公式里。纯函数，不碰 DOM，不改原文。created 2026-12-24 by Claude Code（会话 wxhw-md6；工单 ai-docs/workorders/markdown-epoch.md 第 6 刀）
//   哪一段是公式只问 compile.ts，这里不另认一遍语法：
//     · 关上了的：编译结果里有它，看光标落在哪一条里。
//     · 还没关上的（推公式的时候大半时间都是这样）：把光标以前的字补上关的那一头再编译一次，编得出一条正好停在末尾的公式才算。补的字只在这里用，不进正文。
import { compile, type Box, type Compiled, type Span } from "./compile.ts";

export interface MathHere {
  /** 公式在原文里的位置，连定界符。还没关上的，to = 光标。 */
  from: number; to: number;
  tex: string;
  display: boolean;
  /** 还没关上。 */
  open: boolean;
}

export type MathSpan = Span & { kind: "box"; box: Extract<Box, { type: "math" }> };
/** 全部的去向，连表格格子里的。 */
function* flat(spans: readonly Span[]): Generator<Span> {
  for (const s of spans) if (s.kind === "box" && s.box.type === "table") for (const row of [s.box.head, ...s.box.rows]) for (const cell of row) yield* flat(cell.spans); else yield s;
}
/** 全部的公式，连表格格子里的，按原文的先后。 */
export function* formulas(spans: readonly Span[]): Generator<MathSpan> { for (const s of flat(spans)) if (s.kind === "box" && s.box.type === "math") yield s as MathSpan; }
/** 公式里面还有一个没转义的 $：多半是左边那个 $ 还没关，关到后面一条公式的头上去了。 */
const swallowed = (tex: string): boolean => tex.replace(/\\[\s\S]/g, "").includes("$");

/** 光标（选区）所在的公式。选区两头都在同一条里才算；光标紧跟在关上的定界符后面也算（从左往右写，写完停在这里）。 */
export function mathAt(text: string, compiled: Compiled, start: number, end = start): MathHere | null {
  let here: MathSpan | null = null;
  for (const s of formulas(compiled.spans)) {
    if (s.from >= start) break;
    if (end <= s.to) here = s;
  }
  const open = start === end && (!here || swallowed(here.box.tex)) ? openAt(text, compiled, start) : null;
  return open ?? (here && { from: here.from, to: here.to, tex: here.box.tex, display: here.box.display, open: false });
}

// ── 还没关上的 ──

const PAIRS = [["\\[", "\\]"], ["\\(", "\\)"], ["$$", "$$"], ["$", "$"]] as const;
/** 单个 $ 后面跟着的像是平常的话：价钱、中文、连着两个英文词。多半不是公式，不弹。 */
function looksLikeProse(tex: string): boolean {
  let bare = tex.replace(/\\[a-zA-Z]+|\\[\s\S]/g, " ");
  for (let before = ""; before !== bare;) { before = bare; bare = bare.replace(/\{[^{}]*\}?/g, " "); }
  return /^\s*\d[\d.,]*\s*$/.test(tex) || /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Hang}]/u.test(bare) || /[\dA-Za-z]\s+[A-Za-z]{3,}|[A-Za-z]{3,}\s+[A-Za-z]{2,}/.test(bare);
}

function openAt(text: string, { lines, spans }: Compiled, caret: number): MathHere | null {
  const at = lines.findIndex((l) => caret <= l.to), role = lines[at]?.role.type;
  if (!role || role === "code" || role === "html") return null;
  for (const s of flat(spans)) if (s.kind === "text" && s.attrs.includes("code") && s.from < caret && caret <= s.to) return null;   // 行内代码
  // 只编译光标所在的这一段：公式里不许有空行，往前到空行为止；套在列表、引用里的，一直退到最外层的开头（缩进要从那里算）
  let first = at;
  while (first > 0 && lines[first - 1]!.role.type !== "blank") first--;
  if (lines[first]!.in.length || /^[ \t]/.test(text.slice(lines[first]!.from, lines[first]!.to))) while (first > 0 && (lines[first - 1]!.role.type === "blank" || lines[first - 1]!.in.length)) first--;
  const start = lines[first]!.from;
  let after = start;
  for (const s of formulas(spans)) if (s.to <= caret) after = Math.max(after, s.to);
  const tail = text.slice(after, caret);
  if (!/\$|\\[([]/.test(tail)) return null;
  const body = text.slice(start, caret).replace(/(^|[^\\])((?:\\\\)*)\\$/, "$1$2").trimEnd();   // 末尾落单的反斜杠是一个命令刚开头，不让它把补上的定界符吃掉
  for (const [opener, closer] of PAIRS) {
    if (!tail.includes(opener)) continue;
    const trial = body + closer;
    for (const s of formulas(compile(trial).spans)) {
      if (s.to !== trial.length || swallowed(s.box.tex) || (closer === "$" && looksLikeProse(s.box.tex))) continue;
      return { from: start + s.from, to: caret, tex: s.box.tex, display: s.box.display, open: true };
    }
  }
  return null;
}

/** 写到一半的公式补成画得出来的，从补得最少的开始试：把还开着的花括号、环境、\left 按顺序关上；还缺的那一格（分母、上标）留空。 */
export function completions(tex: string): string[] {
  const open: string[] = [];
  for (const [token, name] of tex.matchAll(/\\begin\s*\{([^{}]*)\}|\\end\s*\{[^{}]*\}|\\(?:left|right)(?![a-zA-Z])|\\[\s\S]|[{}]/g)) {
    if (name != null) open.push(`\\end{${name}}`);
    else if (token === "{") open.push("}");
    else if (token === "\\left") open.push("\\right.");
    else if (token === "}" || token === "\\right" || token.startsWith("\\end")) open.pop();
  }
  const [first = "", ...rest] = open.reverse(), after = rest.join("");
  return [...new Set([tex + first + after, `${tex}{}${first}${after}`, `${tex}${first}{}${after}`, `${tex}{}{}${first}${after}`])];
}
