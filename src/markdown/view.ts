// Markdown 页怎么画：把 compile.ts 编出来的去向变成 CodeMirror 6 的装饰。锁着的成品（renderFinished，只读）在这里；没锁的「所见即所得」（edit.ts）用同一份画法。created 2026-12-24 by Claude Code（会话 wxhw-md5）
//   设计 = ai-docs/workorders/markdown-epoch.md 第 5 刀、第 7 刀。
//   住在单独一个包里（入口 bundle.ts → dist/markdown-view-<hash>.mjs），用到才取；主包只准 `import type`，取包在 packages.ts，接线在 view-host.ts。
//   不认识书、不认识文案、不认识 KaTeX 从哪来：图、公式、要说的话都由 deps 给。
//   画法：
//     · 原文一个字不动地放进 CodeMirror，去向变成装饰：属性 = mark，藏 = 空的 replace，盒子 = 带 widget 的 replace。所以选中复制出来的就是 Markdown 原文。
//     · 公式块和表格把自己占的几行整个换成一块；别的盒子都在行内。
//     · 行首的空白、- 、编号、> 都是原文的字，留在原处、光标停得进去，只是照列给了固定的宽（lead.ts）：前导空白一列半个字，窄的排版收一半（文件里存四格、显示两格）。
//       - 在原位画成圆点，> 画成竖线，宽度不变；光标碰到就露原字。折行的后几行和字的第一个字对齐，也从这份宽度算。
//       整块换掉的（公式块、表格）没有行首的字，记号照同一份宽度画在外框左边（.md-prefix）。
//     · 画不了的照原文露出来：写错的公式、找不到的图、HTML、链接定义。
//   上下对行（v4.0.5，第 13 刀）：只有一条规则——每一块里面照自己的高度排，外框补到整数行，于是字的基线始终在稿纸的格子上。纸上画没画线，这里不知道也不问。
//     · 正文、标题、代码、行内的公式：样式管（styles.css「上下对行」一节，.md-rows）。DOM 两种排法都一样，只差这个 class。
//     · 公式块、表格、图：高度要画出来才知道，由下面的 Rows 量了再补；开着 ResizeObserver，图到了、横滚动条出来了、纸变窄了都重新补，而且赶在上屏之前。
//     · 关着 = 各按自己的高度排，Rows 不建。
//   滚动不归它：滚的是外面那张纸，CodeMirror 自己认得出外面的滚动容器，只画看得见的那一截。
//   编辑时（第 7 刀）：光标在哪个东西里，那个东西就不藏、不换，露出原文（decorate 的 reveal）；别的照成品画。
//   在排好的公式上直接改（keyboard 工单第 4 刀，edit-formula.ts）：接得了手的公式光标碰到也不露原文（reveal.sealed）；正在改的那一条整条换成编辑面自己的 DOM（seat），外面那一层和成品同一个搭法，字才不挪。
import { EditorState, type Range as Placed } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, keymap } from "@codemirror/view";
import { selectAll } from "@codemirror/commands";
import { compile, type Attr, type Box, type Cell, type Compiled, type Line, type Range, type Span } from "./compile.ts";
import { depthIn, leadOf, textStart, type Lead, type Piece } from "./lead.ts";
import { drawMath, type MathEngine } from "./math-render.ts";
import { Fitter, fitMath } from "./fit.ts";
import { dress } from "../formula/dress.ts";
import { open as readable } from "../formula/edit.ts";

/** 图从哪来：url = 直接给 <img> 用的地址；note = 画不出来，照这句话说（external = 外站的图，不取，地址留着让人自己点）。
 *  ink = 白底上的笔迹：底色融进纸，夜间反过来。size = 排多大（CSS px，照旧不超过纸宽）；不给 = 一个像素一个 px。open = 点了要打开的那一页（白板），tip = 悬停时说的；note = 图下面补一句。 */
export type PageImage = { kind: "image"; url: string; ink?: boolean; size?: { w: number; h: number }; open?: string; tip?: string; note?: string } | { kind: "note"; text: string; external?: string };
export interface ViewDeps {
  /** 页里真有公式才叫一次；取不到 = null，公式露原文。 */
  loadMath(): Promise<MathEngine | null>;
  image(src: string): PageImage;
  /** 图片页的字节在，但浏览器解不出来。 */
  brokenImage(src: string): string;
  /** 公式写错了：KaTeX 的说明 → 给人看的一句。 */
  mathError(why: string): string;
}
/** 排版照着的尺寸（CSS px）。columns = 一行放得下几个正文的字；blank = 正文字体里一个空格本来多宽；rows = 上下对行开着：字的基线和写字线在一行里的位置；null = 各块按自己的高度排。 */
export interface Layout { lineHeight: number; font: number; columns: number; blank: number; rows: { base: number; rule: number } | null }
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
/** 画出来的一件。key 说清楚画的是什么：编辑时每改一个字整篇重编，key 没变的（公式、图、表格）沿用已经画好的 DOM，不重画。 */
class Drawn extends WidgetType {
  private readonly ink: Ink;
  private readonly key: string;
  private readonly draw: () => HTMLElement;
  private readonly guess: number;
  /** guess = 没画之前估的高度（px），-1 = 当一行。 */
  constructor(ink: Ink, key: string, draw: () => HTMLElement, guess = -1) { super(); this.ink = ink; this.key = key; this.draw = draw; this.guess = guess; }
  override eq(other: Drawn): boolean { return other.key === this.key && other.ink.tools === this.ink.tools; }
  toDOM(): HTMLElement { return this.draw(); }
  override get estimatedHeight(): number { return this.guess; }
  /** 成品里点画出来的东西归浏览器；编辑时归 CodeMirror（点一下 = 光标过去）。 */
  override ignoreEvent(): boolean { return !this.ink.tools.editing; }
}
const GONE = Decoration.replace({});
/** 字号、字体和正文不一样的行，字单独包的那一层。inclusiveEnd：组字的时候装饰只跟着挪位，末尾新打的字也得算在里面，不然字号会跳一下。 */
const TEXT = Decoration.mark({ class: "md-text", inclusiveEnd: true });
const swap = (ink: Ink, key: string, draw: () => HTMLElement): Decoration => Decoration.replace({ widget: new Drawn(ink, key, draw) });
/** 能点的只有这三种；别的（书里的页、file: 之类）只显示样子。 */
const clickable = (href: string): boolean => /^(https?:\/\/|mailto:)/i.test(href);
const LINK_ATTRS = { target: "_blank", rel: "noopener noreferrer" };
const attrClass = (attrs: readonly Attr[]): string => attrs.map((a) => `md-${a}`).join(" ");

/** 引用的竖线：画在一行、一块的 ::before 上（.md-quoted），折了行也从头画到底。 */
const barsOf = (pieces: readonly Piece[]): string => pieces.filter((p) => p.kind === "quote").map((p) => `linear-gradient(var(--line-strong), var(--line-strong)) ${p.x}px 0 / 3px 100% no-repeat`).join(", ");

const checkbox = (done: boolean, editing: boolean): HTMLElement => {
  const box = el("span", `md-check${done ? " is-done" : ""}`);
  box.setAttribute("role", "checkbox"); box.setAttribute("aria-checked", String(done)); if (!editing) box.setAttribute("aria-disabled", "true");
  return box;
};
// ── 上下对行 ──

/** 公式里每一块（KaTeX 的 .base）自己报的高和深，单位 = 公式的一个字。 */
const strutsOf = (root: Element): { above: number; below: number; node: HTMLElement }[] => [...root.querySelectorAll<HTMLElement>(".katex-html .strut")].map((node) => {
  const height = parseFloat(node.style.height) || 0, below = -(parseFloat(node.style.verticalAlign) || 0);
  return { above: height - below, below, node };
});
/** 公式的字比正文大一点（styles.css .md-page .katex）。 */
const MATH_SCALE = 1.12;
/** 离写字线多近算贴在一起（px）。 */
const TOUCHING = 5;

interface Held { frame: HTMLElement; place(inner: HTMLElement): Fitted; now?: Fitted }
interface Fitted { rows: number; top: number }
/** 把一块装进整数行高的外框里。量和写都排进 CodeMirror 自己的量尺周期（同一帧、上屏之前，先全量完再写）；ResizeObserver 只报信（图到了、字体到了、纸宽变了），不在通知里改版面。 */
export class Rows {
  readonly line: number;
  private readonly base: number;
  private readonly rule: number;
  private readonly font: number;
  private readonly places = new Map<Element, Held>();
  private readonly due = new Set<Element>();
  private readonly watch: ResizeObserver;
  private view: EditorView | null = null;
  constructor({ lineHeight, font }: Layout, { base, rule }: NonNullable<Layout["rows"]>) {
    this.line = lineHeight; this.base = base; this.rule = rule; this.font = font;
    this.watch = new ResizeObserver((entries) => { for (const { target } of entries) this.due.add(target); this.ask(); });
  }
  /** 成品建好了（在这之前画出来的几块先记着）。 */
  attach(view: EditorView): void { this.view = view; this.ask(); }
  private ask(): void { if (this.due.size) this.view?.requestMeasure(this.request); }
  private readonly request = {
    key: this,
    read: (view: EditorView): (() => void)[] => {
      const writes: (() => void)[] = [];
      if (!view.dom.isConnected) return writes;
      for (const inner of this.due) {
        const it = this.places.get(inner);
        if (!it) continue;
        if (!inner.isConnected) { this.watch.unobserve(inner); this.places.delete(inner); continue; }   // 滚出去、被 CodeMirror 收掉了
        const next = it.place(inner as HTMLElement), { now } = it;
        if (now && now.rows === next.rows && now.top === next.top) continue;
        writes.push(() => { it.now = next; it.frame.style.height = `${next.rows * this.line}px`; (inner as HTMLElement).style.top = `${next.top}px`; });
      }
      this.due.clear();
      return writes;
    },
    write: (writes: (() => void)[], view: EditorView): void => {
      if (!writes.length) return;
      for (const write of writes) write();
      view.requestMeasure({ read: () => undefined });   // 高度变了：让它这一帧里再量一遍
    },
  };
  private hold(frame: HTMLElement, inner: HTMLElement, rows: number, place: Held["place"]): void {
    frame.style.height = `${rows * this.line}px`;   // 先给一个估的，量到了再改
    this.places.set(inner, { frame, place }); this.due.add(inner); this.watch.observe(inner); this.ask();
  }
  private fit(height: number): number { return Math.max(1, Math.ceil((height - 0.5) / this.line)); }
  /** 图：放在正中间。 */
  picture(frame: HTMLElement, inner: HTMLElement): void {
    this.hold(frame, inner, 1, () => { const h = inner.offsetHeight, rows = this.fit(h); return { rows, top: (rows * this.line - h) / 2 }; });
  }
  /** 表格：横的框线正好落在写字线的位置上，所以整张从上一行的写字线开始；里面的行高、字往下让的那一截由样式管。 */
  table(frame: HTMLElement, inner: HTMLElement, lines: number): void {
    const top = this.rule - this.line;
    this.hold(frame, inner, lines, () => ({ rows: this.fit(top + inner.offsetHeight), top }));
  }
  /** 公式块：高出一行的，在补出来的余量里上下挪，让分数线、等号离写字线远一点；一行放得下的，基线和正文的字对齐。 */
  math(frame: HTMLElement, inner: HTMLElement): void {
    const struts = strutsOf(inner);
    if (!struts.length) { this.hold(frame, inner, 1, () => ({ rows: this.fit(inner.offsetHeight), top: 0 })); return; }   // 露着原文的（写错了、KaTeX 没取到）：本来就是整行的字
    const sizes = (fit: number): { em: number; above: number; ink: number; rowsFor(bar: number): number } => {
      const em = this.font * MATH_SCALE * fit, above = Math.max(...struts.map((s) => s.above)) * em, ink = above + Math.max(...struts.map((s) => s.below)) * em;
      return { em, above, ink, rowsFor: (bar) => Math.max(1, Math.ceil((ink + bar - 1) / this.line)) };
    };
    this.hold(frame, inner, sizes(1).rowsFor(0), () => {
      const { em, above, ink, rowsFor } = sizes(fitMath(inner));   // 太宽的先缩好，再算占几行
      const bar = inner.offsetHeight - inner.clientHeight, rows = rowsFor(bar), free = rows * this.line - ink - bar;   // bar = 公式太长时底下那条横滚动条
      const box = inner.getBoundingClientRect().top, first = struts[0]!, baseline = first.node.getBoundingClientRect().bottom - first.below * em - box;
      if (rows === 1) return { rows, top: this.base - baseline };
      const marks = [...inner.querySelectorAll(".frac-line")].map((n) => n.getBoundingClientRect().bottom - box);
      marks.push(baseline - 0.28 * em);   // 等号、减号的高度
      let best = Infinity, shift = 0;
      for (let s = 0; s <= Math.max(0, free); s += 0.5) {   // s = 公式上沿离外框上沿
        const top = s - (baseline - above);
        let cost = Math.abs(s - free / 2) * 0.12;
        for (const y of marks) for (let r = 0; r < rows; r++) cost += Math.max(0, TOUCHING - Math.abs(top + y - (r * this.line + this.rule)));
        if (cost < best) { best = cost; shift = top; }
      }
      return { rows, top: shift };
    });
  }
  destroy(): void { this.watch.disconnect(); this.places.clear(); this.due.clear(); }
}

// ── 盒子 ──

/** 画的时候用的东西。换了一套（公式引擎到了、行高变了、图换了）= 已经画好的都不作数。 */
export interface Tools { math: MathEngine | null; deps: ViewDeps; rows: Rows | null; fitter: Fitter; editing: boolean; settled(): void }
export interface Ink { source: string; tools: Tools }

/** 上下对行时每一块（KaTeX 的 .base）旁边垫一个零宽的占位，由它撑行（整像素，样式按 --above / --below 算占几行），公式自己不撑：em 折成像素有零头，几块一叠行就对不上格子了。 */
function giveRoom(node: HTMLElement): void {
  for (const { above, below, node: strut } of strutsOf(node)) {
    const piece = strut.parentElement!, box = el("span", "md-nowrap md-piece");
    box.style.setProperty("--above", `${above}em`); box.style.setProperty("--below", `${below}em`);
    piece.replaceWith(box); box.append(el("span", "md-room"), piece);
  }
}
/** 行内公式的头尾两块各垫一个零宽的词连接符，和那一块包成不可折的一段：外面紧挨着的标点才拆不开（见 keepTogether）；公式中间照样能折。 */
function sealEnds(node: HTMLElement): void {
  const pieces = [...node.querySelectorAll<HTMLElement>(".katex-html > .md-piece, .katex-html > .base")], joiner = "\u2060";
  const seal = (piece: HTMLElement | undefined, side: "before" | "after"): void => {
    if (!piece) return;
    const box = el("span", "md-nowrap");
    piece.replaceWith(box); box.append(piece); piece[side](joiner);
  };
  seal(pieces[0], "before"); seal(pieces.at(-1), "after");
}
/** 行内公式排好之后还要做的：撑行的占位、头尾粘住标点。 */
export function dressInline(node: HTMLElement, rows: Rows | null): void { if (rows) giveRoom(node); sealEnds(node); }
/** 编辑时，还没填的空位画成方框，和点进去之后一样。没有空位 = null。成品照原文画。 */
function withBoxes(tex: string): string | null {
  const state = /\{\s*\}/.test(tex) ? readable(tex) : null, shown = state && dress(state)?.shown;
  return shown && shown !== tex ? shown : null;
}
function mathNode(ink: Ink, span: Span, box: Extract<Box, { type: "math" }>): HTMLElement {
  const node = el(box.block ? "div" : "span", box.block ? "md-math-block" : "md-math");
  const { math, rows, deps } = ink.tools, raw = (): HTMLElement => el("span", "md-raw", ink.source.slice(span.from, span.to));
  if (!math) { node.append(raw()); return node; }
  const boxed = ink.tools.editing ? withBoxes(box.tex) : null, why = drawMath(math, boxed ?? box.tex, box.display, node);
  if (why != null) {
    node.classList.add("is-wrong");
    node.replaceChildren(raw(), el(box.block ? "div" : "span", "md-why", deps.mathError(why)));
  } else {
    if (boxed) for (const e of node.querySelectorAll(".katex-html .amsrm")) if (e.textContent === "\u25a1") e.classList.add("formula-hole");
    if (!box.block) dressInline(node, rows);
    ink.tools.fitter.add(node);
  }
  return node;
}
function imageNode(ink: Ink, box: Extract<Box, { type: "image" }>): HTMLElement {
  const { deps, rows, editing, settled } = ink.tools, found = deps.image(box.src), root = el("span", box.block ? "md-image is-block" : "md-image"), inner = rows ? el("span", "md-image-inner") : root;
  if (rows) { root.append(inner); rows.picture(root, inner); }
  const note = (text: string, external?: string): void => {
    const card = el("span", "md-image-note");
    if (box.alt) card.append(el("span", "md-image-alt", box.alt));
    card.append(el("span", "md-image-why", text));
    if (external) card.append(link(external, external));
    inner.replaceChildren(card);
  };
  if (found.kind === "note") { note(found.text, found.external); return root; }
  const img = el("img");
  img.alt = box.alt; if (box.title) img.title = box.title;
  if (editing) img.draggable = false;
  img.onload = () => settled();
  img.onerror = () => { note(deps.brokenImage(box.src)); settled(); };
  if (found.size) { const { w, h } = found.size; img.width = Math.round(w); img.height = Math.round(h); img.style.width = `min(${w.toFixed(1)}px, ${(80 * w / h).toFixed(2)}vh)`; }   // 高度的上限（80vh，styles.css）折成宽，才不会压扁
  if (found.ink) root.classList.add("is-ink");
  if (found.open) { root.dataset.open = found.open; if (found.tip) root.title = found.tip; }
  img.src = found.url;
  inner.append(img);
  if (found.note) inner.append(el("span", "md-image-more", found.note));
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
    : box.type === "check" ? checkbox(box.done, ink.tools.editing) : box.type === "break" ? el("br") : box.type === "char" ? el("span", "", box.text)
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
/** base = 这张表在原文里的开头：格子上记着自己离开头多远（data-at），编辑时点哪一格，光标就去哪一格。 */
function tableNode(ink: Ink, box: Extract<Box, { type: "table" }>, base: number): HTMLElement {
  const columns = Math.max(box.align.length, box.head.length, ...box.rows.map((r) => r.length));   // 多出来的格子也画，不丢字
  const row = (cells: Cell[], tag: "th" | "td"): HTMLElement => {
    const tr = el("tr");
    for (let i = 0; i < columns; i++) {
      const node = el(tag), align = box.align[i], cell = cells[i];
      if (align) node.style.textAlign = align;
      const row = el("div", "md-cell"), text = el("span", "md-cell-text");
      if (cell) { text.append(inline(ink, cell)); node.dataset.at = String(cell.from - base); }
      row.append(text); node.append(row); tr.append(node);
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
const ALONE: readonly Line["role"]["type"][] = ["heading", "underline", "rule", "code", "math", "table"];
// 行内的公式前后能折行，标点就会落到行首（「$x$：」折成下一行开头一个冒号）：把紧挨着的标点和它绑在一起。inclusive：和公式同一个起点时要排在它前面，才包得住它
const OPENING = "（［｛「『《〈【〔“‘([{", CLOSING = "，。、：；！？…）］｝」』》〉】〕”’,.:;!?)]}%";
function keepTogether(source: string, s: Span): Placed<Decoration>[] {
  let { from, to } = s;
  if (from > 0 && OPENING.includes(source[from - 1]!)) from--;
  while (to < source.length && to < s.to + 3 && CLOSING.includes(source[to]!)) to++;
  return from < s.from || to > s.to ? [Decoration.mark({ class: "md-keep", inclusive: true }).range(from, to)] : [];
}

/** 一块的外框：从它的列开始，左边画上引用的竖线、列表的记号。 */
function frame({ pieces, hang }: Lead): HTMLElement {
  const root = el("div", "md-block"), bars = barsOf(pieces), items = pieces.filter((p) => p.kind === "item");
  if (!hang) return root;
  root.style.marginLeft = `${hang}px`; root.style.setProperty("--out", `${-hang}px`);
  if (bars) { root.classList.add("md-quoted"); root.style.setProperty("--bars", bars); }
  if (items.length) {
    const prefix = el("span", "md-prefix");
    for (const { x, width, mark } of items) { const node = el("span", "md-item is-drawn", mark); node.style.left = `${x}px`; node.style.width = `${width}px`; prefix.append(node); }
    root.append(prefix);
  }
  return root;
}
/** 正在排好的样子上改的那一条公式。from = 它在原文里的起点；empty = 稿子里现在没有它（还没写、删空了），画在 from 那里。 */
export interface Seat { from: number; empty: boolean; block: boolean; widget: SeatWidget }
/** 编辑面坐的地方。一直是同一块 DOM：CodeMirror 重画多少次都不换，焦点和光标才留得住。里面的事件都归编辑面。 */
export class SeatWidget extends WidgetType {
  readonly root: HTMLElement;
  /** lead = 独占一行的公式那一行的行首；夹在字里的 = null。 */
  constructor(lead: Lead | null, field: HTMLElement) { super(); this.root = lead ? frame(lead) : el("span", "md-math"); this.root.append(field); }
  override eq(other: SeatWidget): boolean { return other === this; }
  toDOM(): HTMLElement { return this.root; }
  override ignoreEvent(): boolean { return true; }
}

/** 编辑时哪些东西露原文：看光标（选区的两头）在不在里面。成品里没有这一项，什么都不露。 */
export interface Reveal {
  /** 挨着边也算（写完 **字** 停在后面，还露着）。 */
  touches(r: Range): boolean;
  /** 光标停在它后面不算：行首的 > 、任务的方框用。一般写字、按 Home 都停在那里。 */
  enters(r: Range): boolean;
  /** 这条公式在排好的样子上改，光标碰到也不露。 */
  sealed(s: Span): boolean;
}
const blockOf = (mine: readonly Span[]): (Span & { kind: "box" }) | undefined => mine.find((s): s is Span & { kind: "box" } => s.kind === "box" && (s.box.type === "table" || (s.box.type === "math" && s.box.block)));

/** 画的时候顺手记下的位置，编辑时挪光标要用：整块换掉的（公式块、表格）。 */
export interface Places { blocks: Range[] }
/** 代码块的字离底色的边多远（正文的字）。 */
const CODE_PAD = 0.8;
const styled = (classes: string[], bars: string, style: string): Decoration => {
  const all = bars ? [...classes, "md-quoted"] : classes;
  return Decoration.line({ ...(all.length ? { class: all.join(" ") } : {}), attributes: { style: style + (bars ? `; --bars: ${bars}` : "") } });
};
/** 一行：字从 hang 起，折行的后几行也从那里起；行首的字往左画出去。 */
const lineStyle = ({ hang }: Lead, bars: string, classes: string[]): Decoration => styled(classes, bars, hang ? `padding-left: ${hang}px; text-indent: ${-hang}px` : "");
/** 代码块的一行：底色从 left 起，行首的字画在底色外面。这一行自己没有行首的字（空行）= 不用往左画。 */
const codeStyle = ({ width }: Lead, left: number, font: number, bars: string, classes: string[]): Decoration =>
  styled(classes, bars, `padding: 0 ${CODE_PAD * font}px${left ? `; margin-left: ${left}px; --out: ${-left}px` : ""}${width ? `; text-indent: ${-(left + CODE_PAD * font)}px` : ""}`);

/** 去向 → 装饰。 */
export function decorate(ink: Ink, compiled: Compiled, layout: Layout, reveal: Reveal | null = null, places: Places | null = null, seat: Seat | null = null): Placed<Decoration>[] {
  const { source } = ink, { rows, editing } = ink.tools, { lines, spans } = compiled, { font, blank, lineHeight } = layout, depth = depthIn(compiled);
  const out: Placed<Decoration>[] = [];
  /** 行首的字各给各的宽。gap = 最后一段右边再空多少；boxed = 换成方框的那个记号。返回还画着的竖线。 */
  const drawLead = ({ pieces }: Lead, gap = 0, boxed: Piece | null = null): string => {
    const shown: Piece[] = [];
    pieces.forEach((p, i) => {
      const spaced = source[p.to - 1] === " ", bare = p.kind === "quote" ? !!reveal && (spaced ? reveal.enters(p) : reveal.touches(p)) : p.kind === "item" && !!reveal?.touches(p);
      if (p.kind === "quote" && !bare) shown.push(p);
      if (p === boxed) return;
      const drawn = p.kind === "item" && !/\d/.test(p.mark) && !bare, right = gap && i === pieces.length - 1 ? `; margin-right: ${gap}px` : "";
      const style = p.kind === "spaces" ? `letter-spacing: ${p.width / (p.to - p.from) - blank}px` : p.kind === "tab" ? `width: ${p.width}px; tab-size: ${p.width}px` : `width: ${p.width}px`;
      out.push(Decoration.mark({ class: `md-lead md-${p.kind}${drawn ? " is-bullet" : bare ? " is-bare" : ""}`, attributes: { style: style + right, ...(drawn ? { "data-mark": p.mark } : {}) } }).range(p.from, p.to));
    });
    return barsOf(shown);
  };
  const key = (kind: string, span: Range & { attrs?: Attr[]; href?: string }): string => `${kind}\u0000${source.slice(span.from, span.to)}\u0000${span.attrs ?? ""}\u0000${span.href ?? ""}`;
  let next = 0;   // 下一个还没画的 span
  const pictures = new Set(spans.filter(isPicture).map((s) => source.lastIndexOf("\n", s.from - 1) + 1));   // 独占一行的图在哪几行（记行首的位置）
  const seated = (s: Span): boolean => !!seat && !seat.empty && s.from === seat.from && s.kind === "box" && s.box.type === "math";
  const standsAlone = (line: Line | undefined): boolean => !!line && (ALONE.includes(line.role.type) || pictures.has(line.from));
  let fence = 0;   // 眼前这个代码块的底色从哪开始（px）：开头那一行说了算
  for (let l = 0; l < lines.length; l++) {
    const line = lines[l]!, mine: Span[] = [], lead = leadOf(source, line, depth(line), layout);
    while (next < spans.length && spans[next]!.from <= line.to) mine.push(spans[next++]!);

    // 公式块、表格：从这一行的行首换到它最后一行的行尾
    const block = blockOf(mine);
    if (block) {
      const { box } = block, top = l;
      while (l + 1 < lines.length && lines[l + 1]!.from <= block.to) l++;
      const end = lines[l]!.to, guess = box.type === "table" ? (box.rows.length + 1) * lineHeight * (rows ? 1 : 1.1) : lineHeight * (rows ? 2 : 2.4);
      while (next < spans.length && spans[next]!.from <= end) next++;
      const whole = { from: line.from, to: end };
      if (seated(block)) { places?.blocks.push(whole); out.push(Decoration.replace({ block: true, widget: seat!.widget }).range(line.from, end)); continue; }
      if (reveal?.touches(whole) && !reveal.sealed(block)) {   // 光标在里面：几行原文
        for (const at of lines.slice(top, l + 1)) {
          const own = leadOf(source, at, depth(at), layout);
          out.push(lineStyle(own, drawLead(own), ["md-source"]).range(at.from));
          if (at.to > at.start) out.push(TEXT.range(at.start, at.to));
        }
        continue;
      }
      places?.blocks.push(whole);
      out.push(Decoration.replace({ block: true, widget: new Drawn(ink, `${key(box.type, whole)}\u0000${depth(line)}`, () => {
        const root = frame(lead);
        const inner = box.type === "table" ? tableNode(ink, box, line.from) : mathNode(ink, block, box as Extract<Box, { type: "math" }>);
        if (box.type === "math") root.dataset.at = String(block.from - line.from + /^\S{2}\s*/.exec(source.slice(block.from, block.to))![0].length);   // 编辑时点公式：光标到定界符后面
        root.append(inner);
        if (box.type === "table") rows?.table(root, inner, box.rows.length + 1); else rows?.math(root, inner);
        return root;
      }, guess) }).range(line.from, end));
      continue;
    }

    // 正在改的那一条现在是空的：独占一行的占着这一行，夹在字里的在它的位置上留一处
    if (seat?.empty && seat.from >= line.from && seat.from <= line.to) {
      if (seat.block) { out.push(Decoration.replace({ block: true, widget: seat.widget }).range(line.from, line.to)); continue; }
      out.push(Decoration.widget({ side: 1, widget: seat.widget }).range(seat.from));
    }

    // 任务列表的方框画在圆点的位置：原文里的 [ ] 和后面那一格不再占地方。光标走进来就露原文
    const last = line.heads.at(-1), marker = last?.type === "item" && !/\d/.test(last.text) ? lead.pieces.find((p) => p.from === last.from)! : null;
    const found = marker ? mine.find((s) => s.kind === "box" && s.box.type === "check" && s.from === line.start) : undefined, end = found ? textStart(source, { lines: [line], spans: [found] }, line.from) : 0;
    const check = found && !reveal?.enters({ from: marker!.from, to: end }) ? found : undefined;

    const role = line.role, classes: string[] = [];
    const ruled = role.type === "rule" ? mine.find((s) => s.kind === "box" && s.box.type === "rule") : undefined, open = (s: Span): boolean => !!reveal?.touches(s.kind === "hide" ? s.of : s) && !reveal.sealed(s);
    if (!editing && role.type === "blank" && (standsAlone(lines[l - 1]) || standsAlone(lines[l + 1]))) classes.push("md-gap");   // 编辑时空行都是整行：光标要待得住
    if (role.type === "heading") classes.push("md-heading", `md-h${role.level}`);
    if (role.type === "underline") classes.push(editing ? "md-heading" : "md-underline");   // 标题底下的 ===：成品里不占地方，编辑时照样占一行（同代码的围栏）
    if (role.type === "rule" && !(ruled && open(ruled))) classes.push("md-rule");
    if (pictures.has(line.from) && !mine.some((s) => isPicture(s) && open(s))) classes.push("md-picture", ...(lead.width ? ["is-indented"] : []));   // 顶格的图居中，有缩进、有记号的从它的列开始
    if (role.type === "html" || role.type === "definition") classes.push("md-aside");
    if (role.type === "code") {
      classes.push("md-codeblock", `is-${editing ? "body" : role.part}`);   // 编辑时围栏那两行也各占一行，光标进出不会多两行少两行
      if (role.part === "open") { fence = lead.hang; if (line.heads.some((h) => h.type === "item")) classes.push("is-headed"); }   // 记号和围栏在同一行：成品里这一行要留着
      const before = lines[l - 1]?.role, after = lines[l + 1]?.role;
      if (role.part === "open" || before?.type !== "code" || before.part === "close") classes.push("is-first");
      if (role.part === "close" || after?.type !== "code" || after.part === "open") classes.push("is-last");
    }
    const bars = drawLead(lead, role.type === "code" ? CODE_PAD * font + fence - lead.width : 0, check ? marker : null);
    if (classes.length || lead.width) out.push((role.type === "code" ? codeStyle(lead, fence, font, bars, classes) : lineStyle(lead, bars, classes)).range(line.from));
    if (check?.kind === "box" && check.box.type === "check") {
      const { done } = check.box;
      out.push(swap(ink, `check ${done} ${marker!.width}`, () => { const root = el("span", "md-lead md-item"); root.style.width = `${marker!.width}px`; root.append(checkbox(done, editing)); return root; }).range(marker!.from, marker!.to));
    }

    if ((role.type === "heading" || (role.type === "code" && (editing || role.part === "body"))) && line.to > line.start) out.push(TEXT.range(line.start, line.to));   // 字号、字体和正文不一样的行：字单独包一层，上下对行时行还是正文的行
    for (const s of mine) {
      if (s === check) { out.push(GONE.range(s.from, end)); continue; }
      if (s.kind === "hide") {
        if (open(s)) { out.push(Decoration.mark({ class: "md-mark" }).range(s.from, s.to)); continue; }
        const lang = s.mark === "fence" && role.type === "code" && role.part === "open" ? role.lang : "";
        out.push((lang ? swap(ink, `lang ${lang}`, () => el("span", "md-lang", lang)) : GONE).range(s.from, s.to));
      } else if (s.kind === "box") {
        if (seated(s)) { out.push(Decoration.replace({ widget: seat!.widget }).range(s.from, s.to), ...keepTogether(source, s)); continue; }
        if (open(s)) {
          out.push(Decoration.mark({ class: s.box.type === "math" ? "md-tex" : "md-mark" }).range(s.from, s.to));
          if (s.box.type === "image") out.push(Decoration.widget({ side: 1, block: true, widget: new Drawn(ink, key(`picture below ${lead.hang}`, s), () => { const root = el("div", "md-block md-picture"); if (lead.hang) { root.classList.add("is-indented"); root.style.marginLeft = `${lead.hang}px`; } root.append(inlineBox(ink, s)); return root; }) }).range(line.to));   // 图留在原文下面，光标经过时整页不会跳一大截；夹在字中间的也一样（v4.0.25）：刚贴完光标还挨着，不然只看见一串地址
          continue;
        }
        out.push(swap(ink, key(s.box.type, s), () => inlineBox(ink, s)).range(s.from, s.to));
        if (s.box.type === "math") out.push(...keepTogether(source, s));
      }
      else if (s.href != null && clickable(s.href) && !(reveal && mine.some((m) => m.kind === "hide" && m.mark === "link" && m.of.from <= s.from && m.of.to >= s.to && open(m)))) out.push(Decoration.mark({ tagName: "a", class: attrClass(s.attrs), attributes: { href: s.href, title: s.href, ...LINK_ATTRS, ...(editing ? { draggable: "false" } : {}) } }).range(s.from, s.to));
      else out.push(Decoration.mark({ class: attrClass(s.attrs) + (s.href != null && !clickable(s.href) ? " is-inert" : ""), ...(s.href ? { attributes: { title: s.href } } : {}) }).range(s.from, s.to));
    }
  }
  return out;
}

export const hasMath = (spans: readonly Span[]): boolean => spans.some((s) => s.kind === "box" && (s.box.type === "math" || (s.box.type === "table" && [s.box.head, ...s.box.rows].some((r) => r.some((c) => hasMath(c.spans))))));

/** 屏上的位置 ↔ 原文第几个字：成品和编辑面共用。layout = 现在照什么尺寸排的。 */
export function geometry(view: EditorView, layout: () => Layout): Pick<FinishedPage, "top" | "offsetAt" | "reveal"> & { lineTop(offset: number): number } {
  const measured = (): Promise<void> => new Promise((done) => view.requestMeasure({ read: () => undefined, write: () => done() }));
  /** 第 offset 个字那一行的上沿。coordsAtPos 给的是字的上沿，行比字高，差的那一半补回来；对着行的时候，落在第几行就是第几行。 */
  const lineTop = (offset: number): number => {
    const { lineHeight, rows } = layout(), block = view.lineBlockAt(offset), glyph = offset > block.from ? view.coordsAtPos(offset, 1) : null;
    if (glyph && rows) return view.documentTop + Math.floor(((glyph.top + glyph.bottom) / 2 - view.documentTop) / lineHeight) * lineHeight;
    return glyph ? glyph.top - Math.max(0, lineHeight - (glyph.bottom - glyph.top)) / 2 : view.documentTop + block.top;
  };
  return {
    lineTop,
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
  };
}

/** 把一页画进 host。等公式引擎的这一下里要是用不着了（stale），什么都不画，返回 null。 */
export async function renderFinished(host: HTMLElement, source: string, deps: ViewDeps, layout: Layout, stale: () => boolean): Promise<FinishedPage | null> {
  const compiled = compile(source), math = hasMath(compiled.spans) ? await deps.loadMath() : null;
  if (stale()) return null;
  const settled = (): void => view.requestMeasure();
  const rows = layout.rows ? new Rows(layout, layout.rows) : null, fitter = new Fitter(), ink: Ink = { source, tools: { math, deps, rows, fitter, editing: false, settled } };
  host.classList.toggle("md-rows", !!rows);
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
        EditorView.decorations.of(Decoration.set(decorate(ink, compiled, layout), true)),
      ],
    }),
  });
  fitter.attach(view); rows?.attach(view);
  void document.fonts?.ready.then(() => { if (view.dom.isConnected) view.requestMeasure(); });   // 公式的字体晚到一步，高度会变
  const { top, offsetAt, reveal } = geometry(view, () => layout);
  return { top, offsetAt, reveal, focus: (options) => view.contentDOM.focus(options), destroy: () => { fitter.destroy(); rows?.destroy(); view.destroy(); } };
}
