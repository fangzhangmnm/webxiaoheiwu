// Markdown 的编译：原文 → 每个字的去向 + 每一行的角色。纯函数，不碰 DOM，不改原文。created 2026-12-24 by Claude Code（会话 wxhw-md4）
//   设计 = ai-docs/workorders/markdown-epoch.md「设计」和第 4 刀。块一级怎么读（一行归谁看缩进列）= markdown-paper.md 第 2 刀，在 blocks.ts；行内的语法和方言在 dialect.ts。
//
//   Markdown 的标记本身也是字，写在同一条字流里。所以编译不产出文档模型，只回答两件事：
//     · 每个字往哪去（Span）：照样显示、带属性 / 藏起来 / 和旁边的字一起换成一个盒子。没有出现在 spans 里的字 = 照原样显示。
//     · 每一行是什么（Line）：在第几列、行首有哪些记号、属于哪一行，自己是标题、代码、表格的一行……
//   每一种屏（CodeMirror、像素、长图 / PDF、逐段）是这份结果的一个后端。画不了的那一种就露原文：那一段照原文显示永远合法。
//
//   调用方可以指望的（test/markdown-compile.test.mjs 拿随机文本核）：
//     · lines 首尾相接铺满原文，一行一个，行尾的 \n 不属于任何一行。
//     · spans 按位置排、互不重叠、不为空。text 和 hide 不跨行；box 只有表格和独占几行的公式跨行。
//     · 行首的 > 、- 、编号和缩进不藏，也不在 spans 里：它们在 Line 的 heads 和 start 里，怎么画由后端定。
//     · 藏起来的只有定界符、链接的网址、代码围栏那一行、标题底下的 ===。人写的字不藏：HTML 标签、注释、链接定义、关不上的标记都照原文。
//     · 没有标记的稿子 spans 为空、每一行都是 text 或 blank、没有 heads。
//     · 一个回车就是换行：每一行自己就是显示上的一行，没有「软换行并成一行」。
import { readBlocks } from "./blocks.ts";
import { entity, labelKey, parseInline, unescape, type Definitions, type Inline } from "./dialect.ts";

export interface Range { from: number; to: number }

/** 字的属性。code = 行内代码（代码块不在这里，看行的角色）。 */
export type Attr = "strong" | "em" | "strike" | "code" | "link";

/** 藏起来的是什么。heading = 开头结尾的 #、底下的 ===；fence = 代码块的围栏那一行；break = 行尾表示换行的反斜杠。 */
export type Mark = "strong" | "em" | "strike" | "code" | "link" | "escape" | "break" | "heading" | "fence";

export type Align = "left" | "center" | "right" | null;
/** 表格的一格：原文里的位置（两头的空白不算）和里面每个字的去向（位置照样是全文的）。 */
export interface Cell extends Range { spans: Span[] }

export type Box =
  /** 公式。tex = 去掉定界符、行首的记号和缩进的 LaTeX；display = 用独立公式的大样式；block = 独占整行（可以跨几行）。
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

/** 行首的一个记号，从左到右。from / to = 记号本身（> 、- 、3.），不连后面的空白。
 *  column = 它在这一层里的第几列（每剥掉一个 > 从头数）；text = 原文写的记号。 */
export interface Head extends Range { type: "quote" | "item"; column: number; text: string }

export type Role =
  | { type: "text" }
  | { type: "blank" }
  | { type: "heading"; level: number }
  /** 下划线式标题底下的 === / ---。 */
  | { type: "underline"; level: number }
  | { type: "rule" }
  /** 代码块。part：open / close = 围栏那两行，body = 里面的字。没关上的围栏到这一层结束为止，没有 close。 */
  | { type: "code"; part: "open" | "body" | "close"; lang: string }
  | { type: "math" }
  | { type: "table" }
  /** HTML 块、注释：照原文。 */
  | { type: "html" }
  /** 链接定义 [名字]: 网址。照原文（别的渲染器会让它整行消失）。 */
  | { type: "definition" };

export interface Line extends Range {
  /** 剥掉行首的引用之后，前导空白占几列（制表符到下一个 4 的倍数）。 */
  column: number;
  /** 几层引用。 */
  quotes: number;
  /** 行首的记号。一行可以有好几个：`> - 甲`、`- 1. 甲`。 */
  heads: Head[];
  /** 这一行的字从原文第几个字起：记号和空白后面。代码、公式块里面的行 = 去掉这一层的缩进之后。空行 = to。 */
  start: number;
  /** 属于哪一行：上面最近的、列比它小的那一行的 from。null = 顶格，或者是空行。
   *  代码块、公式块、HTML 块、表格是一整块：里面的行跟着开头那一行走，后面的行也只会属于开头那一行。 */
  owner: number | null;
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
  clear(from: number, to: number): void { this.attr.fill(0, from, to); this.href.fill(0, from, to); this.hide.fill(0, from, to); }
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

const destination = (raw: string): string => unescape(raw.startsWith("<") ? raw.slice(1, -1) : raw);
const titleText = (raw: string): string => unescape(raw.slice(1, -1));

/** 链接 / 图：方括号里那段字的位置，和它指向哪（网址直接写在后面，或者去查定义）。 */
function target(n: Inline, source: string, definitions: Definitions): { textFrom: number; textTo: number; href: string; title: string } {
  const [open, close] = n.children.filter((c) => c.name === "LinkMark"), textFrom = open!.to, textTo = close!.from;
  const after = (name: string): string => { const child = n.children.find((c) => c.name === name && c.from > textTo); return child ? source.slice(child.from, child.to) : ""; };
  if (source[close!.to] === "(" && n.to > close!.to) return { textFrom, textTo, href: destination(after("URL")), title: titleText(after("LinkTitle")) };
  const found = definitions.get(labelKey(after("LinkLabel").slice(1, -1))) ?? definitions.get(labelKey(source.slice(textFrom, textTo)));
  return { textFrom, textTo, href: destination(found?.url ?? ""), title: titleText(found?.title ?? "") };
}

// ── 编译 ──

const ATTR_OF: Readonly<Record<string, Attr>> = { StrongEmphasis: "strong", Emphasis: "em", Strikethrough: "strike", InlineCode: "code" };
/** 没有这些字就没有行内的标记，不用解析。 */
const MARKS = /[\\`*_~[\]<&$!]/;

export function compile(source: string): Compiled {
  const { lines, blocks, definitions } = readBlocks(source);
  const canvas = new Canvas(source), at = (n: Range): string => source.slice(n.from, n.to);
  const images: (BoxInfo & { line: Line })[] = [];

  /** 一段行内的字：[from, to)，跨几行的话行首的记号和空白换成一样长的空格，位置才不变。line = 从哪一行开始。cell = 表格的格子。 */
  function inline(from: number, to: number, line: number, cell = false): void {
    let text = source.slice(from, to);
    if (!MARKS.test(text)) return;
    if (!cell) {
      const parts = [source.slice(from, Math.min(to, lines[line]!.to))];
      for (let l = line + 1; l < lines.length && lines[l]!.from < to; l++) parts.push(" ".repeat(lines[l]!.start - lines[l]!.from) + source.slice(lines[l]!.start, Math.min(to, lines[l]!.to)));
      text = parts.join("\n");
    }
    let near = line;   // 标记按位置来，从上一个的那一行接着找
    const lineAt = (pos: number): Line => { while (lines[near]!.to < pos) near++; return lines[near]!; };
    const walk = (n: Inline): void => { if (enter(n) !== false) n.children.forEach(walk); };
    const enter = (n: Inline): boolean | void => {
      const { name, from, to } = n, attr = ATTR_OF[name];
      if (attr) {
        canvas.setAttr(from, to, attr);
        let a = n.children[0]!.to, b = n.children.at(-1)!.from;
        // `` `a` ``：两头各有一个空格的，各去掉一个（规范；为的是写得出反引号）
        if (attr === "code" && /^[ \n][^]*[ \n]$/.test(source.slice(a, b)) && source.slice(a, b).trim()) { if (source[a] === " ") a++; if (source[b - 1] === " ") b--; }
        canvas.setHide(from, a, attr, n);
        canvas.setHide(b, to, attr, n);
        return;
      }
      switch (name) {
        case "Escape":
          canvas.setHide(from, from + 1, "escape", n);
          return;
        case "HardBreak":
          if (source[from] === "\\") canvas.setHide(from, from + 1, "break", n);
          return;
        case "Entity": {
          const char = entity(at(n));
          if (char != null) canvas.setBox(from, to, { type: "char", text: char });
          return;
        }
        case "HTMLTag":
          if (/^<br *\/?>$/i.test(at(n))) canvas.setBox(from, to, { type: "break" });
          return;
        case "MathInline": {
          const size = n.children[0]!.to - from, body = { from: from + size, to: to - size }, tex = at(body).trim();
          canvas.setBox(from, to, { type: "math", tex: cell ? tex.replaceAll("\\|", "|") : tex, display: size === 2 && source[from + 1] !== "(", block: false, body: [body] });
          return false;
        }
        case "Image": {
          if (at(n).includes("\n")) return false;   // 图注断成了两行：盒子不跨行，照原文
          const { textFrom, textTo, href, title } = target(n, source, definitions);
          const box: Box = { type: "image", src: href, alt: unescape(source.slice(textFrom, textTo)), title, block: false };
          canvas.setBox(from, to, box);
          images.push({ from, to, box, line: lineAt(from) });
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
      }
    };
    parseInline(text, from, definitions).forEach(walk);
    if (!cell) for (let l = line + 1; l < lines.length && lines[l]!.from < to; l++) canvas.clear(lines[l]!.from, lines[l]!.start);   // 跨行的粗体、链接不盖住下一行行首的记号和空白
  }
  /** 从第 line 行的字起。列表项开头的 [ ] 是任务的方框，不进行内。 */
  function prose(line: number, to: number): void {
    const { start, heads } = lines[line]!, task = heads.at(-1)?.type === "item" ? /^\[([ xX])\][ \t]/.exec(source.slice(start, start + 4)) : null;
    if (task) canvas.setBox(start, start + 3, { type: "check", done: task[1] !== " " });
    inline(task ? start + 3 : start, to, line);
  }

  const tables: { from: number; to: number; align: Align[]; rows: Range[][] }[] = [];
  for (const b of blocks) {
    if (b.type === "text") { prose(b.from, lines[b.to]!.to); continue; }
    if (b.type === "atx") {
      const line = lines[b.line]!, whole = { from: b.mark.from, to: line.to };
      inline(b.mark.to, b.tail.from, b.line);
      canvas.setHide(b.mark.from, b.mark.to, "heading", whole);
      if (at(b.tail).includes("#")) canvas.setHide(b.tail.from, b.tail.to, "heading", whole);
      continue;
    }
    const first = lines["line" in b ? b.line : b.from]!, end = lines["line" in b ? b.line : b.to]!;
    switch (b.type) {
      case "heading": {
        const under = lines[b.underline]!;
        prose(b.from, end.to);
        canvas.setHide(under.start, under.to, "heading", { from: first.start, to: under.to });
        break;
      }
      case "rule":
        canvas.setBox(first.start, first.start + source.slice(first.start, first.to).trimEnd().length, { type: "rule", mark: source[first.start] as "-" });
        break;
      case "fence": {
        const whole = { from: first.start, to: end.to };
        canvas.setHide(first.start, first.to, "fence", whole);
        if (b.closed) canvas.setHide(end.start, end.to, "fence", whole);
        break;
      }
      case "math":
        canvas.setBox(first.start, b.end, { type: "math", tex: b.body.map(at).join("\n").trim(), display: true, block: true, body: b.body });
        break;
      case "html":
        if (b.tags) for (const m of source.slice(first.start, end.to).matchAll(/<br *\/?>/gi)) canvas.setBox(first.start + m.index, first.start + m.index + m[0].length, { type: "break" });
        break;
      case "table":
        for (const cell of b.rows.flat()) {
          inline(cell.from, cell.to, b.from, true);
          for (const m of at(cell).matchAll(/\\\|/g)) canvas.setHide(cell.from + m.index, cell.from + m.index + 1, "escape", { from: cell.from + m.index, to: cell.from + m.index + 2 });   // \| 在格子里就是竖线，行内代码里也是（GFM）
        }
        tables.push({ from: first.start, to: end.to, align: b.align, rows: b.rows });
    }
  }
  for (const { from, to, box, line } of images) if (box.type === "image") box.block = canvas.bare(line.start, from) && canvas.bare(to, line.to);
  for (const { from, to, align, rows } of tables) {
    const [head, ...body] = rows.map((r) => r.map((c): Cell => ({ ...c, spans: canvas.spans(c.from, c.to) })));
    canvas.setBox(from, to, { type: "table", align, head: head!, rows: body });
  }
  return { lines, spans: canvas.spans(0, source.length) };
}
