// Markdown 的编译：原文 → 每个字的去向 + 每一行的角色。纯函数，不碰 DOM，不改原文。created 2026-12-24 by Claude Code（会话 wxhw-md4）
//   设计 = ai-docs/workorders/markdown-epoch.md「设计」和第 4 刀。语法和方言在 dialect.ts。
//
//   Markdown 的标记本身也是字，写在同一条字流里。所以编译不产出文档模型，只回答两件事：
//     · 每个字往哪去（Span）：照样显示、带属性 / 藏起来 / 和旁边的字一起换成一个盒子。没有出现在 spans 里的字 = 照原样显示。
//     · 每一行是什么（Line）：套在哪些引用、列表项里，自己是标题、代码、表格的一行……
//   每一种屏（CodeMirror、像素、长图 / PDF、逐段）是这份结果的一个后端。画不了的那一种就露原文：那一段照原文显示永远合法。
//
//   调用方可以指望的（test/markdown-compile.test.mjs 拿随机文本核）：
//     · lines 首尾相接铺满原文，一行一个，行尾的 \n 不属于任何一行。
//     · spans 按位置排、互不重叠、不为空。text 和 hide 不跨行；box 只有表格和独占几行的公式跨行。
//     · 藏起来的只有定界符、行首的前缀、链接的网址、代码围栏那一行。人写的字不藏：HTML 标签、注释、链接定义、关不上的标记都照原文。
//     · 没有标记的稿子 spans 为空、每一行都是 text 或 blank。
//     · 一个回车就是换行：每一行自己就是显示上的一行，没有「软换行并成一行」。
import type { SyntaxNodeRef } from "@lezer/common";
import { labelKey, parse, type Definitions } from "./dialect.ts";

export interface Range { from: number; to: number }

/** 字的属性。code = 行内代码（代码块不在这里，看行的角色）。 */
export type Attr = "strong" | "em" | "strike" | "code" | "link";

/** 藏起来的是什么。quote / list / indent = 行首的前缀；fence = 代码块的围栏那一行；break = 行尾表示换行的反斜杠。 */
export type Mark = "strong" | "em" | "strike" | "code" | "link" | "escape" | "break" | "heading" | "fence" | "quote" | "list" | "indent";

export type Align = "left" | "center" | "right" | null;
/** 表格的一格：原文里的位置（两头的空白不算）和里面每个字的去向（位置照样是全文的）。 */
export interface Cell extends Range { spans: Span[] }

export type Box =
  /** 公式。tex = 去掉定界符和行首前缀的 LaTeX；display = 用独立公式的大样式；block = 独占整行（可以跨几行）。
   *  body = 定界符里面的字在原文里是哪几段，一行一段。tex 是拿来画的：去了两头的空白，格子里的 \| 已经变成 |。写回去走 math-source.ts。 */
  | { type: "math"; tex: string; display: boolean; block: boolean; body: Range[] }
  /** 图。src 照原文（去掉了尖括号和转义），指向书里的图片页还是网址由后端认；block = 这一行只有这张图。 */
  | { type: "image"; src: string; alt: string; title: string; block: boolean }
  /** 表格。align 的长度 = 列数；某一行的格数可以比列数多或少（多出来的也给，不丢字）。 */
  | { type: "table"; align: Align[]; head: Cell[]; rows: Cell[][] }
  /** 分隔线。mark 分开记：12-08 定的写法里 --- 分共同看的和话，*** 分拍。 */
  | { type: "rule"; mark: "-" | "*" | "_" }
  /** 任务列表的方框 [ ] / [x]。 */
  | { type: "check"; done: boolean }
  /** <br>。 */
  | { type: "break" }
  /** &amp; 这类字符引用，换成 text 这个字。 */
  | { type: "char"; text: string };

/** 一段字的去向。href = 链接指到哪（去掉了尖括号和转义，没有查过协议：后端自己决定哪些能点）。 */
export type Span =
  | (Range & { kind: "text"; attrs: Attr[]; href?: string })
  /** of = 这个标记属于哪一段：光标走进 of 里，这个标记就该露出来。 */
  | (Range & { kind: "hide"; mark: Mark; of: Range })
  | (Range & { kind: "box"; box: Box; attrs?: Attr[]; href?: string });

/** 一行外面套着的一层。 */
export type Container =
  | { type: "quote" }
  /** 列表项。first = 这一行是这一项的头一行（圆点 / 编号画在这里）。marker = 原文写的记号（"-" "3."）；
   *  number = 编号列表照规范数出来的第几（只看头一项写的数，后面依次加一），和 marker 可能不一样：都写 1. 的列表数出来是 1 2 3。用哪个由后端定。 */
  | { type: "item"; first: boolean; marker: string; number: number | null };

export type Role =
  | { type: "text" }
  | { type: "blank" }
  | { type: "heading"; level: number }
  | { type: "rule" }
  /** 代码块。part：open / close = 围栏那两行，body = 里面的字；四格缩进的代码块全是 body。没关上的围栏一直到底，没有 close。 */
  | { type: "code"; part: "open" | "body" | "close"; lang: string }
  | { type: "math" }
  | { type: "table" }
  /** HTML 块、注释：照原文。 */
  | { type: "html" }
  /** 链接定义 [名字]: 网址。照原文（别的渲染器会让它整行消失）。 */
  | { type: "definition" };

export interface Line extends Range {
  /** 套着的引用和列表项，从外到里；列表的层级 = 里面有几个 item。两项之间的空行不属于哪一项。 */
  in: Container[];
  role: Role;
}
export interface Compiled { lines: Line[]; spans: Span[] }

// ── 画布：每个字一格，最后按行收成 spans ──
//   先画属性，再画藏，再画盒子；收的时候盒子盖过藏、藏盖过属性，所以三者天然不重叠。

const ATTRS: readonly Attr[] = ["strong", "em", "strike", "code", "link"];
type HideInfo = { mark: Mark; of: Range };
type BoxInfo = Range & { box: Box };

class Canvas {
  readonly source: string;
  private readonly attr: Uint8Array;
  private readonly href: Int32Array;
  private readonly hide: Int32Array;
  private readonly box: Int32Array;
  private readonly hrefs: string[] = [""];
  private readonly hides: (HideInfo | null)[] = [null];
  private readonly boxes: (BoxInfo | null)[] = [null];
  constructor(source: string) {
    this.source = source;
    this.attr = new Uint8Array(source.length);
    this.href = new Int32Array(source.length); this.hide = new Int32Array(source.length); this.box = new Int32Array(source.length);
  }
  setAttr(from: number, to: number, attr: Attr): void {
    const bit = 1 << ATTRS.indexOf(attr);
    for (let i = from; i < to; i++) this.attr[i]! |= bit;
  }
  setLink(from: number, to: number, href: string): void {
    this.setAttr(from, to, "link");
    this.href.fill(this.hrefs.push(href) - 1, from, to);
  }
  setHide(from: number, to: number, mark: Mark, of: Range): void {
    if (from < to) this.hide.fill(this.hides.push({ mark, of: { from: of.from, to: of.to } }) - 1, from, to);
  }
  setBox(from: number, to: number, box: Box): void {
    if (from < to) this.box.fill(this.boxes.push({ from, to, box }) - 1, from, to);
  }
  /** 这一段里没有东西可看：只有空白和藏起来的字。 */
  bare(from: number, to: number): boolean {
    for (let i = from; i < to; i++) if (this.box[i] || (!this.hide[i] && !/\s/.test(this.source[i]!))) return false;
    return true;
  }
  private style(i: number): { attrs: Attr[]; href?: string } {
    const attrs = ATTRS.filter((_, n) => this.attr[i]! & (1 << n));
    return this.href[i] ? { attrs, href: this.hrefs[this.href[i]!]! } : { attrs };
  }
  /** from 到 to 之间的去向。 */
  spans(from: number, to: number): Span[] {
    const out: Span[] = [];
    for (let i = from, j = i; i < to; i = j) {
      const b = this.box[i]!, h = this.hide[i]!, a = this.attr[i]!, l = this.href[i]!;
      if (b) {
        const { box, to: end } = this.boxes[b]!, style = this.style(i);
        out.push({ from: i, to: end, kind: "box", box, ...(style.attrs.length ? style : {}) });
        j = end;
        continue;
      }
      j = i + 1;
      if (this.source[i] === "\n") continue;
      while (j < to && this.source[j] !== "\n" && !this.box[j] && this.hide[j] === h && (h || (this.attr[j] === a && this.href[j] === l))) j++;
      if (h) out.push({ from: i, to: j, kind: "hide", ...this.hides[h]! });
      else if (a) out.push({ from: i, to: j, kind: "text", ...this.style(i) });
    }
    return out;
  }
}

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
function entity(raw: string): string | null {
  const num = /^&#(?:x([\da-f]{1,6})|(\d{1,7}));$/i.exec(raw);
  if (!num) return ENTITIES.get(raw.slice(1, -1)) ?? null;
  const code = num[1] ? parseInt(num[1], 16) : parseInt(num[2]!, 10);
  return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "�";
}
/** 网址、图注里的 \* 和 &amp;。 */
const unescape = (raw: string): string => raw.replace(/\\([!-/:-@[-`{-~])|&(?:#\w+|\w+);/g, (all, ch: string | undefined) => ch ?? entity(all) ?? all);
const destination = (raw: string): string => unescape(raw.startsWith("<") ? raw.slice(1, -1) : raw);
const titleText = (raw: string): string => unescape(raw.slice(1, -1));

// ── 语法树上的小工具 ──

const inside = (n: SyntaxNodeRef, name: string): boolean => {
  for (let p = n.node.parent; p; p = p.parent) if (p.name === name) return true;
  return false;
};

/** 链接 / 图：方括号里那段字的位置，和它指向哪（网址直接写在后面，或者去查定义）。 */
function target(n: SyntaxNodeRef, source: string, definitions: Definitions): { textFrom: number; textTo: number; href: string; title: string } {
  const [open, close] = n.node.getChildren("LinkMark"), textFrom = open!.to, textTo = close!.from;
  const after = (name: string): string => {   // 字里面也可能有自动认出来的网址，要的是方括号后面那个
    const child = n.node.getChildren(name).find((c) => c.from > textTo);
    return child ? source.slice(child.from, child.to) : "";
  };
  if (source[close!.to] === "(" && n.to > close!.to) return { textFrom, textTo, href: destination(after("URL")), title: titleText(after("LinkTitle")) };
  const found = definitions.get(labelKey(after("LinkLabel").slice(1, -1))) ?? definitions.get(labelKey(source.slice(textFrom, textTo)));
  return { textFrom, textTo, href: destination(found?.url ?? ""), title: titleText(found?.title ?? "") };
}

// ── 编译 ──

const INLINE: Readonly<Record<string, Attr>> = { StrongEmphasis: "strong", Emphasis: "em", Strikethrough: "strike", InlineCode: "code" };
const TEXT: Role = { type: "text" }, BLANK: Role = { type: "blank" };

/** 列表项：每一行的 Container 是单独的对象，这里是它们共用的那一份。width = 这一项的字比外面那一层往里几列。 */
interface Item { type: "item"; start: number; marker: string; number: number | null; width: number }
type Nest = Item | { type: "quote" };

export function compile(source: string): Compiled {
  const { tree, definitions } = parse(source);
  const canvas = new Canvas(source), at = (n: Range): string => source.slice(n.from, n.to);

  const starts = [0];
  for (let i = source.indexOf("\n"); i >= 0; i = source.indexOf("\n", i + 1)) starts.push(i + 1);
  const ends = starts.map((_, i) => (i + 1 < starts.length ? starts[i + 1]! - 1 : source.length));
  const lineOf = (pos: number): number => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid]! <= pos) lo = mid; else hi = mid - 1; }
    return lo;
  };
  const nests: Nest[][] = starts.map(() => []);
  const roles: (Role | null)[] = starts.map(() => null);
  const setRole = (n: Range, role: Role): void => { for (let l = lineOf(n.from), e = lineOf(n.to); l <= e; l++) roles[l] = role; };
  const indented = new Set<number>();   // 四格缩进的代码块占着的行
  const numbers = new Map<number, number>();   // 编号列表：记号的位置 → 第几
  const tables: { node: Range; align: Align[]; rows: Range[][] }[] = [];
  const images: BoxInfo[] = [];

  const enter = (n: SyntaxNodeRef): boolean | void => {
    const { name, from, to } = n;
    const attr = INLINE[name];
    if (attr) {
      canvas.setAttr(from, to, attr);
      const [open, close] = [n.node.firstChild!, n.node.lastChild!];
      let a = open.to, b = close.from;
      // `` `a` ``：两头各有一个空格的，各去掉一个（规范；为的是写得出反引号）
      if (attr === "code" && /^[ \n][^]*[ \n]$/.test(source.slice(a, b)) && source.slice(a, b).trim()) { if (source[a] === " ") a++; if (source[b - 1] === " ") b--; }
      canvas.setHide(from, a, attr, n);
      canvas.setHide(b, to, attr, n);
      return;
    }
    switch (name) {
      case "Blockquote":
        for (let l = lineOf(from), e = lineOf(to); l <= e; l++) nests[l]!.push({ type: "quote" });
        return;
      case "OrderedList": {
        const marks = n.node.getChildren("ListItem").map((i) => i.getChild("ListMark")!), first = parseInt(at(marks[0]!), 10);
        marks.forEach((m, i) => numbers.set(m.from, first + i));
        return;
      }
      case "ListItem": {
        const mark = n.node.getChild("ListMark")!;
        const item: Item = { type: "item", start: lineOf(mark.from), marker: at(mark), number: numbers.get(mark.from) ?? null, width: 0 };
        for (let l = item.start, e = lineOf(to); l <= e; l++) nests[l]!.push(item);
        return;
      }
      case "HorizontalRule":
        setRole(n, { type: "rule" });
        canvas.setBox(from, from + at(n).trimEnd().length, { type: "rule", mark: source[from] as "-" });
        return false;
      case "FencedCode": {
        const info = n.node.getChild("CodeInfo"), lang = info ? unescape(at(info)).split(/\s/)[0]! : "";
        const marks = n.node.getChildren("CodeMark"), first = lineOf(from), closed = marks.length > 1 ? lineOf(marks[1]!.from) : -1;
        setRole(n, { type: "code", part: "body", lang });
        roles[first] = { type: "code", part: "open", lang };
        canvas.setHide(from, ends[first]!, "fence", n);
        if (closed >= 0) { roles[closed] = { type: "code", part: "close", lang }; canvas.setHide(marks[1]!.from, ends[closed]!, "fence", n); }
        return false;
      }
      case "CodeBlock": {
        setRole(n, { type: "code", part: "body", lang: "" });
        for (let l = lineOf(from), e = lineOf(to); l <= e; l++) indented.add(l);
        return false;
      }
      case "MathBlock": {
        setRole(n, { type: "math" });
        const body = n.node.getChildren("MathText").map((t): Range => ({ from: t.from, to: t.to }));
        canvas.setBox(from, to, { type: "math", tex: body.map(at).join("\n").trim(), display: true, block: true, body });
        return false;
      }
      case "HTMLBlock": case "CommentBlock": case "ProcessingInstructionBlock":
        setRole(n, { type: "html" });
        if (name === "HTMLBlock") for (const m of at(n).matchAll(/<br *\/?>/gi)) canvas.setBox(from + m.index, from + m.index + m[0].length, { type: "break" });
        return false;
      case "LinkReference":
        if (source[from + 1] !== "^") setRole(n, { type: "definition" });   // [^1]: 是脚注的写法，当普通字
        return false;
      case "Table": {
        setRole(n, { type: "table" });
        const [head, line, ...rows] = [n.node.getChild("TableHeader")!, n.node.getChild("TableDelimiter")!, ...n.node.getChildren("TableRow")];
        const align = at(line).replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map((c): Align => {
          const s = c.trim(), l = s.startsWith(":"), r = s.endsWith(":");
          return l && r ? "center" : r ? "right" : l ? "left" : null;
        });
        const cells = (row: typeof head): Range[] => {
          const cuts = row.getChildren("TableDelimiter").map((d) => d.from), out: Range[] = [];
          for (let i = 0, a = row.from; i <= cuts.length; i++) {
            const b = cuts[i] ?? row.to, s = source.slice(a, b), lead = s.length - s.trimStart().length;
            // 行首、行尾那根竖线外面没有格子
            if (s.trim() || (i > 0 && i < cuts.length)) out.push(s.trim() ? { from: a + lead, to: a + s.trimEnd().length } : { from: a, to: a });
            a = b + 1;
          }
          return out;
        };
        tables.push({ node: { from, to }, align, rows: [head, ...rows].map(cells) });
        return;
      }
      case "TableCell":   // \| 在格子里就是竖线，行内代码里也是（GFM）
        for (const m of at(n).matchAll(/\\\|/g)) canvas.setHide(from + m.index, from + m.index + 1, "escape", { from: from + m.index, to: from + m.index + 2 });
        return;
      case "TaskMarker":
        canvas.setBox(from, to, { type: "check", done: /x/i.test(at(n)) });
        return;
      case "Escape":
        canvas.setHide(from, from + 1, "escape", n);
        return;
      case "HardBreak":
        if (source[from] === "\\") canvas.setHide(from, from + 1, "break", n);
        return;
      case "Entity": {
        const text = entity(at(n));
        if (text != null) canvas.setBox(from, to, { type: "char", text });
        return;
      }
      case "HTMLTag":
        if (/^<br *\/?>$/i.test(at(n))) canvas.setBox(from, to, { type: "break" });
        return;
      case "MathInline": {
        const size = n.node.firstChild!.to - from, body = { from: from + size, to: to - size }, tex = at(body).trim();
        canvas.setBox(from, to, { type: "math", tex: inside(n, "TableCell") ? tex.replaceAll("\\|", "|") : tex, display: size === 2 && source[from + 1] !== "(", block: false, body: [body] });
        return false;
      }
      case "Image": {
        if (at(n).includes("\n")) return false;   // 图注断成了两行：盒子不跨行，照原文
        const { textFrom, textTo, href, title } = target(n, source, definitions);
        const box: Box = { type: "image", src: href, alt: unescape(source.slice(textFrom, textTo)), title, block: false };
        canvas.setBox(from, to, box);
        images.push({ from, to, box });
        return false;
      }
      case "Link": {
        const { textFrom, textTo, href } = target(n, source, definitions);
        if (!source.slice(textFrom, textTo).trim()) return false;   // 没有字的链接：藏了就什么都不剩，照原文
        canvas.setHide(from, textFrom, "link", n);
        canvas.setLink(textFrom, textTo, href);
        canvas.setHide(textTo, to, "link", n);
        return;
      }
      case "Autolink":
        canvas.setHide(from, from + 1, "link", n);
        canvas.setLink(from + 1, to - 1, (/^[^:]*@/.test(at(n)) ? "mailto:" : "") + source.slice(from + 1, to - 1));
        canvas.setHide(to - 1, to, "link", n);
        return false;
      case "URL":   // 正文里直接写的网址（链接自己的网址在 Link 那里藏掉了，走到这里也被藏盖住）
        if (n.node.parent!.name !== "Link") canvas.setLink(from, to, (/^www\./i.test(at(n)) ? "http://" : "") + at(n));
        return;
    }
    const heading = /^ATXHeading(\d)$/.exec(name);
    if (heading) {
      setRole(n, { type: "heading", level: Number(heading[1]) });
      const [open, close] = n.node.getChildren("HeaderMark");
      let a = open!.to;
      while (a < to && /[ \t]/.test(source[a]!)) a++;
      canvas.setHide(from, a, "heading", n);
      if (close) {
        let b = close.from;
        while (b > a && /[ \t]/.test(source[b - 1]!)) b--;
        canvas.setHide(b, to, "heading", n);
      }
    }
  };
  tree.iterate({ enter });

  // 行首的前缀：照套着的容器一层一层往里走，藏掉 > 、圆点、编号和缩进。
  //   col = 走到第几列；edge = 这一层的字该从第几列起（制表符一下跨几列，col 会超过 edge；多出来的几列画不出来，不补）
  let fence = 0;   // 眼下这个代码块的围栏自己缩进了几格，里面的字跟着去掉几格
  const lines: Line[] = starts.map((from, l) => {
    const to = ends[l]!, line: Range = { from, to };
    let pos = from, col = 0, edge = 0, lazy = false;   // lazy = 规范的「懒续行」：段落的下一行没写前缀也还在里面；从那一层起行首没有前缀可藏
    const step = (): void => { col += source[pos] === "\t" ? 4 - (col % 4) : 1; pos++; };
    const blankAt = (p: number): boolean => p < to && (source[p] === " " || source[p] === "\t");
    const skip = (until: number): void => { while (blankAt(pos) && col < until) step(); };
    for (const nest of nests[l]!) {
      const start = pos;
      if (nest.type === "quote") {
        let p = pos;
        while (blankAt(p)) p++;
        if (p >= to || source[p] !== ">") { lazy = true; break; }
        while (pos <= p) step();
        edge = col;
        if (blankAt(pos)) { step(); edge++; }
        canvas.setHide(start, pos, "quote", line);
      } else if (nest.start === l) {
        skip(Infinity);
        for (let i = 0; i < nest.marker.length; i++) step();
        const after = col, afterPos = pos;
        skip(Infinity);
        if (pos >= to || col >= after + 5) { pos = afterPos; col = after; if (blankAt(pos)) step(); nest.width = after + 1 - edge; }   // 后面空着，或者空了五格以上（项里第一段是缩进的代码）：只算一格
        else nest.width = col - edge;
        edge += nest.width;
        canvas.setHide(start, pos, "list", line);
      } else {
        edge += nest.width;
        skip(edge);
        if (pos < to && col < edge) { pos = start; lazy = true; break; }
        canvas.setHide(start, pos, "indent", line);
      }
    }
    const role = roles[l] ?? (source.slice(pos, to).trim() ? TEXT : BLANK), start = pos;
    if (role.type === "code" && role.part === "body") skip(edge + (indented.has(l) ? 4 : fence));
    else if (!lazy && role.type !== "text" && role.type !== "blank" && role.type !== "html" && role.type !== "definition") skip(Infinity);   // 标题、围栏、分隔线前面至多三格的缩进
    if (role.type === "code" && role.part === "open") fence = col - edge;
    canvas.setHide(start, pos, "indent", line);
    return { from, to, in: nests[l]!.map((n): Container => (n.type === "quote" ? { type: "quote" } : { type: "item", first: n.start === l, marker: n.marker, number: n.number })), role };
  });

  for (const { from, to, box } of images) {
    const line = lines[lineOf(from)]!;
    if (box.type === "image") box.block = canvas.bare(line.from, from) && canvas.bare(to, line.to);
  }
  for (const { node, align, rows } of tables) {
    const [head, ...body] = rows.map((r) => r.map((c): Cell => ({ ...c, spans: canvas.spans(c.from, c.to) })));
    canvas.setBox(node.from, node.to, { type: "table", align, head: head!, rows: body });
  }
  return { lines, spans: canvas.spans(0, source.length) };
}
