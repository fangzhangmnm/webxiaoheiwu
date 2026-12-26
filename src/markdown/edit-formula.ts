// 所见即所得里，公式在排好的样子上直接改：插一条、点进去、走进去、出来、撤销。created 2026-12-25 by Claude Code（会话 wxhw-kb4；工单 ai-docs/workorders/keyboard.md 第 4 刀）
//   公式自己怎么改 = src/formula/（edit.ts 的动作、field.ts 的画面）；写回原文 = math-source.ts；画在哪 = view.ts 的 seat。这里只管它和稿纸之间的事，由 edit.ts 建一个用。
//   · 稿子仍然只有一份字。公式每改一下，换算成原文里的一截，当成编辑面自己的一次改动发出去：落盘、字数、撤销都走原来那条路。
//   · 同一时刻最多开着一条（now）。开着的时候只有这条公式能变；别的字、选区被谁动了（换稿、锁上、云端快进、规整标点、语音）= 当场收掉，不往回写。
//   · 开着时稿纸的选区停在公式右边，焦点在公式的编辑面里。
//   · 撤销只有稿纸那一条：每次改字带着前后两个状态（turned），撤的时候照着画回去；公式已经关了就只改字。
//   · 开关 enable 缺省关：关着时光标走进公式照旧露 LaTeX，一条旧的行为都不变。开着时接不了手的公式（读不准、KaTeX 画不出、在表格或者链接里）也照旧露 LaTeX。
import { Annotation, EditorSelection, EditorState, Prec, RangeSet, RangeValue, StateEffect, StateField, type Extension } from "@codemirror/state";
import { EditorView, type KeyBinding, type ViewUpdate } from "@codemirror/view";
import { invertedEffects, isolateHistory, redo, undo } from "@codemirror/commands";
import { diffEdit } from "../adv/paragraphs.ts";
import { open as readable, selection, texOf, type Action, type FormulaState, type Step } from "../formula/edit.ts";
import { openField, type FormulaField } from "../formula/field.ts";
import { bracketed, physical, type KeyLike, type Typing } from "../formula/keys.ts";
import type { Field } from "../input/field.ts";
import { compile, type Compiled, type Range, type Span } from "./compile.ts";
import { formulas, type MathSpan } from "./math-at.ts";
import { blankSource, mathSource, type MathSource } from "./math-source.ts";
import { fitMath } from "./fit.ts";
import { indent, newline, outdent } from "./indent.ts";
import { leadAt, type Lead } from "./lead.ts";
import { SeatWidget, dressInline, type Layout, type Seat, type Tools } from "./view.ts";

/** 从哪进：两头，或者屏幕上的一点。was = 按下那一刻公式在哪、横着滚了多少（换成编辑面以后它可能挪了，照这个对回来）。 */
type Where = "start" | "end" | { x: number; y: number; was: { left: number; top: number; scroll: number } } | { x: number; edge: "top" | "bottom" };

/** 给键面（src/input/formula-panel.ts）、给探针的那一面。 */
export interface FormulaDesk {
  /** 公式要不要在排好的样子上改。缺省不要。 */
  enable(on: boolean): void;
  /** 开着的那一条现在的状态；没开着 = null。 */
  state(): FormulaState | null;
  /** 在光标处插一条空公式，光标进去。选着字就替掉。插不了（在代码、网址、别的公式里，公式引擎没取到）= false，稿子不动。引擎已经在就当场做完。 */
  insert(display: boolean): Promise<boolean>;
  /** 光标挨着的那一条公式打开来改。 */
  enter(): boolean;
  /** 回正文，光标在公式右边（独占一行的 = 下一行）。 */
  leave(): void;
  /** 改成露着 LaTeX 原文，手工修。光标离开那条公式就又排好。 */
  source(): boolean;
  /** 键面的每个键。回正文、走出去的那几下，光标也由这里放好。 */
  act(action: Action): Step | null;
  /** 光标下面写着正在打的命令名；null = 收掉。 */
  typing(text: string | null, wrong: boolean): void;
  /** 选中的那一段的 LaTeX，没选 = 整条。连着 $ 一起给：贴到正文是一条公式，贴进公式时 paste 会去掉。选中的一段一律当行内的。 */
  copy(): string;
  /** 粘进公式里：外面带着 $…$ 之类的会去掉。读不准 = false，什么都不动。 */
  paste(text: string): boolean;
  /** 稿纸的撤销、重做。 */
  undo(): boolean;
  redo(): boolean;
}
export interface DeskDeps {
  view(): EditorView;
  tools(): Tools;
  layout(): Layout;
  /** 去取公式引擎。取到没有，看 tools()。 */
  loadMath(): Promise<void>;
  compiled(state: EditorState): Compiled;
  /** 哪一条公式正露着原文（它的起点）。 */
  bare(state: EditorState): number | null;
  /** 正在组字、鼠标还按着：先别换样子。 */
  busy(): boolean;
  /** 内置输入法里还有没选完的拼音：点公式不进去。 */
  hold(): boolean;
  /** 样子对一遍。 */
  refresh(): void;
  follow(): void;
  /** 当成在稿纸上按了这个键。 */
  strike(key: string): void;
  /** 从 lineStart 开始的那一行，字的开头（空白、> 、- 后面）。 */
  textStart(state: EditorState, lineStart: number): number;
  /** 公式开了 / 关了：登记它，输入管线才认得。 */
  onFormula(face: Field | null): void;
}

interface Turn { from: number; before: FormulaState; after: FormulaState }
interface Sat { from: number; empty: boolean }
const sit = StateEffect.define<Sat | null>();
/** 这一次改动是在公式里改的。 */
const turned = StateEffect.define<Turn>({ map: (t, changes) => ({ ...t, from: changes.mapPos(t.from, -1) }) });
/** 这一条露原文（起点）。画的人是 edit.ts。 */
/** 这一下补出了一行空白，人还没在上面打字：那一行的开头（indent.ts 的 blank）；null = 没有。 */
export const carried = Annotation.define<number | null>();
export const bareAt = StateEffect.define<number>();
/** 改了正文，但不是人在手写公式（走进公式之前先删掉夹着的空行）。 */
const swept = StateEffect.define<null>();
/** 这次改动是这里发的，不是人在正文里打的字。 */
export const fromDesk = (effects: readonly StateEffect<unknown>[]): boolean => effects.some((e) => e.is(turned) || e.is(swept));

const TYPING: Typing = { greek: false, upper: false, face: "it", foldCaps: false };   // 希腊字母、直立体要有键面才切得过去（第 5 刀）
const MAX_READ = 2000;
const atom = new (class extends RangeValue {})();
const WRAPPED = [/^\$\$([^]+)\$\$$/, /^\$([^]+)\$$/, /^\\\(([^]+)\\\)$/, /^\\\[([^]+)\\\]$/];

interface Open { source: MathSource; field: FormulaField; widget: SeatWidget; face: Field; ink: Element | null; held: boolean }

const CLIPS = ["copy", "cut", "paste"] as const;

export function createFormulaDesk(doc: Document, d: DeskDeps): {
  desk: FormulaDesk; extension: Extension; keys: KeyBinding[];
  /** 画的时候要的三样：正在改哪一条、哪些公式光标碰到也不露原文、第几版（变了就要重画）。 */
  seat(state: EditorState): Seat | null; can(s: Span): s is MathSpan; version(): number;
  /** 点在画好的公式上；at = 它在原文的哪里。接过去了 = true。 */
  press(e: MouseEvent, ink: Element, at: number): boolean;
  /** 上下走到了这一块公式。 */
  meet(block: Range, forward: boolean): boolean;
  /** 光标停在公式里面（点、跳、拿到焦点）→ 进去。随便多叫。 */
  land(): void;
  field(): FormulaField | null;
  /** 收掉，不动选区；焦点原来在公式里就还给稿纸。 */
  close(): void;
  /** 同上，不经过稿纸的状态：整份状态正要换掉的时候用。 */
  shut(refocus: boolean): void;
  /** 开着就把焦点给它。 */
  focus(): boolean;
  /** 整个编辑面不要了。 */
  destroy(): void;
} {
  let on = false, version = 0, now: Open | null = null, writing = false, gone = false;
  const refused = new Set<string>(), read = new Map<string, boolean>();

  const seat = StateField.define<Sat | null>({
    create: () => null,
    update(was, tr) {
      let next = was, moved = tr.docChanged || !!tr.selection;
      for (const e of tr.effects) {
        if (e.is(sit)) return e.value;
        if (e.is(turned) && was && e.value.from === was.from) { next = { from: was.from, empty: !texOf(e.value.after) }; moved = false; }
      }
      return moved ? null : next;
    },
  });

  // ── 哪些公式接得了手 ──

  const can = (s: Span): s is MathSpan => {
    if (!on || !d.tools().math || s.kind !== "box" || s.box.type !== "math" || s.href != null || refused.has(s.box.tex)) return false;
    const { tex } = s.box;
    let ok = read.get(tex);
    if (ok === undefined) { if (read.size > MAX_READ) read.clear(); read.set(tex, ok = readable(tex) !== null); }
    return ok;
  };
  /** 现在能点进去的（正露着原文的那一条不算）。whole = 它占的地方：独占一行的连行首的前缀、行尾的空白。 */
  function* ready(state: EditorState): Generator<{ s: MathSpan; whole: Range }> {
    if (!on) return;
    const bare = d.bare(state);
    for (const s of d.compiled(state).spans) if (s.from !== bare && can(s)) yield { s, whole: s.box.block ? { from: state.doc.lineAt(s.from).from, to: state.doc.lineAt(s.to).to } : s };
  }
  const find = (state: EditorState, test: (it: { s: MathSpan; whole: Range }) => boolean): MathSpan | null => { for (const it of ready(state)) if (test(it)) return it.s; return null; };
  const blockAt = (state: EditorState, pos: number): MathSpan | null => find(state, ({ s, whole }) => s.box.block && whole.from <= pos && pos <= whole.to);
  /** 光标不许停在换掉的字中间。用到才算，同一版字只算一次。 */
  let atoms: { compiled: Compiled; bare: number | null; version: number; set: RangeSet<RangeValue> } | null = null;
  const solid = (view: EditorView): RangeSet<RangeValue> => {
    if (!on) return RangeSet.empty;
    const { state } = view, compiled = d.compiled(state), bare = d.bare(state);
    if (atoms?.compiled !== compiled || atoms.bare !== bare || atoms.version !== version) atoms = { compiled, bare, version, set: RangeSet.of([...ready(state)].map(({ whole }) => atom.range(whole.from, whole.to))) };
    return atoms.set;
  };

  // ── 开着的那一条 ──

  const empty = (it: Open): boolean => !texOf(it.field.state);
  const patched = (m: MathSource, tex: string): string | null => { const e = m.write(tex); return e && m.source.slice(0, e.from) + e.insert + m.source.slice(e.to); };
  /** 公式右边是第几个字（稿子里现在有它没有）。 */
  const rightOf = (m: MathSource, blank: boolean, length: number): number => (blank ? m.from : m.to + length - m.source.length);

  /** 公式改了一下 → 稿子跟着改那一截。 */
  function write(it: Open, tex: string, after: FormulaState): boolean {
    const view = d.view(), { state } = view, text = state.doc.toString(), full = now === it && !state.readOnly ? patched(it.source, tex) : null, edit = full !== null && diffEdit(text, full);
    if (!edit) return full !== null;
    writing = true;
    try {
      view.dispatch({
        changes: { from: edit.at, to: edit.at + edit.del, insert: edit.ins }, selection: { anchor: rightOf(it.source, !tex, full!.length) },
        effects: turned.of({ from: it.source.from, before: it.field.state, after }), annotations: isolateHistory.of("full"), userEvent: "input.formula",
      });
    } finally { writing = false; }
    stay(it);
    return now === it;
  }
  /** 重画的时候它那块 DOM 被挪过，焦点会掉：要回来。 */
  function stay(it: Open): void { if (now === it && it.held && doc.activeElement !== it.field.el) it.field.el.focus({ preventScroll: true }); }
  /** 字变了、光标动了，已经画好。 */
  function drawn(it: Open): void {
    const { rows } = d.tools(), ink = it.field.el.querySelector(".formula-ink");
    if (it.source.block && rows && ink !== it.ink) rows.math(it.widget.root, it.field.el);
    it.ink = ink;
    d.follow();
  }

  /** 打开一条。blank = 新插的，从空的写起。 */
  function sitDown(m: MathSource, where: Where, blank = false): boolean {
    const view = d.view(), { math, rows } = d.tools(), tex = blank ? "" : m.tex;
    if (!math) return false;
    let it: Open | null = null;
    const field = openField(tex, typeof where === "string" ? where : "end", {
      math, display: m.display,
      write: (next, after) => !!it && write(it, next, after),
      onChange: () => { if (it && now === it) drawn(it); },
      fit: () => { if (it) fitMath(it.field.el); },
      ...(m.block ? {} : { arrange: (ink: HTMLElement) => dressInline(ink, rows) }),
    });
    if (!field) { refused.add(tex); version++; d.refresh(); return false; }
    const { state } = view, lead = m.block ? leadHere(blank ? m.source : null, m.from) : null;
    it = { source: m, field, widget: new SeatWidget(lead, field.el), face: faceOf(field), ink: null, held: true };
    now = it;
    view.dispatch({ selection: EditorSelection.cursor(rightOf(m, blank, state.doc.length), 1), effects: sit.of({ from: m.from, empty: blank }), scrollIntoView: true, userEvent: "select" });
    if (now !== it || !field.el.isConnected) { if (now === it) shut(false); return false; }
    listen(it);
    drawn(it);
    d.onFormula(it.face);
    field.el.focus({ preventScroll: true });
    view.coordsAtPos(m.from);   // 逼它把排着的量尺做完：公式块在行里上下挪好了，点的那一处才对得上
    field.refresh();
    if (typeof where === "object") {
      const box = field.el.getBoundingClientRect();
      if ("edge" in where) field.place(where.x, where.edge === "top" ? box.top + 2 : box.bottom - 2);
      else { field.el.scrollLeft = where.was.scroll; const to = corner(field.el); field.place(where.x + to.left - where.was.left, where.y + to.top - where.was.top); }
    }
    return true;
  }
  /** 画好的公式里第一块的位置。 */
  const corner = (ink: Element): DOMRect => (ink.querySelector(".katex-html .base") ?? ink).getBoundingClientRect();
  /** 第 at 个字那一行的行首画成什么样。source = 照这份原文编；null = 现在的稿子。 */
  function leadHere(source: string | null, at: number): Lead {
    const text = source ?? d.view().state.doc.toString(), compiled = source === null ? d.compiled(d.view().state) : compile(source);
    return leadAt(text, compiled, compiled.lines.find((l) => at <= l.to)!, d.layout());
  }
  function enter(s: MathSpan, where: Where): boolean {
    const { state } = d.view();
    if (state.readOnly || d.busy()) return false;
    const m = mathSource(state.doc.toString(), s.from, d.compiled(state));
    if (!m) return false;
    if (now) close();
    return sitDown(m, where);
  }
  /** 收掉，选区留在原处。 */
  function close(): void { if (now) d.view().dispatch({ effects: sit.of(null) }); }
  function shut(refocus: boolean): void {
    const it = now;
    if (!it) return;
    now = null;
    const had = it.held;
    it.field.destroy();
    d.onFormula(null);
    if (refocus && had) d.view().focus();
  }
  function updated(u: ViewUpdate): void {
    if (writing) return;
    if (now) {
      const it = now;
      if (!u.state.field(seat)) shut(true);
      else {
        let last: Turn | null = null;
        for (const tr of u.transactions) for (const e of tr.effects) if (e.is(turned)) last = e.value;
        if (last && !(patched(it.source, texOf(last.after)) === u.state.doc.toString() && it.field.restore(last.after))) queueMicrotask(() => { if (now === it) close(); });
        stay(it);
      }
    }
    if (!now && (u.docChanged || u.selectionSet)) land();
  }
  let landing = false;
  function land(): void {
    if (!on || landing) return;
    landing = true;
    queueMicrotask(() => {
      landing = false;
      const view = d.view(), { state } = view, { main } = state.selection, at = main.head;
      if (!on || now || !main.empty || state.readOnly || d.busy() || !view.hasFocus) return;
      const s = find(state, ({ s, whole }) => (s.box.block ? whole.from <= at && at <= whole.to : whole.from < at && at < whole.to));
      if (s) enter(s, at - s.from < s.to - at ? "start" : "end");
    });
  }

  // ── 出来 ──

  type Way = "left" | "right" | "up" | "down" | "leave";
  /** 从公式里走出去。没地方可去 = false，留在里面。 */
  function out(way: Way): boolean {
    const it = now;
    if (!it) return false;
    const view = d.view(), { state } = view, { doc } = state, { source: m } = it, blank = empty(it), right = rightOf(m, blank, doc.length), back = way === "left" || way === "up";
    const goal = it.field.caretRect().left - view.contentDOM.getBoundingClientRect().left;
    const to = (pos: number, column?: number): true => { view.dispatch({ selection: EditorSelection.cursor(pos, back ? -1 : 1, undefined, column), effects: sit.of(null), scrollIntoView: true, userEvent: "select" }); return true; };
    const vertical = way === "up" || way === "down";
    if (blank || !m.block) {
      to(blank ? m.from : back ? m.from : right, vertical ? goal : undefined);
      if (vertical) d.strike(way === "up" ? "ArrowUp" : "ArrowDown");
      return true;
    }
    const line = doc.lineAt(back ? m.from : right), next = line.number + (back ? -1 : 1);
    if (next < 1 || next > doc.lines) {
      if (way !== "leave") return false;
      const edit = newline(doc.toString(), right, right);   // 公式在稿子最后：回车接着写下一行
      view.dispatch({ changes: { from: edit.from, to: edit.to, insert: edit.insert }, selection: { anchor: edit.from + edit.insert.length }, effects: sit.of(null), annotations: carried.of(edit.blank), scrollIntoView: true, userEvent: "input" });
      return true;
    }
    if (vertical) { to(back ? line.from : line.to, goal); d.strike(way === "up" ? "ArrowUp" : "ArrowDown"); return true; }
    const other = doc.line(next), block = blockAt(state, other.from);
    if (block) return enter(block, back ? "end" : "start") || to(back ? other.to : other.from);
    return to(back ? other.to : d.textStart(state, other.from));
  }
  function act(action: Action): Step | null {
    const it = now;
    if (!it) return null;
    const step = it.field.dispatch(action);
    if (step.did === "leave") out("leave");
    else if (step.did === "none") {
      if (action.type === "move" && !action.extend) out(action.dir);
      else if (action.type === "backspace") out("left");   // 已经在最前面（或者整条是空的）
    }
    return step;
  }

  // ── 焦点、键盘、剪贴板 ──

  const strike = (key: string): void => { const it = now; if (it) for (const a of physical(keyOf(key), it.field.state, TYPING) ?? []) act(a); };
  const keyOf = (key: string): KeyLike => ({ key, code: "", shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false, getModifierState: () => false });
  /** 输入管线那一面：内置输入法不接（masked），软键盘、语音退格的键照实体键那样走。 */
  function faceOf(field: FormulaField): Field {
    const hit = (key: string): void => { if (now?.field === field) strike(key); };   // 键盘那边的字晚一拍才到：这时开着的可能已经是另一条了
    const insert = (text: string): void => { for (const ch of text) hit(ch); };
    return {
      el: field.el,
      masked: () => true,
      writable: () => now?.field === field && !d.view().state.readOnly,
      focus: () => field.el.focus({ preventScroll: true }),
      hideSystemKeyboard: () => undefined,   // 不是文本框，系统的软键盘本来就不出来
      range: () => [0, 0], slice: () => "",
      replace: (_from, _to, text) => insert(text),
      insert,
      backspace: () => hit("Backspace"),
      enter: () => hit("Enter"),
      indent: () => { if (now?.field === field) shift(false); }, outdent: () => { if (now?.field === field) shift(true); },
      move: (dir) => hit(dir < 0 ? "ArrowLeft" : "ArrowRight"),
      line: (dir) => hit(dir < 0 ? "ArrowUp" : "ArrowDown"),
      composed: () => undefined,
    };
  }
  /** Tab、Shift+Tab：独占一行的公式，它那几行缩进、退一级，光标留在公式里原来的地方。夹在字里的、还空着的不动。 */
  function shift(back: boolean): void {
    const it = now, view = d.view(), { doc } = view.state;
    if (!it?.source.block || empty(it) || view.state.readOnly || d.busy()) return;
    const { from: at } = it.source, first = doc.lineAt(at), last = doc.lineAt(rightOf(it.source, false, doc.length)), { caret, anchor } = it.field.state;
    const edit = (back ? outdent : indent)(doc.toString(), first.from, last.to);
    if (!edit) return;
    close();
    const changes = view.state.changes({ from: edit.from, to: edit.to, insert: edit.insert });
    view.dispatch({ changes, selection: { anchor: edit.start }, annotations: isolateHistory.of("full"), effects: swept.of(null), userEvent: "input.indent" });
    const s = blockAt(view.state, edit.start);
    if (!s || !enter(s, "end")) return;
    if (anchor) act({ type: "place", caret: anchor });
    act({ type: "place", caret, extend: !!anchor });
  }
  function key(e: KeyboardEvent): void {
    const it = now;
    if (!it || e.defaultPrevented || e.isComposing || e.keyCode === 229) return;   // defaultPrevented：键面先接走了
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === "z") (e.shiftKey ? redo : undo)(d.view());
      else if (k === "y") redo(d.view());
      else if (k === "a") act({ type: "selectAll" });
      else { if (k === "v" && e.shiftKey) { braced = true; setTimeout(() => { braced = false; }, 0); } return; }   // 粘贴这件事随后自己来
      e.preventDefault();
      return;
    }
    if (e.key === "Tab" && !e.altKey) { e.preventDefault(); shift(e.shiftKey); return; }
    const actions = physical(e, it.field.state, TYPING);
    if (!actions) return;
    e.preventDefault();
    for (const a of actions) act(a);
  }
  function listen(it: Open): void {
    const { el } = it.field;
    el.addEventListener("keydown", key);
    el.addEventListener("focus", () => { it.held = true; });
    el.addEventListener("blur", () => setTimeout(() => {   // 整个窗口失焦时 activeElement 还是它：不动
      if (now !== it || doc.activeElement === el) return;
      it.held = false;
      if (!d.busy()) close();   // 鼠标还按着（点到正文里了）：选区一动自己就收
    }, 0));
    el.addEventListener("pointerdown", () => { if (now === it && doc.activeElement !== el) el.focus({ preventScroll: true }); });
    it.widget.root.addEventListener("mousedown", (e) => {   // 点在外框让出来的空里：也算点它
      if (now !== it || el.contains(e.target as Node)) return;
      e.preventDefault();
      it.field.place(e.clientX, e.clientY);
    });
  }
  /** 剪贴板事件落在谁身上各家不一样（公式里没有浏览器的选区），所以在最外面先拦。 */
  function clip(e: ClipboardEvent): void {
    const it = now;
    if (!it || doc.activeElement !== it.field.el || !e.clipboardData) return;
    e.preventDefault(); e.stopPropagation();
    if (e.type === "paste") { paste(e.clipboardData.getData("text/plain"), braced); return; }
    const tex = copy();
    if (!tex) return;
    e.clipboardData.setData("text/plain", tex);
    if (e.type === "copy") return;
    if (!selection(it.field.state)) act({ type: "selectAll" });   // 没选 = 剪整条，和正文里剪整行一样
    act({ type: "cut" });
  }
  /** 按着 Shift 粘贴：外面加一对括号。 */
  let braced = false;
  function copy(): string {
    if (!now) return "";
    const part = now.field.dispatch({ type: "copy" }).clip, tex = part ?? texOf(now.field.state), all = part === undefined || part === texOf(now.field.state), mark = all && now.source.display ? "$$" : "$";
    return tex && mark + tex + mark;
  }
  function paste(text: string, inBrackets = false): boolean {
    let tex = text.trim();
    for (const form of WRAPPED) { const inner = form.exec(tex)?.[1]; if (inner != null) { tex = inner; break; } }
    tex = tex.replace(/\s*[\r\n]+\s*/g, " ").trim();
    return !!tex && act({ type: "insert", tex: inBrackets ? bracketed(tex) : tex })?.did === "text";
  }

  const desk: FormulaDesk = {
    enable(next) { if (next === on) return; if (!next) close(); on = next; version++; d.refresh(); land(); },
    state: () => now?.field.state ?? null,
    async insert(display) {
      if (gone) return false;
      const was = d.view().state.doc;
      if (on && !d.tools().math) await d.loadMath();
      if (gone) return false;
      const view = d.view(), { state } = view, { main } = state.selection;
      if (!on || now || state.doc !== was || !d.tools().math || state.readOnly || d.busy()) return false;   // 等引擎的时候换了稿、改了字：不往里插
      const m = blankSource(state.sliceDoc(0, main.from) + state.sliceDoc(main.to), main.from, display);
      if (!m) return false;
      if (!main.empty) view.dispatch({ changes: { from: main.from, to: main.to }, selection: { anchor: main.from }, annotations: isolateHistory.of("full"), userEvent: "delete.selection" });
      return sitDown(m, "end", true);
    },
    enter() {
      if (now) return true;
      const { state } = d.view(), at = state.selection.main.head, s = find(state, ({ whole }) => whole.from <= at && at <= whole.to);
      return !!s && enter(s, at <= s.from ? "start" : "end");
    },
    leave: () => { act({ type: "leave" }); },
    source() {
      const it = now, view = d.view(), { state } = view;
      if (!it || empty(it)) return false;
      view.focus();   // 光标得先在稿纸里，露着的那一条才留得住
      const { from } = it.source, tex = texOf(it.field.state), text = state.doc.toString(), s = [...formulas(d.compiled(state).spans)].find((f) => f.from === from), body = s?.box.body ?? [];
      const start = body.length === 1 ? text.indexOf(tex, body[0]!.from) : -1, inside = start >= 0 && it.field.state.tex === tex ? start + it.field.state.caret.at : body[0]?.from ?? from;
      view.dispatch({ selection: { anchor: inside }, effects: [sit.of(null), bareAt.of(from)], scrollIntoView: true, userEvent: "select" });
      return true;
    },
    act, copy, paste: (text) => paste(text),
    typing: (text, wrong) => now?.field.typing(text, wrong),
    undo: () => undo(d.view()),
    redo: () => redo(d.view()),
  };

  // ── 从正文走进来 ──

  /** 光标挨着公式：行内的看紧挨着的，独占一行的看上一行、下一行。 */
  const step = (back: boolean, erase: boolean) => (view: EditorView): boolean => {
    const { state } = view, { main } = state.selection, at = main.head;
    if (!on || !main.empty || state.readOnly) return false;
    const where = back ? "end" : "start", near = find(state, ({ s }) => !s.box.block && (back ? s.to : s.from) === at);
    if (near) return enter(near, where);
    const line = state.doc.lineAt(at), number = line.number + (back ? -1 : 1);
    if (at !== (back ? line.from : line.to) || number < 1 || number > state.doc.lines) return false;
    const block = blockAt(state, state.doc.line(number).from);
    if (!block) return false;
    if (erase && !line.length) {   // 夹在中间的空行：先把它删掉
      view.dispatch({ changes: back ? { from: line.from - 1, to: line.from } : { from: line.to, to: line.to + 1 }, effects: swept.of(null), userEvent: "delete" });
      const again = blockAt(view.state, back ? line.from - 1 : line.from);
      return !again || enter(again, where) || true;
    }
    return enter(block, where);
  };
  const keys: KeyBinding[] = [
    { key: "ArrowLeft", run: step(true, false) }, { key: "ArrowRight", run: step(false, false) },
    { key: "Backspace", run: step(true, true) }, { key: "Delete", run: step(false, true) },
  ];

  const extension: Extension = [
    seat,
    invertedEffects.of((tr) => tr.effects.flatMap((e) => (e.is(turned) ? [turned.of({ from: e.value.from, before: e.value.after, after: e.value.before })] : []))),
    EditorView.atomicRanges.of(solid),
    Prec.lowest(EditorView.updateListener.of(updated)),   // 排在报改动的那一个后面：它把这一下报出去了，这里才接着动
  ];

  for (const type of CLIPS) doc.addEventListener(type, clip, true);
  return {
    desk, extension, keys, can, land, close, shut,
    seat(state) { const at = state.field(seat); return at && now ? { ...at, block: now.source.block, widget: now.widget } : null; },
    version: () => version,
    press(e, ink, at) {
      const s = find(d.view().state, ({ s, whole }) => (s.box.block ? whole.from <= at && at <= whole.to : s.from <= at && at < s.to));
      if (s && d.hold()) return true;
      const { left, top } = corner(ink);
      if (!s || !enter(s, { x: e.clientX, y: e.clientY, was: { left, top, scroll: ink.scrollLeft } })) return false;
      drag(e);
      return true;
    },
    meet(block, forward) {
      const view = d.view(), s = blockAt(view.state, block.from), { main } = view.state.selection;
      const x = main.goalColumn != null ? view.contentDOM.getBoundingClientRect().left + main.goalColumn : view.coordsAtPos(main.head, main.assoc || 1)?.left ?? 0;
      return !!s && enter(s, { x, edge: forward ? "top" : "bottom" });
    },
    field: () => now?.field ?? null,
    focus: () => { now?.field.el.focus({ preventScroll: true }); return !!now; },
    destroy() { gone = true; shut(false); for (const type of CLIPS) doc.removeEventListener(type, clip, true); },
  };

  /** 鼠标按着没松就接着拖：选到那里。编辑面是这一下才换上的，它自己没见到按下。 */
  function drag(first: MouseEvent): void {
    const it = now, win = doc.defaultView!, end = new AbortController(), stop = (): void => end.abort();
    let far = false;
    win.addEventListener("pointermove", (e) => {
      if (now !== it || e.pointerType !== "mouse" || !(e.buttons & 1)) { stop(); return; }
      far ||= Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) > 2;
      if (far) it!.field.place(e.clientX, e.clientY, true);
    }, { signal: end.signal });
    for (const type of ["pointerup", "pointercancel", "blur"]) win.addEventListener(type, stop, { signal: end.signal });
  }
}
