// 没锁的 Markdown 页「所见即所得」的编辑面：CodeMirror 6 接输入，画法和锁着的成品同一份（view.ts）。created 2026-12-24 by Claude Code（会话 wxhw-md7）
//   设计 = ai-docs/workorders/markdown-epoch.md「真相只有正文框」和第 7 刀。住在 dist/markdown-view-<hash>.mjs 里，主包只准 import type；和正文框之间的来回在 view-host.ts。
//   · 真相是正文框里的字。这里每改一次就报一截（hooks.onChange），由那边写回正文框；这里的字只是同一份字的另一个样子。
//   · 光标在哪个东西里，那个东西露原文；没在写（焦点不在这里）全收起来。样子和行为照 CodeMirror 生态的惯例（Obsidian 的实时预览、Overleaf 的可视化编辑）。
//   · 按着鼠标、正在组字的时候不换样子，只让已经画好的跟着字挪位：在手指、输入法底下改 DOM，选区会跳、组字会断。松开了、上屏了再画。
//   · 打字的另外几路（内置输入法、软键盘、语音退格、打字时规整标点）经 field 进来：它是 src/input/field.ts 那个接口的一份实现，主包登记（view-host.ts）。
//   · 公式在排好的样子上直接改（缺省关着）：edit-formula.ts。那时焦点在公式里，这边当成没在写。
//   · 滚动不归它：滚的是外面那张纸，要滚的时候叫 hooks.onFollow，由 app 那一处定滚到哪。
import { Annotation, Compartment, EditorSelection, EditorState, StateEffect, StateField, type Extension, type SelectionRange, type Text } from "@codemirror/state";
import { Decoration, EditorView, keymap, runScopeHandlers, type DecorationSet, type KeyBinding, type ViewUpdate } from "@codemirror/view";
import { deleteCharBackwardStrict, history, isolateHistory, redo, standardKeymap, undo } from "@codemirror/commands";
import { diffEdit } from "../adv/paragraphs.ts";
import type { Field } from "../input/field.ts";
import { EDITABLE_ATTRS } from "../no-browser-assist.ts";
import { compile, type Compiled, type Range, type Span } from "./compile.ts";
import { bareAt, carried, createFormulaDesk, fromDesk, type FormulaDesk } from "./edit-formula.ts";
import { Fitter } from "./fit.ts";
import { createMathPreview, type MathPreview } from "./math-preview.ts";
import { backspace, indent, leftBehind, newline, outdent, withLeftBehind, type KeyEdit } from "./indent.ts";
import { textStart as startOf } from "./lead.ts";
import { Rows, decorate, geometry, hasMath, type FinishedPage, type Layout, type Places, type Reveal, type Seat, type Tools, type ViewDeps } from "./view.ts";

/** 选区：从哪选到哪（head = 光标）。 */
export interface Caret { anchor: number; head: number }
/** 一截改动：全文第 at 个字起，去掉 del 个字，换成 ins。before = 改之前的全文。 */
export interface Splice { at: number; del: number; ins: string; before: string }
export interface EditHooks {
  /** 人在这里改了字、或者挪了光标。edit = null：只挪了光标。 */
  onChange(edit: Splice | null, caret: Caret): void;
  /** 光标那一行该露在屏上。 */
  onFollow(): void;
  /** 公式预览最高能到多少（px）。 */
  room(): number;
  /** 公式开始在排好的样子上改了：给输入管线的那一面；改完了 = null。叫的时候还没给焦点。 */
  onFormula(face: Field | null): void;
  /** 内置输入法里还有没选完的拼音：点公式先不进去，这一下什么都不动。 */
  holdFormula(): boolean;
  /** 点了一张能打开的图（PageImage.open）。光标没动。 */
  onPicture(page: string): void;
  /** 给读屏的名字。 */
  label: string;
}
export interface EditingPage extends FinishedPage {
  /** 给输入管线的那一面。一直是同一个。 */
  field: Field;
  formula: FormulaDesk;
  /** 换成另一份字：换页、云端换过、重载。撤销清掉。 */
  reset(text: string, caret: Caret): void;
  /** 同一份字被别处改了一截（规整标点、拖进来的字）：跟上，能撤销。 */
  adopt(text: string, caret: Caret): void;
  select(caret: Caret): void;
  /** 光标放到屏幕上这一点（视口坐标）最近的字后面。 */
  selectAt(x: number, y: number): void;
  /** 暂时不收字（云端快进、换稿途中）。 */
  freeze(on: boolean): void;
  /** 纸的尺寸变了（字号、行宽、上下对行、字体到了）：照新的尺寸重画，字、选区、撤销都不动。 */
  renew(layout: Layout): void;
  /** 光标那一行的上下沿（视口坐标）；公式预览露着时 below = 它的下沿。 */
  caretRow(): { top: number; bottom: number; below: number | null } | null;
  /** 光标在代码块里（围栏那两行不算）：围栏上写的语言，这种语言的全部代码连在一起，光标在它里面的第几个字。same = 两个名字是不是同一种语言。不在 = null。 */
  code(same: (a: string, b: string) => boolean): { lang: string; text: string; at: number } | null;
}

/** 组字上屏之后等这么久再换样子：CodeMirror 自己要用 50 ms 收尾。 */
const COMPOSED_MS = 60;
/** 停手这么久才看一眼公式预览（和源码模式一样）。 */
const SETTLE_MS = 60;
/** 公式引擎没取到，隔这么久才再试（断着网时别每打一个字都去取）。 */
const RETRY_MS = 15000;

// 安卓的 Chrome 上 CodeMirror 缺省走 EditContext：组字的事件不到页面上来，不带按键的上屏字也不发 beforeinput，输入管线接不住。
//   关掉它，各平台走同一条路（普通的 contenteditable，CodeMirror 自己留的开关）。
(EditorView as unknown as { EDIT_CONTEXT: boolean }).EDIT_CONTEXT = false;

const external = Annotation.define<boolean>();
/** 样子可能该变了（焦点、松手、公式引擎到了、尺寸变了）：对一遍，没变就不动。 */
const look = StateEffect.define<null>();

interface Asked extends Range { enters: boolean; answer: boolean }
/** 现在画着的样子，和它是照什么画的。 */
interface Drawing {
  doc: Text; source: string; compiled: Compiled; tools: Tools; layout: Layout; asked: Asked[]; deco: DecorationSet; blocks: Range[];
  /** 正在排好的样子上改的那一条；哪些公式能那样改，第几版。 */
  seat: Seat | null; version: number;
  /** 能那样改、但是现在露着原文的那一条（起点）：人要手工修，或者正在手写它。光标离开就没了。 */
  bare: number | null;
  /** 按着鼠标、组字的时候改过字，还没重画。 */
  typed: boolean;
}

/** 把一页开成能写的，画进 host。read = 现在的字和选区（等公式引擎的那一下里还可能在变，所以装上去的那一刻才读）。等的时候用不着了（stale）返回 null。 */
export async function openEditing(host: HTMLElement, read: () => { text: string; caret: Caret }, deps: ViewDeps, first: Layout, hooks: EditHooks, stale: () => boolean): Promise<EditingPage | null> {
  const math = hasMath(compile(read().text).spans) ? await deps.loadMath() : null;
  if (stale()) return null;

  const doc = host.ownerDocument, win = doc.defaultView!;
  let layout = first, rows = first.rows ? new Rows(first, first.rows) : null, asked4math = math != null;
  const fitter = new Fitter();
  let tools: Tools = { math, deps, rows, fitter, editing: true, settled: () => view.requestMeasure() };
  let focused = false, pressed = false, composing = false, gone = false, frozen = false;
  const timers = { composed: 0, preview: 0 };

  // ── 样子 ──

  const points = (state: EditorState): number[] => { const { anchor, head } = state.selection.main; return focused ? [anchor, head] : []; };
  const answer = (at: readonly number[], r: Range, enters: boolean): boolean => at.some((p) => p >= r.from && (enters ? p < r.to : p <= r.to));
  /** 哪一条公式露原文。was = 本来露着的，asked = 刚说要露的，typed = 人刚在正文里改过字（光标落在公式里 = 正在手写它）。 */
  function bareIn(state: EditorState, spans: readonly Span[], was: number | null, asked: boolean, typed: boolean): number | null {
    const at = points(state), touched = (s: Span, inside: boolean): boolean => {
      const block = s.kind === "box" && s.box.type === "math" && s.box.block, from = block ? state.doc.lineAt(s.from).from : s.from, to = block ? state.doc.lineAt(s.to).to : s.to;
      return at.some((p) => (inside && !block ? p > from && p < to : p >= from && p <= to));
    };
    const old = was === null ? undefined : spans.find((s) => s.from === was && desk.can(s));
    if (old && (asked || touched(old, false))) return old.from;
    return typed ? spans.find((s) => touched(s, true) && desk.can(s))?.from ?? null : null;
  }
  function draw(state: EditorState, before: Drawing | null, was: number | null = null, bareAsked = false, typed = false): Drawing {
    const same = before?.doc === state.doc, source = same ? before!.source : state.doc.toString(), compiled = same ? before!.compiled : compile(source);
    const at = points(state), asked: Asked[] = [], ask = (enters: boolean) => (r: Range): boolean => { const it = { from: r.from, to: r.to, enters, answer: answer(at, r, enters) }; asked.push(it); return it.answer; };
    const seat = desk.seat(state), bare = bareIn(state, compiled.spans, was, bareAsked, typed);
    const reveal: Reveal = { touches: ask(false), enters: ask(true), sealed: (s) => s.from !== bare && desk.can(s) }, places: Places = { blocks: [] };
    const deco = Decoration.set(decorate({ source, tools }, compiled, layout, reveal, places, seat), true);
    return { doc: state.doc, source, compiled, tools, layout, asked, deco, blocks: places.blocks, seat, version: desk.version(), bare, typed: false };
  }
  const sameSeat = (a: Seat | null, b: Seat | null): boolean => a?.widget === b?.widget && a?.from === b?.from && a?.empty === b?.empty;
  const drawing = StateField.define<Drawing>({
    create: (state) => draw(state, null),
    update: (now, tr) => {
      const typed = now.typed || (tr.docChanged && !tr.annotation(external) && !fromDesk(tr.effects));
      let bare = now.bare === null ? null : tr.changes.mapPos(now.bare, 1), asked = false;
      for (const e of tr.effects) if (e.is(bareAt)) { bare = e.value; asked = true; }
      if (pressed || composing) return tr.docChanged ? { ...now, deco: now.deco.map(tr.changes), bare, typed } : now;   // doc 没跟着换，松手之后就认得出要重画
      if (now.doc === tr.state.doc && now.tools === tools && now.layout === layout && now.version === desk.version() && sameSeat(now.seat, desk.seat(tr.state)) && bareIn(tr.state, now.compiled.spans, bare, asked, typed) === now.bare) {
        const at = points(tr.state);
        if (now.asked.every((it) => answer(at, it, it.enters) === it.answer)) return now;
      }
      return draw(tr.state, now, bare, asked, typed);
    },
    provide: (field) => EditorView.decorations.from(field, (d) => d.deco),
  });
  const refresh = (): void => { if (gone) return; view.dispatch({ effects: look.of(null) }); desk.land(); };
  /** 现在的编译结果：按着鼠标、组字时画着的那份是旧的。 */
  const compiledNow = (state: EditorState): Compiled => { const d = state.field(drawing); return d.doc === state.doc ? d.compiled : compile(state.doc.toString()); };

  /** 从 lineStart 开始的那一行，行首的空白、- 、> 、任务的方框后面，字从哪开始。 */
  const textStart = (state: EditorState, lineStart: number): number => startOf(state.doc.toString(), compiledNow(state), lineStart);
  const desk = createFormulaDesk(doc, {
    view: () => view, tools: () => tools, layout: () => layout, compiled: compiledNow, textStart,
    loadMath: () => loadMath(),
    bare: (state) => state.field(drawing).bare,
    busy: () => pressed || composing || frozen, hold: hooks.holdFormula,
    refresh, follow: () => follow(), strike: (key) => strike(key), onFormula: hooks.onFormula,
  });

  // ── 键 ──

  /** 程序补出来、人还没打字的那一行空白的开头。那一行动过、撤销过就不算了。 */
  const blankLine = StateField.define<number | null>({
    create: () => null,
    update: (at, tr) => {
      const made = tr.annotation(carried);
      if (made !== undefined) return made;
      if (at === null || !tr.docChanged) return at;
      if (tr.isUserEvent("undo") || tr.isUserEvent("redo")) return null;
      const next = tr.changes.mapPos(at, 1), line = tr.newDoc.lineAt(next);
      return line.from === next && line.text === tr.startState.doc.lineAt(at).text ? next : null;
    },
  });
  /** 人离开那行空白、在别处改字了：同一步里删掉它。组着字的时候不动别的行，等下一次；带着位置的改动（公式）也等下一次。 */
  const tidy = EditorState.transactionFilter.of((tr) => {
    const at = tr.startState.field(blankLine);
    if (at === null || !tr.docChanged || composing || tr.effects.length || tr.annotation(external) || tr.annotation(carried) !== undefined || tr.isUserEvent("undo") || tr.isUserEvent("redo")) return tr;
    let from = Infinity, to = 0, end = 0;
    tr.changes.iterChangedRanges((fromA, toA, _fromB, toB) => { from = Math.min(from, fromA); to = toA; end = toB; });
    const gone = leftBehind(tr.startState.doc.toString(), at, { from, to, insert: tr.newDoc.sliceString(from, end) });
    return gone ? [tr, { changes: { from: tr.changes.mapPos(gone.from, 1), to: tr.changes.mapPos(gone.to, -1) }, sequential: true }] : tr;
  });
  /** 回车、退格、Tab、Shift+Tab：规则在 indent.ts，每按一次是撤销的一步。它说不归它 = otherwise。 */
  const keyed = (key: (source: string, from: number, to: number) => KeyEdit | null, otherwise: (v: EditorView) => boolean = () => true) => (v: EditorView): boolean => {
    if (v.state.readOnly) return true;
    const { main } = v.state.selection, source = v.state.doc.toString(), edit = key(source, main.from, main.to);
    if (!edit) return otherwise(v);
    const { from, to, insert, start, end, blank } = withLeftBehind(source, v.state.field(blankLine), edit);
    v.dispatch({ changes: { from, to, insert }, selection: main.head < main.anchor ? { anchor: end, head: start } : { anchor: start, head: end }, annotations: [carried.of(blank), isolateHistory.of("full")], scrollIntoView: true, userEvent: "input" });
    return true;
  };
  const enter = keyed(newline), erase = keyed(backspace, deleteCharBackwardStrict);
  const go = (v: EditorView, main: SelectionRange, head: number, extend: boolean): true => { v.dispatch({ selection: EditorSelection.single(extend ? main.anchor : head, head), scrollIntoView: true, userEvent: "select" }); return true; };
  /** 上下走：收起来的公式块、表格，CodeMirror 会整个跨过去；这里停进去，它就露出原文。 */
  const vertical = (forward: boolean, extend: boolean) => (v: EditorView): boolean => {
    const { main } = v.state.selection;
    if (!extend && !main.empty) return false;
    const next = v.moveVertically(main, forward).head, { blocks } = v.state.field(drawing);
    const hit = forward ? blocks.find((b) => b.from > main.head && b.from <= next) : blocks.filter((b) => b.to < main.head && b.to >= next).pop();
    if (!hit) return false;
    return (!extend && desk.meet(hit, forward)) || go(v, main, forward ? hit.from : v.state.doc.lineAt(hit.to).from, extend);
  };
  /** Home：先到字的开头（空白、- 、> 后面），再按一次到这一行最前面。 */
  const home = (extend: boolean) => (v: EditorView): boolean => {
    const { main } = v.state.selection, line = v.state.doc.lineAt(main.head), start = textStart(v.state, line.from);
    if (start === line.from || main.head === line.from) return false;
    if (main.head === start) return go(v, main, line.from, extend);
    const landed = v.moveToLineBoundary(main, false).head;
    return landed <= start ? go(v, main, start, extend) : false;   // 折行的后几行照常走
  };
  const keys: KeyBinding[] = [
    ...desk.keys,
    { key: "Enter", run: enter, shift: enter },
    { key: "Backspace", run: erase, shift: erase },
    { key: "Tab", run: keyed(indent), shift: keyed(outdent) },
    { key: "ArrowUp", run: vertical(false, false), shift: vertical(false, true) },
    { key: "ArrowDown", run: vertical(true, false), shift: vertical(true, true) },
    { key: "Home", run: home(false), shift: home(true) },
    { key: "Mod-z", run: undo, preventDefault: true },
    { key: "Mod-Shift-z", run: redo, preventDefault: true },
    { key: "Mod-y", run: redo, preventDefault: true },
    ...standardKeymap,
  ];

  // ── 鼠标、手指 ──

  let before: EditorSelection | null = null;   // 按下去之前的选区：点开链接不挪光标
  const anchorOf = (e: Event): HTMLAnchorElement | null => (e.target as Element).closest?.<HTMLAnchorElement>("a.md-link[href]") ?? null;
  const pictureOf = (e: MouseEvent): string | null => (e.button || e.shiftKey || anchorOf(e) ? null : (e.target as Element).closest<HTMLElement>("[data-open]")?.dataset.open ?? null);   // Shift+点照旧选字
  function press(e: MouseEvent, v: EditorView): boolean {
    before = v.state.selection;
    if (e.button !== 0) return false;
    const target = e.target as Element, check = target.closest<HTMLElement>(".md-check"), block = target.closest<HTMLElement>(".md-block");
    if (check) {   // 任务的方框：勾上、去掉，光标不动
      e.preventDefault();
      const line = v.state.doc.lineAt(v.posAtDOM(check)), box = compiledNow(v.state).spans.find((s) => s.from >= line.from && s.to <= line.to && s.kind === "box" && s.box.type === "check");
      if (box?.kind === "box" && box.box.type === "check" && !v.state.readOnly) v.dispatch({ changes: { from: box.from + 1, to: box.from + 2, insert: box.box.done ? " " : "x" }, userEvent: "input" });
      return true;
    }
    if (pictureOf(e)) { e.preventDefault(); return true; }
    const ink = target.closest<HTMLElement>(".md-math, .md-math-block");
    if (ink && !e.shiftKey && !anchorOf(e) && !target.closest(".md-table")) {   // 排好的公式：点哪改哪
      const held = pressed;   // 触屏的 mousedown 在松手之后才来：没按着就别记成按着，不然画面冻到下一次点
      pressed = false;
      if (desk.press(e, ink, v.posAtDOM(block ?? ink))) { e.preventDefault(); return true; }
      pressed = held;
    }
    if (!block || e.shiftKey || anchorOf(e) || target.closest(".md-picture")) return false;
    e.preventDefault();   // 整块换掉的公式、表格：里面的字不是原文，落在哪由格子上记着的位置定
    const at = v.posAtDOM(block) + Number(target.closest<HTMLElement>("[data-at]")?.dataset.at ?? 0);
    pressed = false;
    v.focus(); v.dispatch({ selection: { anchor: Math.min(at, v.state.doc.length) }, userEvent: "select.pointer" });
    return true;
  }
  function open(e: MouseEvent, v: EditorView): boolean {
    const link = anchorOf(e), picture = pictureOf(e);
    if (picture) { e.preventDefault(); hooks.onPicture(picture); return true; }
    if (!link) return false;
    e.preventDefault();
    if (e.button !== 0 || !v.state.selection.main.empty) return true;   // 拖着选了字，不算点
    if (before) v.dispatch({ selection: before });
    win.open(link.href, "_blank", "noopener,noreferrer");
    return true;
  }
  const down = (): void => { pressed = true; };
  const up = (): void => { if (pressed) setTimeout(() => { pressed = false; refresh(); }, 0); };   // 等这一下的 click 过完
  const composed = (): void => { clearTimeout(timers.composed); timers.composed = win.setTimeout(() => { composing = false; refresh(); later(); }, COMPOSED_MS); };

  // ── 输入管线那一面 ──

  let quiet = false;   // 点进来不叫出系统的软键盘
  /** 软键盘上的退格、回车、缩进、左右 = 按了实体键：走同一份键位。 */
  const strike = (key: string, shiftKey = false): void => { runScopeHandlers(view, new KeyboardEvent("keydown", { key, shiftKey, cancelable: true }), "editor"); };
  const range = (): [number, number] => { const { from, to } = view.state.selection.main; return [from, to]; };
  const replace = (from: number, to: number, insert: string): void => {
    if (view.state.readOnly) return;
    view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, scrollIntoView: true, userEvent: insert ? "input.type" : "delete" });
  };
  /** 上屏的字 CodeMirror 要等一下才从 DOM 里读进来（安卓上等一帧）：读到了才叫；几帧还对不上就算了。 */
  function composedText(text: string, then: (from: number, to: number) => void, tries = 4): void {
    win.setTimeout(() => {
      if (gone) return;
      const { empty, head } = view.state.selection.main, from = head - text.length;
      if (empty && from >= 0 && view.state.sliceDoc(from, head) === text) then(from, head);
      else if (tries > 1) win.requestAnimationFrame(() => composedText(text, then, tries - 1));
    }, 0);
  }

  // ── 报出去 ──

  let following = false;
  /** CodeMirror 叫滚的时候自己还在更新，这时不许量：等它收完再说（同一帧，上屏之前）。 */
  function follow(): void { if (following) return; following = true; queueMicrotask(() => { following = false; if (!gone) hooks.onFollow(); }); }

  function changed(u: ViewUpdate): void {
    if (u.geometryChanged || u.docChanged || u.selectionSet) later();
    if (!u.docChanged && !u.selectionSet) return;
    if (u.docChanged && !asked4math && hasMath(compiledNow(u.state).spans)) void loadMath();
    if (u.transactions.every((tr) => tr.annotation(external))) return;
    const { anchor, head } = u.state.selection.main;
    let edit: Splice | null = null;
    if (u.docChanged) {
      let from = Infinity, to = 0, end = 0;
      u.changes.iterChangedRanges((fromA, toA, _fromB, toB) => { from = Math.min(from, fromA); to = toA; end = toB; });   // 一次改了几处（撤销、替换）就并成一截；改动的头在新旧两份里是同一个位置
      edit = { at: from, del: to - from, ins: u.state.doc.sliceString(from, end), before: u.startState.doc.toString() };
    }
    hooks.onChange(edit, { anchor, head });
  }
  let loading: Promise<void> | null = null;
  function loadMath(): Promise<void> {
    asked4math = true;
    return loading ??= (async () => {
      const engine = await deps.loadMath();
      loading = null;
      if (gone) return;
      if (!engine) { win.setTimeout(() => { asked4math = false; }, RETRY_MS); return; }   // 没取到：露着原文，过一会儿再改字才再试
      tools = { ...tools, math: engine }; preview = null; refresh(); later();
    })();
  }

  // ── 公式预览：贴在公式下面 ──

  let preview: MathPreview | null = null, shownAt = -1;
  const card = doc.createElement("div");
  card.className = "math-preview is-under"; card.hidden = true;
  function later(): void { clearTimeout(timers.preview); timers.preview = win.setTimeout(peek, SETTLE_MS); }
  function peek(): void {
    if (gone || composing || pressed) return;
    const { main } = view.state.selection, d = view.state.field(drawing);
    const shut = d.compiled.spans.some((s) => s.from <= main.to && s.to >= main.from && s.from !== d.bare && desk.can(s));   // 挨着的那一条没露原文，它自己就是排好的样子
    if (!focused || !tools.math || shut) { preview?.hide(); shownAt = -1; return; }
    preview ??= createMathPreview(card, { math: tools.math, mathError: deps.mathError, room: hooks.room, onGrown: () => { place(); follow(); } });
    const inside = main.empty && d.compiled.spans.some((s) => s.kind === "box" && s.box.type === "math" && s.from === main.head) ? 1 : 0;   // 停在公式最前面也算：这时它已经露着原文了
    const here = preview.update(d.source, main.from + inside, main.to + inside, d.compiled);
    shownAt = here ? here.to : -1;
    if (here) place(here.from);
  }
  let startAt = 0;
  function place(from = startAt): void {
    startAt = from;
    if (shownAt < 0 || card.hidden) return;
    const box = host.getBoundingClientRect(), last = view.coordsAtPos(shownAt, -1), head = view.coordsAtPos(from, 1);
    if (!last || !head) return;
    card.style.top = `${(last.top + last.bottom) / 2 + layout.lineHeight / 2 - box.top + 2}px`;
    card.style.left = `${Math.max(0, Math.min(head.left - box.left, host.clientWidth - card.offsetWidth))}px`;
  }

  // ── 开起来 ──

  const readOnly = new Compartment();
  const clamp = (n: number, text: string): number => Math.max(0, Math.min(n, text.length));
  const extensions = (): Extension => [
    EditorState.lineSeparator.of("\n"),   // 编译只认 \n；CodeMirror 缺省还认 \r，两边的位置会对不上
    readOnly.of(EditorState.readOnly.of(frozen)),
    history(), keymap.of(keys), EditorView.lineWrapping, drawing, blankLine, tidy,
    EditorView.contentAttributes.of(() => ({ ...EDITABLE_ATTRS, "aria-label": hooks.label, ...(quiet ? { inputmode: "none" } : {}) })),
    EditorView.clipboardInputFilter.of((text) => text.replace(/\r\n?/g, "\n")),
    EditorView.scrollHandler.of(() => { follow(); return true; }),
    EditorView.updateListener.of(changed), desk.extension,
    EditorView.domEventHandlers({
      pointerdown: down, mousedown: press, click: open,
      auxclick: (e) => !!anchorOf(e),
      focus: () => { focused = true; refresh(); later(); },
      blur: () => { setTimeout(() => { if (gone || doc.activeElement === view.contentDOM) return; focused = false; refresh(); later(); }, 0); },   // 整个窗口失焦时 activeElement 还是它：样子不动
      compositionstart: () => { clearTimeout(timers.composed); composing = true; },
      compositionend: composed,
      beforeinput: (e) => { if (!e.inputType.startsWith("format")) return false; e.preventDefault(); return true; },   // 浏览器自带的加粗、斜体：改的是 DOM 不是字
      drop: (e) => !!e.dataTransfer?.files.length,   // 拖进来的文件归 app
    }),
  ];
  const create = (text: string, { anchor, head }: Caret): EditorState => EditorState.create({ doc: text, selection: { anchor: clamp(anchor, text), head: clamp(head, text) }, extensions: extensions() });
  const initial = read();
  host.classList.toggle("md-rows", !!rows);
  const view: EditorView = new EditorView({ parent: host, state: create(initial.text, initial.caret) });
  host.append(card);
  fitter.attach(view); rows?.attach(view);
  for (const type of ["pointerup", "pointercancel", "dragend", "blur"]) win.addEventListener(type, up);
  void doc.fonts?.ready.then(() => { if (!gone) view.requestMeasure(); });   // 公式的字体晚到一步，高度会变
  const { lineTop: _lineTop, ...where } = geometry(view, () => layout);

  return {
    ...where,
    field: {
      el: view.contentDOM, range, replace,
      masked: () => false,
      writable: () => !view.state.readOnly,
      focus: () => view.focus(),
      hideSystemKeyboard: (on) => { if (on !== quiet) { quiet = on; refresh(); } },
      slice: (from, to) => view.state.sliceDoc(from, to),
      insert: (text) => replace(...range(), text),
      backspace: () => strike("Backspace"),
      enter: () => strike("Enter"),
      indent: () => strike("Tab"),
      outdent: () => strike("Tab", true),
      move: (dir) => strike(dir < 0 ? "ArrowLeft" : "ArrowRight"),
      line: (dir) => strike(dir < 0 ? "ArrowUp" : "ArrowDown"),
      composed: composedText,
    },
    formula: desk.desk,
    focus: () => { if (!desk.focus()) view.focus(); },
    reset: (text, caret) => { desk.shut(true); composing = false; preview?.forget(); view.setState(create(text, caret)); later(); desk.land(); if (!asked4math && hasMath(compiledNow(view.state).spans)) void loadMath(); },
    adopt: (text, { anchor, head }) => {
      const edit = diffEdit(view.state.doc.toString(), text);
      view.dispatch({ ...(edit ? { changes: { from: edit.at, to: edit.at + edit.del, insert: edit.ins } } : {}), selection: { anchor: clamp(anchor, text), head: clamp(head, text) }, annotations: [external.of(true), isolateHistory.of("full")] });
    },
    select: ({ anchor, head }) => {
      const { main } = view.state.selection, size = view.state.doc.length;
      if (main.anchor !== anchor || main.head !== head) view.dispatch({ selection: { anchor: Math.min(anchor, size), head: Math.min(head, size) }, annotations: external.of(true) });
    },
    selectAt: (x, y) => { desk.close(); view.dispatch({ selection: { anchor: view.posAtCoords({ x, y }, false) }, userEvent: "select.pointer" }); },
    freeze: (on) => { if (on === frozen) return; if (on) desk.close(); frozen = on; view.dispatch({ effects: readOnly.reconfigure(EditorState.readOnly.of(on)) }); desk.land(); },
    renew: (next) => {
      desk.close();   // 正在改的那一条照旧的尺寸排着：收掉，照新的画
      const old = rows;
      layout = next; rows = next.rows ? new Rows(next, next.rows) : null; tools = { ...tools, rows };
      host.classList.toggle("md-rows", !!rows); rows?.attach(view); refresh(); old?.destroy(); view.requestMeasure();
    },
    code: (same) => {
      const { head } = view.state.selection.main, { lines } = compiledNow(view.state), here = lines.find((l) => head >= l.from && head <= l.to)?.role;
      if (here?.type !== "code" || here.part !== "body") return null;
      let text = "", at = 0;
      for (const l of lines) if (l.role.type === "code" && l.role.part === "body" && same(l.role.lang, here.lang)) { if (head >= l.from && head <= l.to) at = text.length + head - l.from; text += view.state.sliceDoc(l.from, l.to) + "\n"; }
      return { lang: here.lang, text, at };
    },
    caretRow: () => {
      const bar = desk.field()?.caretRect();
      if (bar) { const middle = (bar.top + bar.bottom) / 2, half = Math.max(layout.lineHeight, bar.height) / 2; return { top: middle - half, bottom: middle + half, below: null }; }
      const { main } = view.state.selection, at = view.coordsAtPos(main.head, main.assoc || 1);
      if (!at) return null;
      const middle = (at.top + at.bottom) / 2, half = Math.max(layout.lineHeight, at.bottom - at.top) / 2;
      return { top: middle - half, bottom: middle + half, below: card.hidden ? null : card.getBoundingClientRect().bottom };
    },
    destroy: () => {
      desk.destroy(); gone = true; clearTimeout(timers.composed); clearTimeout(timers.preview); preview?.forget(); card.remove();
      for (const type of ["pointerup", "pointercancel", "dragend", "blur"]) win.removeEventListener(type, up);
      rows?.destroy(); view.destroy();
    },
  };
}
