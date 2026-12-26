// 排好的式子当编辑面：点一下放光标，拖着选一段，动作改原文，马上重新排好。created 2026-12-24 by Claude Code（会话 wxhw-kb2；工单 ai-docs/workorders/keyboard.md 第 2 刀）
//   规矩都在 edit.ts，哪个字归谁在 dress.ts，位置在 measure.ts；这里只有画面和手势。样式在 styles.css「公式编辑面」。
//   打开编辑，字一个都不挪：公式照成品那样排在原来的地方，光标和底色从一个不占地方的锚点画出去。所以先换上编辑面、再拿刚才点的坐标叫 place，落点是准的。
//   不接键盘、不碰剪贴板、不认得稿纸：键面发 dispatch，稿子由 write 写回去（markdown/math-source.ts）。稿纸里的宿主 = markdown/edit-formula.ts。
//   撤销也归宿主（第 4 刀起）：一篇稿子只有一条撤销，这里不另记。宿主记下每次 write 前后的状态，撤的时候用 restore 画回去。
//   接手的条件：原文读得准、KaTeX 画得出、画出来的每个字都认得是哪一项的。差一样 openField 就是 null，调用方用原文改。
//   编辑到一半哪一下会弄得接不了手（粘进来一个 KaTeX 不认得的命令、稿子写不进去），那一下就不做：did = "refused"，状态、画面、稿子都不动。
import { drawMath, type MathEngine } from "../markdown/math-render.ts";
import { dress, matchUp, type Dressed, type Owned } from "./dress.ts";
import { apply, open, selection, texOf, type Action, type Caret, type FormulaState, type Step } from "./edit.ts";
import { forgetGlyphs, measure, type Layout, type Rect } from "./measure.ts";

export interface FieldDeps {
  math: MathEngine;
  /** 用独立公式的大样式。 */
  display: boolean;
  /** 稿子里这条公式该是 tex（没填的空位已经去掉）；next = 写成之后编辑面的状态，这时 field.state 还是写之前的。写不进去 = false。 */
  write(tex: string, next: FormulaState): boolean;
  /** 每次重新排好、装进画面之前叫一次：宿主那边对排好的字还要做的事（行内公式的占位，markdown/view.ts）。只许包一层，不许换掉 KaTeX 的节点。 */
  arrange?(ink: HTMLElement): void;
  /** 装进画面之后、量光标之前：太宽的缩小（markdown/fit.ts）。纸变宽变窄、字体装好也叫。 */
  fit?(): void;
  /** 光标、选区或者字变了，已经画好。 */
  onChange?(): void;
}
export interface FormulaField {
  /** 能拿焦点（tabindex），拿不拿归宿主。 */
  readonly el: HTMLElement;
  readonly state: FormulaState;
  /** 键面的每个键都走这里。"leave" 由调用方接着把光标放回正文；copy / cut 的字在 clip 里。 */
  dispatch(action: Action): Step;
  /** 画成以前的某个状态（宿主的撤销、重做：稿子已经由宿主改好了，这里不写）。画不出 = false，什么都没动。 */
  restore(state: FormulaState): boolean;
  /** 光标放到屏幕上这一点（clientX / clientY）。extend = 从原来的光标选到这里。 */
  place(clientX: number, clientY: number, extend?: boolean): void;
  /** 光标现在在屏幕上哪里。 */
  caretRect(): DOMRect;
  /** 装进页面以后先叫一次，光标才画得出来。换了地方、前面的字变了（行内公式会换个地方折行）也要叫。纸变宽变窄、字体装好会自己来。 */
  refresh(): void;
  /** 光标下面写着正在打的命令名；null = 没有。wrong = 不认得。不进公式。 */
  typing(text: string | null, wrong?: boolean): void;
  /** 不再收手势，光标和底色收掉。排好的字留在原处，由宿主换掉。 */
  destroy(): void;
}

/** 手指动了这么多才算拖。 */
const SLOP = 6;
/** 按下的地方离光标、选区这么近，拖 = 选；再远，长公式就是左右挪着看。 */
const GRAB = 24;

const span = (className: string, parent?: HTMLElement): HTMLElement => { const e = document.createElement("span"); e.className = className; parent?.append(e); return e; };
interface Drawn { dressed: Dressed; ink: HTMLElement; root: Element; units: Owned[] }

export function openField(tex: string, where: "start" | "end" | Caret, deps: FieldDeps): FormulaField | null {
  const opened = open(tex, where);
  if (!opened) return null;
  const el = span(`formula-field${deps.display ? " is-display" : ""}`), anchor = span("formula-anchor", el), under = span("formula-under", anchor), bar = span("formula-caret", anchor);
  const note = span("formula-typing", el); note.hidden = true;
  el.tabIndex = -1;
  let state = opened, layout: Layout | null = null, gone = false;

  /** 画成这样。接不了手 = null，什么都没动。 */
  function typeset(next: FormulaState): Drawn | null {
    const dressed = dress(next);
    if (!dressed) return null;
    const ink = span("formula-ink"), tagged = span("");
    if (drawMath(deps.math, dressed.shown, deps.display, ink) !== null || drawMath(deps.math, dressed.tagged, deps.display, tagged) !== null) return null;
    const root = ink.querySelector(".katex-html"), units = root && matchUp(root, tagged.querySelector(".katex-html")!, dressed.owners);
    if (!root || !units) return null;
    for (const { owner, node } of units) if (owner?.hole) node.classList.add("formula-hole");
    deps.arrange?.(ink);
    return { dressed, ink, root, units };
  }
  const first = typeset(state);
  if (!first) return null;
  let drawn = first;
  el.append(drawn.ink);

  function paint(): void {
    if (gone || !el.isConnected) return;
    const at = layout = measure(drawn.dressed, drawn.units, drawn.root, anchor), { caret } = state, picked = selection(state), line = at.caret(caret);
    under.replaceChildren();
    const patch = (className: string, r: Rect): void => {
      const { style } = span(className, under);
      style.left = `${r.left}px`; style.top = `${r.top}px`; style.width = `${r.right - r.left}px`; style.height = `${r.bottom - r.top}px`;
    };
    if (!deps.display) for (const r of at.whole) patch("formula-ground", r);
    if (picked) for (const r of at.cover(picked)) patch("formula-picked", r);
    else if (caret.row !== drawn.dressed.top.from) patch("formula-row", at.row(caret.row));
    bar.hidden = !!picked;
    bar.style.left = `${line.x}px`; bar.style.top = `${line.top}px`; bar.style.height = `${line.bottom - line.top}px`;
    if (!note.hidden) pin();
  }
  /** 照屏幕上的位置放：独占一行的公式会把伸出去的裁掉。 */
  function pin(): void { const r = bar.getBoundingClientRect(); note.style.left = `${r.left}px`; note.style.top = `${r.bottom + 6}px`; }
  /** 长公式：光标到了边上就挪过来，前后留一点，看得见接着是什么。 */
  function reveal(): void {
    if (!layout || el.scrollWidth <= el.clientWidth) return;
    const room = Math.min(40, el.clientWidth / 4), left = anchor.offsetLeft + layout.caret(state.caret).x;
    if (left < el.scrollLeft + room) el.scrollLeft = left - room;
    else if (left > el.scrollLeft + el.clientWidth - room) el.scrollLeft = left - el.clientWidth + room;
  }

  /** 换成 next。画不出、写不进去 = false。write = 连稿子一起改。 */
  function become(next: FormulaState, write: boolean): boolean {
    const d = next.tex === state.tex && String(next.holes) === String(state.holes) ? drawn : typeset(next);
    if (!d) return false;
    const after = texOf(next);
    if (write && after !== texOf(state) && !deps.write(after, next)) return false;
    state = next;
    if (d !== drawn) { drawn.ink.replaceWith(d.ink); drawn = d; deps.fit?.(); }
    paint();
    reveal();
    deps.onChange?.();
    return true;
  }
  function dispatch(action: Action): Step {
    const step = apply(state, action);
    if (step.state === state) return step;
    return become(step.state, true) ? step : { state, did: "refused" };
  }

  function place(clientX: number, clientY: number, extend = false): void {
    if (!layout) paint();
    if (!layout) return;
    const r = anchor.getBoundingClientRect();
    dispatch({ type: "place", caret: layout.hit(clientX - r.left, clientY - r.top), extend });
  }

  // ── 手势 ──
  //   鼠标：按下就放光标，拖着选；Shift 点一下 = 选到这里。
  //   手指：抬起来才放（按下可能是要滚页面）。拖着选；长公式露不全的时候，离光标远的地方拖 = 左右挪。上下滑归页面。
  let press: { id: number; x: number; y: number; touch: boolean; mode: "tap" | "select" | "pan"; scroll: number } | null = null;
  /** 按在光标、选区上（或者紧挨着）。 */
  const grabs = (x: number, y: number): boolean => {
    if (!layout) return false;
    const r = anchor.getBoundingClientRect(), picked = selection(state), c = layout.caret(state.caret);
    return (picked ? layout.cover(picked) : [{ left: c.x, right: c.x, top: c.top, bottom: c.bottom }])
      .some((s) => x >= r.left + s.left - GRAB && x <= r.left + s.right + GRAB && y >= r.top + s.top - GRAB && y <= r.top + s.bottom + GRAB);
  };
  const ears = new AbortController(), on = <K extends keyof HTMLElementEventMap>(type: K, then: (e: HTMLElementEventMap[K]) => void): void => el.addEventListener(type, then, { signal: ears.signal });
  on("pointerdown", (e) => {
    if (press || (e.pointerType === "mouse" && e.button !== 0)) return;
    const touch = e.pointerType !== "mouse";
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, touch, mode: "tap", scroll: el.scrollLeft };
    el.setPointerCapture(e.pointerId);
    if (!touch) place(e.clientX, e.clientY, e.shiftKey);
  });
  on("pointermove", (e) => {
    if (e.pointerId !== press?.id) return;
    if (press.mode === "tap") {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < (press.touch ? SLOP : 2)) return;
      press.mode = press.touch && el.scrollWidth > el.clientWidth && !grabs(press.x, press.y) ? "pan" : "select";
      if (press.mode === "select" && press.touch) place(press.x, press.y);
    }
    if (press.mode === "pan") el.scrollLeft = press.scroll + press.x - e.clientX;
    else place(e.clientX, e.clientY, true);
  });
  on("pointerup", (e) => {
    if (e.pointerId !== press?.id) return;
    if (press.touch && press.mode === "tap") place(e.clientX, e.clientY, e.shiftKey);
    press = null;
  });
  on("pointercancel", (e) => { if (e.pointerId === press?.id) press = null; });   // 页面滚走了
  on("mousedown", (e) => e.preventDefault());   // 不抢焦点：键盘还开着

  const resized = new ResizeObserver(() => { deps.fit?.(); paint(); }), loaded = (): void => { forgetGlyphs(); deps.fit?.(); paint(); };
  document.fonts.addEventListener("loadingdone", loaded);
  return {
    el, dispatch, place,
    get state() { return state; },
    restore: (to) => become(to, false),
    caretRect: () => { if (!layout) paint(); return bar.getBoundingClientRect(); },
    refresh: () => { resized.disconnect(); if (el.parentElement) resized.observe(el.parentElement); deps.fit?.(); paint(); reveal(); },
    typing: (text, wrong = false) => { note.hidden = text === null; note.textContent = text ?? ""; note.classList.toggle("is-wrong", wrong); if (text !== null) pin(); },
    destroy: () => { gone = true; note.hidden = true; ears.abort(); resized.disconnect(); document.fonts.removeEventListener("loadingdone", loaded); under.replaceChildren(); bar.hidden = true; },
  };
}
