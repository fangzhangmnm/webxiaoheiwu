// Markdown 块一级的读法：一行归谁，只看它的缩进列。纯函数，不碰 DOM。created 2026-12-25 by Claude Code（会话 wxhw-paper2）
//   规则 = ai-docs/workorders/markdown-paper.md 第 2 刀「读法」十二条。只给 compile.ts 用；行内归 dialect.ts。
//   和 CommonMark 不一样的只有「层」：CommonMark 的层是列表项和引用的容器，这里一行属于上面最近的、列比它小的那一行，任何一行都能有下属。于是没有惰性续行，四格缩进也不是代码。
//   记号怎么认、什么能打断一段、标题 / 分隔线 / HTML 块 / 链接定义怎么写，都照 CommonMark 0.31.2；表格照 GFM。
import { closerIn, labelKey, unescape, type Definitions } from "./dialect.ts";
import type { Align, Head, Line, Range, Role } from "./compile.ts";

/** 一块。行都是 lines 的下标，to 那一行也算在里面。段落和标题以外的块，字里没有行内的标记要认（表格的格子除外）。 */
export type Block =
  | { type: "text"; from: number; to: number }
  /** underline = 下划线式的：底下那一行 === / --- 是第几行。mark / tail = # 式的：开头、结尾的 # 连着旁边的空白。 */
  | { type: "heading"; from: number; to: number; underline: number } | { type: "atx"; line: number; mark: Range; tail: Range }
  | { type: "rule"; line: number }
  | { type: "fence"; from: number; to: number; closed: boolean }
  /** body = 定界符里面的字，一行一段；end = 右边定界符的末尾。 */
  | { type: "math"; from: number; to: number; body: Range[]; end: number }
  /** tags = 标签；false = 注释、<? … ?>。 */
  | { type: "html"; from: number; to: number; tags: boolean }
  | { type: "table"; from: number; to: number; align: Align[]; rows: Range[][] };
export interface Blocks { lines: Line[]; blocks: Block[]; definitions: Definitions }

/** 一行字的位置：每剥掉一个 >，里面从第几列起，最后一个数 = 字的列。两行一样 = 能是同一段。 */
type Path = number[];
interface Row { heads: Head[]; start: number; blank: boolean; /** 字的位置：列表的记号当成空白。 */ path: Path; /** 到第一个列表记号为止的位置：比归属用。 */ own: Path }

// 行尾 = 后面没有字，或者是 \n（$ 会把 \r 也当行尾）
const BULLET = /[-*+](?![^ \t\n])/y, ORDERED = /\d{1,9}[.)](?![^ \t\n])/y, SPACES_ONLY = /[ \t]*(?![^\n])/y;
const RULE = /(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})(?![^\n])/y;
const UNDERLINE = /^(?:=+|-+)[ \t]*$/, ATX = /^(#{1,6})(?:[ \t]+|$)/, FENCE = /^(?:(`{3,})([^`]*)|(~{3,})(.*))$/;
const DELIMITERS = /^\|?(?:[ \t]*:?-+:?[ \t]*\|)+(?:[ \t]*:?-+:?[ \t]*)?$/;
const HTML: readonly [open: RegExp, close: RegExp | null][] = [
  [/^<(?:script|pre|style|textarea)(?=[\s>]|$)/i, /<\/(?:script|pre|style|textarea)>/i], [/^<!--/, /-->/], [/^<\?/, /\?>/], [/^<![a-z]/i, />/], [/^<!\[CDATA\[/, /\]\]>/],
  [/^<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?=[ \t]|\/?>|$)/i, null],
  [/^(?:<[a-z][a-z\d-]*(?:\s+[a-z:_][\w.:-]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*\/?>|<\/[a-z][a-z\d-]*\s*>)[ \t]*$/i, null],   // 单独一个标签：打断不了一段
];
const COMMENTS: ReadonlySet<number> = new Set([1, 2]);

const at = (re: RegExp, text: string, pos: number): RegExpExecArray | null => { re.lastIndex = pos; return re.exec(text); };
const same = (a: Path, b: Path): boolean => a.length === b.length && a.every((n, i) => n === b[i]);
/** a 那一行的列比 b 小：第一个不一样的数说了算；一个比另一个多几层引用、别的都一样 = 谁也不属于谁。 */
const owns = (a: Path, b: Path): boolean => { const i = a.findIndex((n, k) => n !== b[k]); return i >= 0 && i < b.length && a[i]! < b[i]!; };
const isSpace = (ch: string | undefined): boolean => ch === " " || ch === "\t";

export function readBlocks(source: string): Blocks {
  const spans: Range[] = [];
  for (let from = 0; ;) { const n = source.indexOf("\n", from), to = n < 0 ? source.length : n; spans.push({ from, to }); if (n < 0) break; from = n + 1; }

  // ── 一行的开头 ──

  /** 从左到右剥：空白、> 、列表的记号。open = 上面那一段的位置：同一个位置上，只有写了字的 1. 和写了字的 - 能打断它。 */
  function read(line: Range, open: Path | null): Row {
    const heads: Head[] = [], path: Path = [], { to } = line;
    let pos = line.from, col = 0, base = 0, own: Path | null = null;   // base = 这一层从第几列起
    for (;;) {
      while (pos < to && isSpace(source[pos])) { col += source[pos] === "\t" ? 4 - (col % 4) : 1; pos++; }
      const column = col - base;
      if (pos < to && source[pos] === ">") {
        heads.push({ type: "quote", from: pos, to: pos + 1, column, text: ">" });
        path.push(column); pos++; col++;
        base = pos < to && isSpace(source[pos]) ? col + 1 : col;   // 紧跟着的一格空白算 > 的
        continue;
      }
      if (pos < to && !at(RULE, source, pos)) {
        const mark = at(BULLET, source, pos) ?? at(ORDERED, source, pos);
        if (mark) {
          const end = pos + mark[0].length, empty = at(SPACES_ONLY, source, end) !== null;
          const breaks = !open || own || !same(open, [...path, column]) || (!empty && (mark[0].length === 1 || parseInt(mark[0], 10) === 1));
          if (breaks) {
            heads.push({ type: "item", from: pos, to: end, column, text: mark[0] });
            own ??= [...path, column];
            pos = end; col += mark[0].length;
            if (!empty) continue;
            path.push(col + 1 - base);
            return { heads, start: to, blank: true, path, own };
          }
        }
      }
      path.push(column);
      return { heads, start: pos, blank: pos >= to, path, own: own ?? path };
    }
  }
  /** 照 path 这一层剥开一行：引用要够数，字的列不能更小（空行不算）。离开这一层了 = null。start = 去掉这一层的缩进之后；text = 再去掉多出来的空白。 */
  function within(line: Range, path: Path): { heads: Head[]; start: number; text: number; extra: number; blank: boolean } | null {
    const heads: Head[] = [], { to } = line, last = path.length - 1;
    let pos = line.from, col = 0, base = 0;
    const step = (): void => { col += source[pos] === "\t" ? 4 - (col % 4) : 1; pos++; };
    for (let k = 0; ; k++) {
      while (pos < to && isSpace(source[pos]) && (k < last || col - base < path[k]!)) step();
      const start = pos;
      while (pos < to && isSpace(source[pos])) step();
      const column = col - base;
      if (k === last) return pos < to && column < path[k]! ? null : { heads, start, text: pos, extra: column - path[k]!, blank: pos >= to };
      if (source[pos] !== ">" || pos >= to || column < path[k]!) return null;
      heads.push({ type: "quote", from: pos, to: pos + 1, column, text: ">" });
      pos++; col++;
      base = pos < to && isSpace(source[pos]) ? col + 1 : col;
    }
  }

  // ── 一块一块往下读 ──

  const lines: Line[] = [], blocks: Block[] = [], definitions = new Map<string, { url: string; title: string }>();
  const above: { from: number; own: Path }[] = [];   // 还能有下属的几行，从外到里
  const unclosed = new Map<string, number>();   // 独立公式：这一种开头往后找，找到第几行都没关上；同一段里后面的开头不用再找一遍
  let para: { from: number; path: Path } | null = null;

  const add = (n: number, { heads, start, own }: Pick<Row, "heads" | "start" | "own">, role: Role, owner: number | null): void => {
    const quotes = heads.filter((h) => h.type === "quote").length, first = heads.findIndex((h) => h.type === "item");
    lines.push({ ...spans[n]!, column: first < 0 ? own.at(-1)! : heads[first]!.column, quotes, heads, start, owner, role });
  };
  /** 这一行属于谁；它自己也可以有下属了。 */
  const settle = (n: number, own: Path): number | null => {
    while (above.length && !owns(above.at(-1)!.own, own)) above.pop();
    const owner = above.at(-1)?.from ?? null;
    above.push({ from: spans[n]!.from, own });
    return owner;
  };
  /** 这一段写完了（到第 end 行之前）。开头的链接定义先拿出来；underline = 底下那一行是第几行。都是定义、一行字都不剩 = false。 */
  const finish = (end: number, underline = -1): boolean => {
    if (!para) return false;
    let { from } = para;
    para = null;
    if (source[lines[from]!.start] === "[") {
      const text = lines.slice(from, end).map((l) => source.slice(l.start, l.to)).join("\n");
      for (let used = 0; from < end;) {
        const found = definition(text.slice(used));
        if (!found) break;
        const key = labelKey(found.label);
        if (!definitions.has(key)) definitions.set(key, { url: found.url, title: found.title });   // 同名的以第一个为准（规范）
        for (let k = 0; k < found.lines; k++) lines[from++]!.role = { type: "definition" };
        used += found.length;
      }
    }
    if (from >= end) return false;
    if (underline < 0) blocks.push({ type: "text", from, to: end - 1 });
    else {
      const level = source[lines[underline]!.start] === "=" ? 1 : 2;
      for (let k = from; k < end; k++) lines[k]!.role = { type: "heading", level };
      lines[underline]!.role = { type: "underline", level };
      blocks.push({ type: "heading", from, to: end - 1, underline });
    }
    return true;
  };

  /** 第 n 行起是不是独占整行的公式：是 = 读完的那几行；没关上、中间空了行、离开了这一层、碰到代码围栏、关上之后还有字 = null。 */
  function math(n: number, start: number, path: Path): { to: number; body: Range[]; end: number; rest: { heads: Head[]; start: number }[] } | null {
    const open = source.slice(start, start + 2), close = open === "$$" ? "$$" : open === "\\[" ? "\\]" : "";
    if (!close) return null;
    const body: Range[] = [], rest: { heads: Head[]; start: number }[] = [], kind = `${close} ${path}`;
    for (let k = n, from = start + 2; ; k++) {
      const { to } = spans[k]!, end = closerIn(source, from, close);
      if (end >= 0) {
        if (end > from) body.push({ from, to: end });
        return !source.slice(end + 2, to).trim() && body.some((r) => source.slice(r.from, r.to).trim()) ? { to: k, body, end: end + 2, rest } : null;
      }
      if (n < (unclosed.get(kind) ?? 0)) return null;
      if (to > from) body.push({ from, to });
      const next = k + 1 < spans.length ? within(spans[k + 1]!, path) : null;
      if (!next || next.blank || FENCE.test(source.slice(next.text, spans[k + 1]!.to))) { unclosed.set(kind, k + 1); return null; }
      rest.push(next); from = next.start;
    }
  }
  /** 第 n 行是不是表头：下一行是分隔行，格数一样。 */
  function table(n: number, start: number, path: Path): { align: Align[]; head: Range[] } | null {
    const under = spans[n + 1] && within(spans[n + 1]!, path);
    if (!under || under.blank || under.extra > 3) return null;
    const raw = source.slice(under.text, spans[n + 1]!.to).trimEnd();
    if (!DELIMITERS.test(raw)) return null;
    const head = cells(source, start, spans[n]!.to);
    const align = raw.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c): Align => { const s = c.trim(), l = s.startsWith(":"), r = s.endsWith(":"); return l && r ? "center" : r ? "right" : l ? "left" : null; });
    return head && head.length === align.length ? { align, head } : null;
  }
  const html = (rest: string, inPara: boolean): number => (rest[0] === "<" ? HTML.findIndex(([open], i) => !(inPara && i === 6) && open.test(rest)) : -1);
  /** 这一行自己开头了一块（表格到这里为止）。 */
  const starts = (n: number): boolean => {
    const row = read(spans[n]!, null), rest = source.slice(row.start, spans[n]!.to);
    return row.heads.some((h) => h.type === "item") || ATX.test(rest) || FENCE.test(rest) || at(RULE, source, row.start) !== null || html(rest, true) >= 0;
  };

  for (let n = 0; n < spans.length; n++) {
    const span = spans[n]!, row = read(span, (para as { path: Path } | null)?.path ?? null), hasItem = row.heads.some((h) => h.type === "item"), { start, path } = row;
    let inPara: boolean = para !== null && !row.blank && !hasItem && same((para as { path: Path }).path, path);
    if (!inPara) finish(n);
    if (row.blank) { add(n, row, { type: "blank" }, hasItem ? settle(n, row.own) : null); continue; }
    const owner = settle(n, row.own), rest = source.slice(start, span.to);

    if (inPara && UNDERLINE.test(rest)) {
      add(n, row, { type: "text" }, owner);
      if (!finish(n, n)) para = { from: n, path };   // 上面都是链接定义，没有一段字可以当标题：这一行自己是普通字
      continue;
    }
    const atx = ATX.exec(rest);
    if (atx) {
      finish(n);
      const mark = { from: start, to: start + atx[0].length }, tail = /(?:(?:^|[ \t]+)#+)?[ \t]*$/.exec(rest.slice(atx[0].length))!;
      add(n, row, { type: "heading", level: atx[1]!.length }, owner);
      blocks.push({ type: "atx", line: n, mark, tail: { from: mark.to + tail.index, to: span.to } });
      continue;
    }
    const fence = FENCE.exec(rest);
    if (fence) {
      finish(n);
      const mark = (fence[1] ?? fence[3])!, lang = unescape((fence[2] ?? fence[4])!.trim()).split(/\s/)[0]!, close = new RegExp(`^${mark[0]}{${mark.length},}[ \\t]*$`), from = n;
      add(n, row, { type: "code", part: "open", lang }, owner);
      let closed = false;
      while (!closed && n + 1 < spans.length) {
        const next = within(spans[n + 1]!, path);
        if (!next) break;
        n++;
        closed = !next.blank && next.extra < 4 && close.test(source.slice(next.text, spans[n]!.to));
        add(n, { heads: next.heads, start: closed ? next.text : next.start, own: path }, { type: "code", part: closed ? "close" : "body", lang }, owner);
      }
      blocks.push({ type: "fence", from, to: n, closed });
      continue;
    }
    if (at(RULE, source, start)) { finish(n); add(n, row, { type: "rule" }, owner); blocks.push({ type: "rule", line: n }); continue; }
    const kind = html(rest, inPara);
    if (kind >= 0) {
      finish(n);
      const close = HTML[kind]![1], from = n;
      add(n, row, { type: "html" }, owner);
      for (let done = !!close?.test(rest); !done && n + 1 < spans.length;) {
        const next = within(spans[n + 1]!, path);
        if (!next || (!close && next.blank)) break;
        n++;
        add(n, { heads: next.heads, start: next.text, own: path }, { type: "html" }, owner);
        done = !!close?.test(source.slice(next.text, spans[n]!.to));
      }
      blocks.push({ type: "html", from, to: n, tags: !COMMENTS.has(kind) });
      continue;
    }
    const formula = math(n, start, path);
    if (formula) {
      finish(n);
      add(n, row, { type: "math" }, owner);
      formula.rest.forEach((next, k) => add(n + 1 + k, { ...next, own: path }, { type: "math" }, owner));
      blocks.push({ type: "math", from: n, to: formula.to, body: formula.body, end: formula.end });
      n = formula.to;
      continue;
    }
    const grid = rest.includes("|") ? table(n, start, path) : null;
    if (grid) {
      finish(n);
      const from = n, rows = [grid.head];
      add(n, row, { type: "table" }, owner);
      for (;;) {
        const next = spans[n + 1] && within(spans[n + 1]!, path);
        if (!next || next.blank || next.extra > 3) break;
        const found = n > from ? cells(source, next.text, spans[n + 1]!.to) : [];   // 第二行是分隔行
        if (!found || (n > from && starts(n + 1))) break;
        n++;
        add(n, { heads: next.heads, start: next.text, own: path }, { type: "table" }, owner);
        if (n > from + 1) rows.push(found);
      }
      blocks.push({ type: "table", from, to: n, align: grid.align, rows });
      continue;
    }
    add(n, row, { type: "text" }, owner);
    if (!inPara) { inPara = true; para = { from: n, path }; }
  }
  finish(spans.length);
  return { lines, blocks, definitions };
}

/** 表格的一行切成格子，两头的空白不算。没有不带反斜杠的竖线 = null。 */
function cells(source: string, from: number, to: number): Range[] | null {
  const cuts: number[] = [];
  for (let i = from; i < to; i++) if (source[i] === "\\") i++; else if (source[i] === "|") cuts.push(i);
  if (!cuts.length) return null;
  const out: Range[] = [];
  for (let i = 0, a = from; i <= cuts.length; i++) {
    const b = cuts[i] ?? to, s = source.slice(a, b), lead = s.length - s.trimStart().length;
    if (s.trim()) out.push({ from: a + lead, to: a + s.trimEnd().length });
    else if (i > 0 && i < cuts.length) out.push({ from: a, to: a });   // 行首、行尾那根竖线外面没有格子
    a = b + 1;
  }
  return out;
}

const LABEL = /^\[((?:[^[\]\\]|\\[^])*)\]:[ \t]*(?:\n[ \t]*)?/;
const TITLE = /^(?:"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'|\((?:[^()\\]|\\[^])*\))[ \t]*(?:\n|$)/;
/** 一段字开头的一条链接定义 [名字]: 网址 "题"。名字以 ^ 开头的是脚注的写法，不算。 */
function definition(text: string): { label: string; url: string; title: string; length: number; lines: number } | null {
  const head = LABEL.exec(text), label = head?.[1] ?? "";
  if (!head || !label.trim() || label.length > 999 || label.startsWith("^")) return null;
  const url = destinationAt(text, head[0].length);
  if (!url) return null;
  const rest = head[0].length + url.length, gap = /^[ \t]*(?:\n[ \t]*)?/.exec(text.slice(rest))![0], end = /^[ \t]*(?:\n|$)/.exec(text.slice(rest));
  const title = gap ? TITLE.exec(text.slice(rest + gap.length))?.[0] : undefined;
  if (title === undefined && !end) return null;
  const length = title !== undefined ? rest + gap.length + title.length : rest + end![0].length, used = text.slice(0, length);
  return { label, url, title: title?.trimEnd() ?? "", length, lines: used.split("\n").length - (used.endsWith("\n") ? 1 : 0) };
}
/** 从 from 起的一个链接地址，连尖括号；没有 = ""。 */
function destinationAt(text: string, from: number): string {
  if (text[from] === "<") return /^<(?:[^<>\n\\]|\\.)*>/.exec(text.slice(from))?.[0] ?? "";
  let depth = 0, i = from;
  for (; i < text.length; i++) {
    const ch = text[i]!;
    if (/[\s\u0000-\u001f\u007f]/.test(ch)) break;
    if (ch === "\\" && i + 1 < text.length && !/\s/.test(text[i + 1]!)) i++;
    else if (ch === "(") depth++;
    else if (ch === ")" && --depth < 0) return "";
  }
  return depth ? "" : text.slice(from, i);
}
