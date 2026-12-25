// Markdown 的方言：@lezer/markdown（CommonMark）+ 表格、任务列表 + 下面几处改动。纯函数，不碰 DOM。created 2026-12-24 by Claude Code（会话 wxhw-md4）
//   工单 ai-docs/workorders/markdown-epoch.md 第 4 刀。只给 compile.ts 用；别处要的是 compile() 的结果，不是语法树。
//
// 和 CommonMark / GFM 不一样的地方（文件仍是标准 Markdown，这些只是读法）：
//   1. 公式 $…$、$$…$$、\(…\)、\[…\]（工单「方言」）。行内的不跨行；独占几行的 $$ / \[ 中间不许有空行（LaTeX 的独立公式本来就不许），没有关上的不算公式、照原文。
//      代价：\( \) \[ \] 成对出现就是公式，不再当「转义的括号」读（Pandoc 的 tex_math_single_backslash 同一条代价）。
//   2. 下划线式标题不认：一行字下面紧跟 --- 是分隔线，=== 是普通字。
//      --- 在这里有用处（12-08 立项讨论：线以上是共同看的，线以下是话），而一行一条地写的稿子里，标准读法会把线上面整段变成二级标题。TXT 导出（export/markdown-tree.ts）本来就不认它。
//   3. 强调的定界符挨着中日韩文字时放宽：「**重点：**后面」在 CommonMark 里关不上、星号原样露出来，这里认。
//      规则照 markdown-cjk-friendly 那份提案：全角标点不当标点；半角标点另一侧是中日韩文字也算数。~~删除线~~ 同一条。
//   4. [方括号] 只有真的指向某处才是链接：后面跟 (网址)，或者文里有 [方括号]: 网址 这样的定义。Lezer 自己不核对定义，凡是方括号都当链接。
//      [^1] 这种脚注记号一律当普通字。
//   5. 网址自动认成链接时，碰到中文标点就停（「见 https://a.b/c，然后」）。电子邮件地址不认。
import { parser as commonmark, InlineContext, Strikethrough, Table, TaskList } from "@lezer/markdown";
import type { BlockContext, DelimiterType, Element, InlineParser, Line, MarkdownConfig } from "@lezer/markdown";
import type { Tree } from "@lezer/common";

/** 链接定义的名字（labelKey）→ 它指向哪；url / title 是原文，没去掉尖括号、引号和转义。 */
export type Definitions = ReadonlyMap<string, { url: string; title: string }>;

// 解析是同步的，解析器本身没有地方放「这一次的全文」和「文里有哪些链接定义」，放在这里；只有 parse() 写。
let source = "";
let defined: ReadonlySet<string> = new Set();
let unclosed = new Map<string, number>();   // 独立公式：这一种开头（定界符 + 套在哪）往后找，找到第几个字都没关上；同一段里后面的开头不用再找一遍

const DOLLAR = 36, BACKSLASH = 92, NEWLINE = 10, BACKTICK = 96;

// ── 公式 ──

/** text 里从 from 起第一个没被反斜杠转义的 close（"$$" / "\\]" / "\\)"）；没有 = -1。不过行尾。 */
function closerIn(text: string, from: number, close: string): number {
  for (let i = from; i < text.length; i++) {
    if (text.startsWith(close, i)) return i;
    const ch = text.charCodeAt(i);
    if (ch === NEWLINE) return -1;
    if (ch === BACKSLASH && text.charCodeAt(i + 1) !== NEWLINE) i++;
  }
  return -1;
}

/** $…$ 的右边那个 $：左边不是空白、右边不是数字（「$20 和 $30」不是公式）；里面有反引号的不算（行内代码在后面开着）。 */
function dollarCloser(text: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (ch === NEWLINE || ch === BACKTICK) return -1;
    if (ch === BACKSLASH) { if (text.charCodeAt(i + 1) !== NEWLINE) i++; }
    else if (ch === DOLLAR && !/\s/.test(text[i - 1]!) && !/\d/.test(text[i + 1] ?? "")) return i;
  }
  return -1;
}

const inlineMath: InlineParser = {
  name: "MathInline",
  before: "Escape",   // \( \[ 先问是不是公式，不是再当转义
  parse(cx, next, pos) {
    if (next !== DOLLAR && next !== BACKSLASH) return -1;
    const at = pos - cx.offset, second = cx.char(pos + 1);
    let size = 2, end = -1;
    if (next === BACKSLASH) {
      if (second === 40) end = closerIn(cx.text, at + 2, "\\)");
      else if (second === 91) end = closerIn(cx.text, at + 2, "\\]");
    } else if (cx.text.charCodeAt(at - 1) === DOLLAR) return -1;   // 没关上的 $$ 的第二个 $ 不再单独开头
    else if (second === DOLLAR) end = closerIn(cx.text, at + 2, "$$");
    else if (second !== -1 && !/\s/.test(cx.text[at + 1]!)) { size = 1; end = dollarCloser(cx.text, at + 1); }
    if (end < 0 || !cx.text.slice(at + size, end).trim()) return -1;
    const to = cx.offset + end + size;
    return cx.addElement(cx.elt("MathInline", pos, to, [cx.elt("MathMark", pos, pos + size), cx.elt("MathMark", to - size, to)]));
  },
};

/** 行首的空白有几列（制表符到下一个 4 的倍数）。 */
function columns(text: string): number {
  let col = 0;
  for (const ch of text) { if (ch === " ") col++; else if (ch === "\t") col += 4 - (col % 4); else break; }
  return col;
}

/** 这一行起是不是一个独占整行的公式：是 = 占几行，不是 = 0。只往后看，不动解析位置。 */
function mathLines(cx: BlockContext, line: Line): number {
  const { text } = line, open = text.slice(line.pos, line.pos + 2);
  const close = open === "$$" ? "$$" : open === "\\[" ? "\\]" : "";
  if (!close) return 0;
  const same = closerIn(text, line.pos + 2, close);
  if (same >= 0) return !text.slice(same + 2).trim() && text.slice(line.pos + 2, same).trim() ? 1 : 0;
  // 关在后面的行上：同一个引用 / 列表项里、中间没有空行、关上之后那一行没有别的字
  const quotes = text.slice(0, line.basePos).split(">").length - 1;
  const kind = `${close} ${quotes} ${line.baseIndent}`;
  if (cx.lineStart < (unclosed.get(kind) ?? 0)) return 0;
  const inQuotes = new RegExp(`^(?:[ \\t]*>){${quotes}}`);
  let body = text.slice(line.pos + 2).trim();
  for (let n = 2, from = cx.lineStart + text.length + 1; from <= source.length; n++) {
    let to = source.indexOf("\n", from);
    if (to < 0) to = source.length;
    const raw = source.slice(from, to), prefix = inQuotes.exec(raw)?.[0].length ?? -1;
    const rest = raw.slice(Math.max(prefix, 0));
    if (prefix < 0 || !rest.trim() || (!quotes && columns(raw) < line.baseIndent)) { unclosed.set(kind, from); return 0; }   // 掉出引用了 / 空行 / 掉出列表项了
    const end = closerIn(rest, 0, close);
    if (end >= 0) return !rest.slice(end + 2).trim() && (body + rest.slice(0, end)).trim() ? n : 0;
    body += rest.trim();
    from = to + 1;
  }
  unclosed.set(kind, source.length + 1);
  return 0;
}

const mathBlock: MarkdownConfig = {
  defineNodes: [{ name: "MathBlock", block: true }, "MathInline", "MathMark", "MathText"],
  parseBlock: [{
    name: "MathBlock",
    after: "IndentedCode",
    endLeaf: (cx, line) => mathLines(cx, line) > 0,   // 紧跟在一行字后面也算（AI 的回复常这么写）
    parse(cx, line) {
      const lines = mathLines(cx, line);
      if (!lines) return false;
      const from = cx.lineStart + line.pos, close = line.text[line.pos] === "$" ? "$$" : "\\]";
      const parts = [cx.elt("MathMark", from, from + 2)];
      for (let n = 1, start = line.pos + 2; ; n++, start = line.basePos) {
        const end = n === lines ? closerIn(line.text, start, close) : line.text.length;
        if (end > start) parts.push(cx.elt("MathText", cx.lineStart + start, cx.lineStart + end));
        if (n === lines && end >= 0) {
          const to = cx.lineStart + end + 2;
          parts.push(cx.elt("MathMark", to - 2, to));
          cx.nextLine();
          cx.addElement(cx.elt("MathBlock", from, to, parts));
          return true;
        }
        // 引用套列表这类缩进没有逐列核对：真走到这里发现掉出去了，已经读过的几行当普通字，一个字不丢
        if (n === lines || !cx.nextLine() || (line as unknown as { depth: number }).depth < cx.depth) {
          cx.addElement(cx.elt("Paragraph", from, cx.prevLineEnd()));
          return true;
        }
      }
    },
  }],
  parseInline: [inlineMath],
};

// ── 强调和删除线：定界符能不能开、能不能关 ──

const CJK = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Hang}\p{scx=Bopo}　-〿＀-￯]/u;
const PUNCTUATION = /[\p{S}\p{P}]/u;
const last = (s: string): string => [...s].pop() ?? "";
const first = (s: string): string => [...s][0] ?? "";

/** CommonMark 的 left-flanking / right-flanking，中日韩文字那一侧放宽。 */
function flanking(cx: InlineContext, from: number, to: number): { left: boolean; right: boolean; afterPunctuation: boolean; beforePunctuation: boolean } {
  const a = last(cx.slice(Math.max(cx.offset, from - 2), from)), b = first(cx.slice(to, to + 2));
  const aSpace = !a || /\s/.test(a), bSpace = !b || /\s/.test(b), aCjk = CJK.test(a), bCjk = CJK.test(b);
  const aPunct = PUNCTUATION.test(a), bPunct = PUNCTUATION.test(b);
  return {
    left: !bSpace && (!bPunct || bCjk || aSpace || aPunct || aCjk),
    right: !aSpace && (!aPunct || aCjk || bSpace || bPunct || bCjk),
    afterPunctuation: aPunct, beforePunctuation: bPunct,
  };
}

const emphasis: InlineParser = {
  name: "Emphasis",   // 同名 = 换掉库里的那一个
  parse(cx, next, pos) {
    if (next !== 42 && next !== 95) return -1;
    let to = pos + 1;
    while (cx.char(to) === next) to++;
    const f = flanking(cx, pos, to);
    if (next === 42) return cx.addDelimiter(InlineContext.emphasisAsterisk, pos, to, f.left, f.right);
    return cx.addDelimiter(InlineContext.emphasisUnderscore, pos, to, f.left && (!f.right || f.afterPunctuation), f.right && (!f.left || f.beforePunctuation));
  },
};

const StrikeDelimiter: DelimiterType = { resolve: "Strikethrough", mark: "StrikethroughMark" };
const strikethrough: MarkdownConfig = {
  defineNodes: Strikethrough.defineNodes,
  parseInline: [{
    name: "Strikethrough",
    after: "Emphasis",
    parse(cx, next, pos) {   // 只认两个波浪号：一个的「好的~」是语气
      if (next !== 126 || cx.char(pos + 1) !== 126 || cx.char(pos + 2) === 126) return -1;
      const f = flanking(cx, pos, pos + 2);
      return cx.addDelimiter(StrikeDelimiter, pos, pos + 2, f.left, f.right);
    },
  }],
};

// ── 链接 ──

/** 链接名字的比法（CommonMark：空白折成一个、不分大小写）。 */
export const labelKey = (label: string): string => label.trim().replace(/\s+/g, " ").toLowerCase().toUpperCase();

// 库里不外露的两样：inlineParsers / inlineNames（配好的行内解析器），parts（这一段里已经认出来的东西和还没配对的定界符）。版本钉在 vendor-pkgs/，升级时 test/markdown-compile.test.mjs 会红。
type Part = (Element & { side?: number }) | null;
const inner = commonmark as unknown as { inlineParsers: InlineParser["parse"][]; inlineNames: string[] };
const lezerLinkEnd = inner.inlineParsers[inner.inlineNames.indexOf("LinkEnd")]!;

const linkEnd: InlineParser = {
  name: "LinkEnd",
  parse(cx, next, pos) {
    if (next !== 93) return -1;
    const parts = (cx as unknown as { parts: Part[] }).parts;
    const before = parts.slice(), sides = before.map((p) => p?.side);
    const end = lezerLinkEnd(cx, next, pos);
    if (end < 0) return end;
    const { from } = parts[parts.length - 1]!;
    if (end > pos + 1 && cx.char(pos + 1) === 40) return end;   // [字](网址)
    const text = cx.slice(from + (cx.char(from) === 33 ? 2 : 1), pos);
    if (defined.has(labelKey(cx.slice(pos + 2, end - 1)) || labelKey(text))) return end;   // [字][名字] / [字][] / [字]
    // 没有这个定义：退回去，方括号当普通字（规范：开头那个定界符作废，外层的不受影响）
    parts.length = 0;
    before.forEach((p, i) => { if (p && sides[i] !== undefined) p.side = sides[i]; parts.push(p?.from === from && sides[i] !== undefined ? null : p); });
    return -1;
  },
};

// 网址：协议或 www. 起头，到空白 / < / 反引号 / 中日韩标点为止；末尾的标点和多出来的右括号不算（GFM 的规矩）
const URL_HERE = /(?:https?:\/\/|www\.)[\w-]+(?:\.[\w-]+)*(?::\d+)?(?:[/?#][^\s<`　-〿＀-／：-＠［-｀｛-･—‘’“”…]*)?/iy;
const count = (s: string, ch: string): number => s.split(ch).length - 1;
const autolink: MarkdownConfig = {
  parseInline: [{
    name: "Autolink",
    parse(cx, next, pos) {
      const at = pos - cx.offset;
      if ((next | 32) !== 104 && (next | 32) !== 119) return -1;   // h / w
      if (at && /\w/.test(cx.text[at - 1]!)) return -1;
      URL_HERE.lastIndex = at;
      let url = URL_HERE.exec(cx.text)?.[0] ?? "";
      if (cx.hasOpenLink) url = /^(?:[^[\]]|\[[^\]]*\])*/.exec(url)![0];
      while (/[?!.,:*_~'"]$/.test(url) || (url.endsWith(")") && count(url, ")") > count(url, "("))) url = url.slice(0, -1);
      if (/^(?:https?:\/*|www)?$/i.test(url)) return -1;
      return cx.addElement(cx.elt("URL", pos, pos + url.length));
    },
  }],
};

const dialect = commonmark.configure([
  { remove: ["SetextHeading"] },
  Table, TaskList, strikethrough, autolink, mathBlock,
  { parseInline: [emphasis, linkEnd] },
]);

/** 全文 → 语法树和文里的链接定义。定义可能写在用到它的地方后面，所以文里有像定义的写法时解析两遍。 */
export function parse(text: string): { tree: Tree; definitions: Definitions } {
  source = text; defined = new Set();
  const definitions = new Map<string, { url: string; title: string }>();
  try {
    unclosed = new Map();
    let tree = dialect.parse(text);
    if (/\]:/.test(text)) {
      tree.iterate({ enter(n) {
        if (n.name !== "LinkReference") return;
        const label = n.node.getChild("LinkLabel"), url = n.node.getChild("URL"), title = n.node.getChild("LinkTitle");
        const key = label && url ? labelKey(text.slice(label.from + 1, label.to - 1)) : "";
        if (key && !key.startsWith("^") && !definitions.has(key)) definitions.set(key, { url: text.slice(url!.from, url!.to), title: title ? text.slice(title.from, title.to) : "" });   // 同名的以第一个为准（规范）
      } });
      if (definitions.size) { defined = new Set(definitions.keys()); tree = dialect.parse(text); }
    }
    return { tree, definitions };
  } finally { source = ""; }
}
