// 改过的公式怎么写回原文。纯函数，不碰 DOM。created 2026-12-24 by Claude Code（会话 wxhw-kb2；工单 ai-docs/workorders/keyboard.md 第 2 刀）
//   编译出来的 tex 是拿来画的：定界符、行首的 > 和缩进、两头的空白都去掉了，表格里的 \| 变成了 |。拿它盖掉原文会丢字。
//   这里只换定界符里面、两头空白以内的那一段，行首的前缀和表格的转义照原来的补上，再重新编译一遍核对。
//   调用方可以指望的（test/math-source.test.mjs 拿四种定界符 × 引用 / 列表 / 表格核）：
//     · 没改 tex，写出来的原文逐字不变；改了，交出去的也只是真正不一样的那一小截。
//     · 写完再编译，同一个地方还是一条公式，画的正是交进来的 tex，别处一样都没变。做不到就 null：这一下不接，稿子不动。
//     · 每次都从打开时的原文算起：改空了又写上字，定界符还是原来那一对。
import { compile, type Compiled, type Range } from "./compile.ts";
import { formulas } from "./math-at.ts";

export interface Edit extends Range { insert: string }
export interface MathSource extends Range {
  /** write 照着算的那份原文：打开时的全文。 */
  readonly source: string;
  /** 打开时的 tex。 */
  readonly tex: string;
  readonly display: boolean;
  /** 独占整行。 */
  readonly block: boolean;
  /** 换成 tex，要在打开时的原文上改哪里。tex 是空的 = 连定界符整条拿掉。写进去就不再是这一条公式了 = null。 */
  write(tex: string): Edit | null;
}

/** 两头的空白不算。`\ ` 里的空格是公式的一部分，去了会剩一个落单的反斜杠：这种不收。 */
const trimmed = (tex: string): string | null => { const t = tex.trim(); return /(?:^|[^\\])(?:\\\\)*\\$/.test(t) ? null : t; };

/** from = 公式（连定界符）在原文里的起点。那里没有公式 = null。 */
export function mathSource(source: string, from: number, compiled: Compiled = compile(source)): MathSource | null {
  const before = [...formulas(compiled.spans)], here = before.find((s) => s.from === from);
  if (!here) return null;
  const { box, to } = here, { body } = box;
  const inTable = [...formulas(compiled.spans.filter((s) => s.kind === "box" && s.box.type === "table"))].includes(here);
  const raw = body.map((r) => source.slice(r.from, r.to)).join("\n");
  /** raw 的第 i 个字在原文哪里。 */
  const at = (i: number): number => { for (const r of body) { const size = r.to - r.from; if (i <= size) return r.from + i; i -= size + 1; } return body.at(-1)!.to; };
  const start = at(raw.length - raw.trimStart().length), stop = at(raw.trimEnd().length);
  /** 每一行和下一行之间的原文：换行，连着下一行行首的前缀。 */
  const gaps = body.slice(1).map((r, i) => ({ from: body[i]!.to, to: r.from })).filter((g) => g.from >= start && g.to <= stop).map((g) => source.slice(g.from, g.to));

  /** 除了这一条公式，编译出来的一切。until 往后的位置加上 shift，两份才好比。 */
  const others = (c: Compiled, own: unknown, until: number, shift: number): string => JSON.stringify(
    [c.spans, c.lines.filter((l) => l.to < from || l.from > until)],
    (key, v: unknown) => (v === own ? null : typeof v === "number" && ["from", "to", "start", "owner"].includes(key) && v >= until ? v + shift : v),
  );
  const holds = (full: string, tex: string): boolean => {
    const next = compile(full), after = [...formulas(next.spans)], now = after.find((s) => s.from === from), grown = full.length - source.length;
    if (!tex) return after.length === before.length - 1;   // 整条拿掉：只看别的公式还是那几条。两边的 ** 贴到一起这类照普通删字，不管
    return !!now && now.to === to + grown && now.box.tex === tex && now.box.display === box.display && now.box.block === box.block
      && others(compiled, box, to, grown) === others(next, now.box, to + grown, 0);
  };

  const write = (next: string): Edit | null => {
    const tex = trimmed(next);
    if (tex === null) return null;
    const lines = tex.split("\n"), joints = lines.length - 1;
    if (joints > gaps.length) return null;
    // 少了几行：没动过的头几行配原来的头几处，剩下的配末尾的
    const old = box.tex.split("\n");
    let same = 0;
    while (same < joints && old[same] === lines[same]) same++;
    const between = [...gaps.slice(0, same), ...gaps.slice(gaps.length - (joints - same))];
    let text = "", kept = "";
    lines.forEach((line, i) => {
      if (!line.trim()) return;   // 中间删空的一行不留着：公式里不许有空行
      text += (text ? between[i - 1]! : "") + (inTable ? line.replaceAll("|", "\\|") : line);
      kept += (kept ? "\n" : "") + line;
    });
    const [a, b] = text ? [start, stop] : [from, to];
    const full = source.slice(0, a) + text + source.slice(b);
    return holds(full, kept) ? difference(source, full, a, b) : null;
  };
  return { source, from, to, tex: box.tex, display: box.display, block: box.block, write };
}

/** 在 text 的第 at 个字处新开一条空公式。稿子先不动：交回的这一份照「那里已经写着一条」算（source 里垫了一个字），从空的写起；write("") 正好是 text 原样，所以什么都没写就走开，稿子里什么都不剩。
 *  display：那一行没有别的字就独占一行，有就夹在字里。开不了（在代码、网址、别的公式里，或者开了会改掉别的公式）= null。 */
export function blankSource(text: string, at: number, display: boolean): MathSource | null {
  const old = [...formulas(compile(text).spans)];
  for (const [opener, closer] of display ? [["$$", "$$"], ["\\[", "\\]"]] as const : [["$", "$"], ["\\(", "\\)"]] as const) {
    const source = `${text.slice(0, at)}${opener}x${closer}${text.slice(at)}`, compiled = compile(source), now = [...formulas(compiled.spans)];
    const here = now.find((s) => s.from <= at && at < s.to);
    if (here?.box.tex !== "x" || here.box.display !== display || now.length !== old.length + 1) continue;
    if (!now.filter((s) => s !== here).every((s, i) => s.box.tex === old[i]!.box.tex && s.box.display === old[i]!.box.display)) continue;
    const made = mathSource(source, here.from, compiled), none = made?.write("");
    if (made && none && source.slice(0, none.from) + none.insert + source.slice(none.to) === text) return made;
  }
  return null;
}

/** a 的 [from, to) 换过之后是 b：只留真正不一样的那一截。 */
function difference(a: string, b: string, from: number, to: number): Edit {
  let end = to + b.length - a.length;
  while (from < Math.min(to, end) && a[from] === b[from]) from++;
  while (from < Math.min(to, end) && a[to - 1] === b[end - 1]) { to--; end--; }
  return { from, to, insert: b.slice(from, end) };
}
