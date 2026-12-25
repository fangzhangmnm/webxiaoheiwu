// 锁着的 Markdown 页的成品：把 compile.ts 编出来的去向用 CodeMirror 6 画出来，只读，不接任何输入。created 2026-12-24 by Claude Code（会话 wxhw-md5）
//   设计 = ai-docs/workorders/markdown-epoch.md 第 5 刀。
//   这个文件是单独一个包的入口（scripts/build.sh → dist/markdown-view-<hash>.mjs），打开锁着的 Markdown 页才取；主包只准 `import type` 它，接线在 view-host.ts。
//   不认识书、不认识文案、不认识 KaTeX 从哪来：图、公式、要说的话都由 deps 给。
//   画法：
//     · 原文一个字不动地放进 CodeMirror，去向变成装饰：属性 = mark，藏 = 空的 replace，盒子 = 带 widget 的 replace。所以选中复制出来的就是 Markdown 原文。
//     · 公式块和表格把自己占的几行整个换成一块；别的盒子都在行内。
//     · 引用的竖线、圆点、编号画在每一行左边让出来的空里（.md-prefix），不占字的位置。
//     · 画不了的照原文露出来：写错的公式、找不到的图、HTML、链接定义。
//   滚动不归它：滚的是外面那张纸，CodeMirror 自己认得出外面的滚动容器，只画看得见的那一截。
import { EditorState, type Range as Placed } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, keymap } from "@codemirror/view";
import { selectAll } from "@codemirror/commands";
import { compile, type Attr, type Box, type Cell, type Compiled, type Container, type Line, type Span } from "./compile.ts";

/** KaTeX 用到的那一个口。 */
export interface MathEngine { render(tex: string, into: HTMLElement, options: Record<string, unknown>): void }
/** 图从哪来：url = 直接给 <img> 用的地址；note = 画不出来，照这句话说（external = 外站的图，不取，地址留着让人自己点）。 */
export type PageImage = { kind: "image"; url: string } | { kind: "note"; text: string; external?: string };
export interface ViewDeps {
  /** 页里真有公式才叫一次；取不到 = null，公式露原文。 */
  loadMath(): Promise<MathEngine | null>;
  image(src: string): PageImage;
  /** 图片页的字节在，但浏览器解不出来。 */
  brokenImage(src: string): string;
  /** 公式写错了：KaTeX 的说明 → 给人看的一句。 */
  mathError(why: string): string;
}
export interface FinishedPage {
  /** 视口里这条水平线上是原文的第几个字。 */
  offsetAt(clientY: number): number;
  /** 把第 offset 个字那一行的上沿滚到视口里这条水平线上。没画过的部分高度是估的，所以一边滚一边量，几帧之内到位。 */
  reveal(offset: number, clientY: number, scroller: { scrollTop: number }): Promise<void>;
  /** 成品的上沿（视口坐标）。 */
  top(): number;
  focus(options?: FocusOptions): void;
  /** 连 DOM 带内存里的原文一起收掉。 */
  destroy(): void;
}

// ── 小工具 ──

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
class Drawn extends WidgetType {
  private readonly draw: () => HTMLElement;
  private readonly guess: number;
  /** guess = 没画之前估的高度（px），-1 = 当一行。 */
  constructor(draw: () => HTMLElement, guess = -1) { super(); this.draw = draw; this.guess = guess; }
  toDOM(): HTMLElement { return this.draw(); }
  override get estimatedHeight(): number { return this.guess; }
}
const GONE = Decoration.replace({});
const swap = (draw: () => HTMLElement): Decoration => Decoration.replace({ widget: new Drawn(draw) });
/** 能点的只有这三种；别的（书里的页、file: 之类）只显示样子。 */
const clickable = (href: string): boolean => /^(https?:\/\/|mailto:)/i.test(href);
const LINK_ATTRS = { target: "_blank", rel: "noopener noreferrer" };
const attrClass = (attrs: readonly Attr[]): string => attrs.map((a) => `md-${a}`).join(" ");
/** 让出多宽（单位 = 正文的一个字）。 */
const ems = (n: number): string => `calc(${n} * var(--editor-font))`;

// ── 引用和列表的前缀 ──

const QUOTE_WIDTH = 1;
/** 一层让出多宽：编号按位数给够，别的列表项都一样宽。 */
const widthOf = (c: Container): number => (c.type === "quote" ? QUOTE_WIDTH : c.number == null ? 1.4 : Math.max(1.9, 0.6 * String(c.number).length + 0.7));
const indentOf = (line: Line): number => line.in.reduce((sum, c) => sum + widthOf(c), 0);
const BULLETS = ["•", "◦", "▪"];

const checkbox = (done: boolean): HTMLElement => {
  const box = el("span", `md-check${done ? " is-done" : ""}`);
  box.setAttribute("role", "checkbox"); box.setAttribute("aria-checked", String(done)); box.setAttribute("aria-disabled", "true");
  return box;
};
/** 这一行左边的竖线和记号。check = 任务列表：方框画在圆点的位置上。 */
function prefix(line: Line, check: boolean | null): HTMLElement {
  const total = indentOf(line), root = el("span", "md-prefix");
  root.style.left = ems(-total); root.style.width = ems(total);
  let x = 0, depth = 0;
  line.in.forEach((c, i) => {
    const width = widthOf(c);
    if (c.type === "quote") { const bar = el("span", "md-bar"); bar.style.left = ems(x); root.append(bar); }
    else {
      if (c.first) {
        const mark = el("span", "md-marker");
        mark.style.left = ems(x); mark.style.width = ems(width);
        if (c.number != null) mark.textContent = `${c.number}${c.marker.slice(-1)}`;   // 数出来的第几 + 原文写的 . 或 )
        else if (check != null && !line.in.slice(i + 1).some((next) => next.type === "item" && next.first)) mark.append(checkbox(check));
        else mark.textContent = BULLETS[depth % BULLETS.length]!;
        root.append(mark);
      }
      depth++;
    }
    x += width;
  });
  return root;
}

// ── 盒子 ──

interface Ink { source: string; math: MathEngine | null; deps: ViewDeps; settled(): void }

/** 行内公式的头尾两块各垫一个零宽的词连接符，和那一块包成不可折的一段：外面紧挨着的标点才拆不开（见 keepTogether）；公式中间照样能折。 */
function sealEnds(node: HTMLElement): void {
  const pieces = [...node.querySelectorAll<HTMLElement>(".katex-html > .base")], joiner = "\u2060";
  const seal = (piece: HTMLElement | undefined, side: "before" | "after"): void => {
    if (!piece) return;
    const box = el("span", "md-nowrap");
    piece.replaceWith(box); box.append(piece); piece[side](joiner);
  };
  seal(pieces[0], "before"); seal(pieces.at(-1), "after");
}
function mathNode(ink: Ink, span: Span, box: Extract<Box, { type: "math" }>): HTMLElement {
  const node = el(box.block ? "div" : "span", box.block ? "md-math-block" : "md-math");
  const raw = (): HTMLElement => el("span", "md-raw", ink.source.slice(span.from, span.to));
  if (!ink.math) { node.append(raw()); return node; }
  try {
    // strict 关掉 = 公式里写中文不算错；trust 关掉 = \href、\includegraphics 这类不生效
    ink.math.render(box.tex, node, { displayMode: box.display, throwOnError: true, strict: false, trust: false, maxSize: 40, maxExpand: 1000 });
    if (!box.block) sealEnds(node);
  } catch (e) {
    node.classList.add("is-wrong");
    node.replaceChildren(raw(), el(box.block ? "div" : "span", "md-why", ink.deps.mathError((e instanceof Error ? e.message : String(e)).replace(/^KaTeX parse error:\s*/, ""))));
  }
  return node;
}
function imageNode(ink: Ink, box: Extract<Box, { type: "image" }>): HTMLElement {
  const found = ink.deps.image(box.src), root = el("span", box.block ? "md-image is-block" : "md-image");
  const note = (text: string, external?: string): void => {
    const card = el("span", "md-image-note");
    if (box.alt) card.append(el("span", "md-image-alt", box.alt));
    card.append(el("span", "md-image-why", text));
    if (external) card.append(link(external, external));
    root.replaceChildren(card);
  };
  if (found.kind === "note") { note(found.text, found.external); return root; }
  const img = el("img");
  img.alt = box.alt; if (box.title) img.title = box.title;
  img.onload = () => ink.settled();
  img.onerror = () => { note(ink.deps.brokenImage(box.src)); ink.settled(); };
  img.src = found.url;
  root.append(img);
  return root;
}
function link(href: string, text = ""): HTMLElement {
  if (!clickable(href)) { const span = el("span", "md-link is-inert", text); if (href) span.title = href; return span; }
  const a = el("a", "md-link", text); a.href = href; a.title = href; Object.assign(a, LINK_ATTRS);
  return a;
}
/** 行内的盒子（表格和公式块之外的）。 */
function inlineBox(ink: Ink, span: Span & { kind: "box" }): HTMLElement {
  const { box } = span;
  const node = box.type === "math" ? mathNode(ink, span, box) : box.type === "image" ? imageNode(ink, box)
    : box.type === "check" ? checkbox(box.done) : box.type === "break" ? el("br") : box.type === "char" ? el("span", "", box.text)
    : box.type === "rule" ? el("span", "md-rule-line") : el("span", "md-raw", ink.source.slice(span.from, span.to));
  if (!span.attrs) return node;
  const wrap = span.href != null ? link(span.href) : el("span");
  wrap.classList.add(...span.attrs.filter((a) => a !== "link").map((a) => `md-${a}`));
  wrap.append(node);
  return wrap;
}
/** 一段原文照它的去向画成 DOM：表格的格子用（正文里同样的事由 CodeMirror 的装饰做）。 */
function inline(ink: Ink, cell: Cell): DocumentFragment {
  const out = document.createDocumentFragment();
  let at = cell.from;
  const plain = (to: number): void => { if (to > at) out.append(ink.source.slice(at, to)); };
  for (const span of cell.spans) {
    plain(span.from);
    if (span.kind === "box") out.append(inlineBox(ink, span));
    else if (span.kind === "text") {
      const text = ink.source.slice(span.from, span.to), node = span.href != null ? link(span.href, text) : el("span", "", text);
      node.classList.add(...span.attrs.filter((a) => a !== "link").map((a) => `md-${a}`));
      out.append(node);
    }
    at = span.to;
  }
  plain(cell.to);
  return out;
}
function tableNode(ink: Ink, box: Extract<Box, { type: "table" }>): HTMLElement {
  const columns = Math.max(box.align.length, box.head.length, ...box.rows.map((r) => r.length));   // 多出来的格子也画，不丢字
  const row = (cells: Cell[], tag: "th" | "td"): HTMLElement => {
    const tr = el("tr");
    for (let i = 0; i < columns; i++) {
      const node = el(tag), align = box.align[i], cell = cells[i];
      if (align) node.style.textAlign = align;
      if (cell) node.append(inline(ink, cell));
      tr.append(node);
    }
    return tr;
  };
  const scroll = el("div", "md-table"), table = el("table"), head = el("thead"), body = el("tbody");
  head.append(row(box.head, "th")); body.append(...box.rows.map((r) => row(r, "td")));
  table.append(head, body); scroll.append(table);
  return scroll;
}

// ── 去向 → 装饰 ──

/** 独占一行的图。 */
const isPicture = (s: Span): boolean => s.kind === "box" && s.box.type === "image" && s.box.block;
/** 自己上下就留着空的行：挨着它的空行不用再空一整行。 */
const ALONE: readonly Line["role"]["type"][] = ["heading", "rule", "code", "math", "table"];
// 行内的公式前后能折行，标点就会落到行首（「$x$：」折成下一行开头一个冒号）：把紧挨着的标点和它绑在一起。inclusive：和公式同一个起点时要排在它前面，才包得住它
const OPENING = "（［｛「『《〈【〔“‘([{", CLOSING = "，。、：；！？…）］｝」』》〉】〕”’,.:;!?)]}%";
function keepTogether(source: string, s: Span): Placed<Decoration>[] {
  let { from, to } = s;
  if (from > 0 && OPENING.includes(source[from - 1]!)) from--;
  while (to < source.length && to < s.to + 3 && CLOSING.includes(source[to]!)) to++;
  return from < s.from || to > s.to ? [Decoration.mark({ class: "md-keep", inclusive: true }).range(from, to)] : [];
}

function decorate(ink: Ink, { lines, spans }: Compiled, lineHeight: number): Placed<Decoration>[] {
  const { source } = ink;
  const out: Placed<Decoration>[] = [];
  let next = 0;   // 下一个还没画的 span
  const pictures = new Set(spans.filter(isPicture).map((s) => source.lastIndexOf("\n", s.from - 1) + 1));   // 独占一行的图在哪几行（记行首的位置）
  const standsAlone = (line: Line | undefined): boolean => !!line && (ALONE.includes(line.role.type) || pictures.has(line.from));
  for (let l = 0; l < lines.length; l++) {
    const line = lines[l]!, mine: Span[] = [];
    while (next < spans.length && spans[next]!.from <= line.to) mine.push(spans[next++]!);

    // 公式块、表格：从这一行的行首换到它最后一行的行尾
    const block = mine.find((s): s is Span & { kind: "box" } => s.kind === "box" && (s.box.type === "table" || (s.box.type === "math" && s.box.block)));
    if (block) {
      const { box } = block;
      while (l + 1 < lines.length && lines[l + 1]!.from <= block.to) l++;
      const end = lines[l]!.to, guess = box.type === "table" ? (box.rows.length + 1) * lineHeight * 1.1 : lineHeight * 2.4;
      while (next < spans.length && spans[next]!.from <= end) next++;
      out.push(Decoration.replace({ block: true, widget: new Drawn(() => {
        const root = el("div", "md-block"), indent = indentOf(line);
        if (indent) { root.style.marginLeft = ems(indent); root.append(prefix(line, null)); }
        root.append(box.type === "table" ? tableNode(ink, box) : mathNode(ink, block, box as Extract<Box, { type: "math" }>));
        return root;
      }, guess) }).range(line.from, end));
      continue;
    }

    // 任务列表的方框挪到圆点的位置：原文里的 [ ] 和后面那一格不再占地方
    const innermost = line.in.filter((c) => c.type === "item").pop(), first = innermost?.type === "item" && innermost.first && innermost.number == null;
    const check = first ? mine.find((s) => s.kind === "box" && s.box.type === "check") : undefined;

    const role = line.role, classes: string[] = [];
    if (role.type === "blank" && (standsAlone(lines[l - 1]) || standsAlone(lines[l + 1]))) classes.push("md-gap");
    if (role.type === "heading") classes.push("md-heading", `md-h${role.level}`);
    if (role.type === "rule") classes.push("md-rule");
    if (pictures.has(line.from)) classes.push("md-picture");
    if (role.type === "html" || role.type === "definition") classes.push("md-aside");
    if (role.type === "code") {
      classes.push("md-codeblock", `is-${role.part}`);
      const before = lines[l - 1]?.role, after = lines[l + 1]?.role;
      if (role.part === "open" || before?.type !== "code" || before.part === "close") classes.push("is-first");
      if (role.part === "close" || after?.type !== "code" || after.part === "open") classes.push("is-last");
    }
    const indent = indentOf(line), attributes: Record<string, string> = {};
    if (indent) attributes.style = `margin-left: ${ems(indent)}`;
    if (classes.length || indent) out.push(Decoration.line({ ...(classes.length ? { class: classes.join(" ") } : {}), attributes }).range(line.from));
    if (indent) out.push(Decoration.widget({ side: -1, widget: new Drawn(() => prefix(line, check?.kind === "box" && check.box.type === "check" ? check.box.done : null)) }).range(line.from));

    for (const s of mine) {
      if (s === check) { out.push(GONE.range(s.from, source[s.to] === " " ? s.to + 1 : s.to)); continue; }
      if (s.kind === "hide") {
        const lang = s.mark === "fence" && role.type === "code" && role.part === "open" ? role.lang : "";
        out.push((lang ? swap(() => el("span", "md-lang", lang)) : GONE).range(s.from, s.to));
      } else if (s.kind === "box") {
        out.push(swap(() => inlineBox(ink, s)).range(s.from, s.to));
        if (s.box.type === "math") out.push(...keepTogether(source, s));
      }
      else if (s.href != null && clickable(s.href)) out.push(Decoration.mark({ tagName: "a", class: attrClass(s.attrs), attributes: { href: s.href, title: s.href, ...LINK_ATTRS } }).range(s.from, s.to));
      else out.push(Decoration.mark({ class: attrClass(s.attrs) + (s.href != null ? " is-inert" : ""), ...(s.href ? { attributes: { title: s.href } } : {}) }).range(s.from, s.to));
    }
  }
  return out;
}

const hasMath = (spans: readonly Span[]): boolean => spans.some((s) => s.kind === "box" && (s.box.type === "math" || (s.box.type === "table" && [s.box.head, ...s.box.rows].some((r) => r.some((c) => hasMath(c.spans))))));

/** 把一页画进 host。等公式引擎的这一下里要是用不着了（stale），什么都不画，返回 null。 */
export async function renderFinished(host: HTMLElement, source: string, deps: ViewDeps, lineHeight: number, stale: () => boolean): Promise<FinishedPage | null> {
  const compiled = compile(source), math = hasMath(compiled.spans) ? await deps.loadMath() : null;
  if (stale()) return null;
  const ink: Ink = { source, math, deps, settled: () => view.requestMeasure() };
  const view: EditorView = new EditorView({
    parent: host,
    state: EditorState.create({
      doc: source,
      extensions: [
        EditorState.lineSeparator.of("\n"),   // 编译只认 \n；CodeMirror 缺省还认 \r，两边的位置会对不上
        EditorState.readOnly.of(true), EditorView.editable.of(false),
        EditorView.contentAttributes.of({ tabindex: "0", "aria-readonly": "true" }),   // 能聚焦：键盘才滚得动、全选才认得是选这一页
        EditorView.lineWrapping,
        keymap.of([{ key: "Mod-a", run: selectAll }]),
        EditorView.decorations.of(Decoration.set(decorate(ink, compiled, lineHeight), true)),
      ],
    }),
  });
  void document.fonts?.ready.then(() => { if (view.dom.isConnected) view.requestMeasure(); });   // 公式的字体晚到一步，高度会变

  const measured = (): Promise<void> => new Promise((done) => view.requestMeasure({ read: () => undefined, write: () => done() }));
  /** 第 offset 个字那一行的上沿。coordsAtPos 给的是字的上沿，行比字高，差的那一半补回来。 */
  const lineTop = (offset: number): number => {
    const block = view.lineBlockAt(offset), glyph = offset > block.from ? view.coordsAtPos(offset, 1) : null;
    return glyph ? glyph.top - Math.max(0, lineHeight - (glyph.bottom - glyph.top)) / 2 : view.documentTop + block.top;
  };
  return {
    top: () => view.contentDOM.getBoundingClientRect().top,
    offsetAt: (clientY) => {
      const block = view.lineBlockAtHeight(clientY - view.documentTop), x = view.contentDOM.getBoundingClientRect().left + 1;
      const inside = view.posAtCoords({ x, y: clientY }, false);
      return inside >= block.from && inside <= block.to ? inside : block.from;
    },
    reveal: async (offset, clientY, scroller) => {
      const at = Math.min(offset, view.state.doc.length);
      for (let turn = 0, still = 0; turn < 12 && still < 2 && view.dom.isConnected; turn++) {
        await measured();
        const off = lineTop(at) - clientY;
        if (Math.abs(off) < 1) { still++; continue; }
        still = 0; scroller.scrollTop += off;
      }
    },
    focus: (options) => view.contentDOM.focus(options),
    destroy: () => view.destroy(),
  };
}
