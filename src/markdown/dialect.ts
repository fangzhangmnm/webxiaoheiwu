// Markdown 的方言，行内那一半：@lezer/markdown（CommonMark）认强调、代码、链接、转义，加上下面几处改动。纯函数，不碰 DOM。created 2026-12-24 by Claude Code（会话 wxhw-md4）
//   工单 ai-docs/workorders/markdown-epoch.md 第 4 刀。只给 compile.ts、blocks.ts 用；别处要的是 compile() 的结果，不是语法树。
//   块一级（一行归谁、列表、引用、标题、代码块、表格）不归 Lezer，在 blocks.ts（markdown-paper 工单第 2 刀）。
//
// 和 CommonMark / GFM 不一样的地方（文件仍是标准 Markdown，这些只是读法）：
//   1. 公式 $…$、$$…$$、\(…\)、\[…\]（工单「方言」）。行内的不跨行；独占几行的在 blocks.ts。
//      代价：\( \) \[ \] 成对出现就是公式，不再当「转义的括号」读（Pandoc 的 tex_math_single_backslash 同一条代价）。
//   2. 强调的定界符挨着中日韩文字时放宽：「**重点：**后面」在 CommonMark 里关不上、星号原样露出来，这里认。
//      规则照 markdown-cjk-friendly 那份提案：全角标点不当标点；半角标点另一侧是中日韩文字也算数。~~删除线~~ 同一条。
//   3. [方括号] 只有真的指向某处才是链接：后面跟 (网址)，或者文里有 [方括号]: 网址 这样的定义。Lezer 自己不核对定义，凡是方括号都当链接。
//      [^1] 这种脚注记号一律当普通字。
import { parser as commonmark, InlineContext, Strikethrough } from "@lezer/markdown";
import type { DelimiterType, Element, InlineParser, MarkdownConfig } from "@lezer/markdown";

/** 链接定义的名字（labelKey）→ 它指向哪；url / title 是原文，没去掉尖括号、引号和转义。 */
export type Definitions = ReadonlyMap<string, { url: string; title: string }>;

// 解析是同步的，解析器本身没有地方放「文里有哪些链接定义」，放在这里；只有 parseInline() 写。
let defined: Definitions = new Map();

// ── 转义和字符引用 ──

/** 字符引用：U+00A0–U+00FF 那一段的全部名字，加上写作里会碰到的。不在表里的照原文露出来（规范有两千多个）。 */
const ENTITIES: ReadonlyMap<string, string> = new Map([
  ...("nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest "
    + "Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig "
    + "agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml")
    .split(" ").map((name, i): [string, string] => [name, String.fromCharCode(0xa0 + i)]),
  ["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", "\""], ["apos", "'"], ["ensp", "\u2002"], ["emsp", "\u2003"], ["thinsp", "\u2009"],
  ["ndash", "\u2013"], ["mdash", "\u2014"], ["lsquo", "\u2018"], ["rsquo", "\u2019"], ["ldquo", "\u201c"], ["rdquo", "\u201d"], ["bull", "\u2022"], ["hellip", "\u2026"],
  ["euro", "\u20ac"], ["trade", "\u2122"], ["larr", "\u2190"], ["uarr", "\u2191"], ["rarr", "\u2192"], ["darr", "\u2193"], ["harr", "\u2194"],
]);
/** "&…;" → 那个字；不认识 = null。 */
export function entity(raw: string): string | null {
  const num = /^&#(?:x([\da-f]{1,6})|(\d{1,7}));$/i.exec(raw);
  if (!num) return ENTITIES.get(raw.slice(1, -1)) ?? null;
  const code = num[1] ? parseInt(num[1], 16) : parseInt(num[2]!, 10);
  return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "�";
}
/** 网址、图注里的 \* 和 &amp;。 */
export const unescape = (raw: string): string => raw.replace(/\\([!-/:-@[-`{-~])|&(?:#\w+|\w+);/g, (all, ch: string | undefined) => ch ?? entity(all) ?? all);

const DOLLAR = 36, BACKSLASH = 92, NEWLINE = 10, BACKTICK = 96;

// ── 公式 ──

/** text 里从 from 起第一个没被反斜杠转义的 close（"$$" / "\\]" / "\\)"）；没有 = -1。不过行尾。 */
export function closerIn(text: string, from: number, close: string): number {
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

const dialect = commonmark.configure([
  { defineNodes: ["MathInline", "MathMark"], parseInline: [inlineMath] },
  strikethrough,
  { parseInline: [emphasis, linkEnd] },
]);

/** 行内的一个标记。位置是全文的。 */
export interface Inline { name: string; from: number; to: number; children: Inline[] }
const nodeOf = (e: Element): Inline => ({ name: dialect.nodeSet.types[e.type]!.name, from: e.from, to: e.to, children: (e as unknown as { children: Element[] }).children.map(nodeOf) });
/** 一段字里的行内标记。text 从全文第 offset 个字起。 */
export function parseInline(text: string, offset: number, definitions: Definitions): Inline[] {
  defined = definitions;
  try { return dialect.parseInline(text, offset).map(nodeOf); } finally { defined = new Map(); }
}
