// 公式编辑面的探针页：一段 Markdown 原文，其中一条公式换成编辑面，别的字照原文摆着。created 2026-12-24 by Claude Code（会话 wxhw-kb2；工单 keyboard 第 2 刀）
//   只给 formula-edit.mjs 用，不进 app，也不是给人用的编辑器。
import { stops, selection, texOf, type Action, type Caret, type FormulaState } from "../../src/formula/edit.ts";
import { openField, type FormulaField } from "../../src/formula/field.ts";
import { createFormulaKeyboard } from "../../src/formula/keyboard.ts";
import { parse, type Row } from "../../src/formula/parse.ts";
import { compile } from "../../src/markdown/compile.ts";
import { formulas } from "../../src/markdown/math-at.ts";
import { drawMath, type MathEngine } from "../../src/markdown/math-render.ts";
import { mathSource } from "../../src/markdown/math-source.ts";

const math = (window as unknown as { katex: MathEngine }).katex, paper = document.getElementById("paper")!;
let text = "", field: FormulaField | null = null, log: string[] = [];
/** 撤销归宿主：每次改字之前、之后的稿子和状态。 */
interface Kept { text: string; state: FormulaState }
let past: { before: Kept; after: Kept }[] = [], future: typeof past = [];
const travel = (from: typeof past, to: typeof past, side: "before" | "after"): boolean => {
  const turn = from.pop();
  if (!turn) return false;
  to.push(turn); text = turn[side].text;
  return field!.restore(turn[side].state);
};

/** 第 n 条公式打开来改。接不了手 = false，整段照原文摆着。 */
function open(source: string, n = 0, where: "start" | "end" | Caret = "end"): boolean {
  field?.destroy();
  field = null; text = source; log = []; past = []; future = [];
  const from = [...formulas(compile(source).spans)][n]?.from, m = from === undefined ? null : mathSource(source, from);
  field = m && openField(m.tex, where, {
    math, display: m.display,
    write(tex, next) {
      const e = m.write(tex);
      if (!e) return false;
      const before = { text, state: field!.state };
      text = source.slice(0, e.from) + e.insert + source.slice(e.to);
      past.push({ before, after: { text, state: next } }); future = [];
      return true;
    },
    onChange: () => log.push("change"),
  });
  if (!m || !field) { paper.replaceChildren(source); return false; }
  paper.replaceChildren(source.slice(0, m.from), field.el, source.slice(m.to));
  field.refresh();
  return true;
}
const f = (): FormulaField => field!;
/** 画出来的每个字：看得见的先后，屏幕上的位置。只看 DOM，不问编辑面。 */
function chars(): { char: string; l: number; r: number; t: number; b: number }[] {
  const out: { char: string; l: number; r: number; t: number; b: number }[] = [], walk = document.createTreeWalker(document.querySelector(".formula-ink .katex-html, .plain .katex-html")!, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let t = walk.nextNode() as Text | null; t; t = walk.nextNode() as Text | null) for (const m of t.data.matchAll(/[^\s​]/gu)) {
    range.setStart(t, m.index); range.setEnd(t, m.index + m[0].length);
    const b = range.getBoundingClientRect();
    out.push({ char: m[0], l: b.left, r: b.right, t: b.top, b: b.bottom });
  }
  return out;
}
/** 装得下 [from, to) 的最里面那一层。 */
function rowOf(from: number, to: number): number {
  let best = 0;
  const walk = (r: Row): void => { if (r.from <= from && to <= r.to) { best = r.from; r.items.forEach((i) => i.slots.forEach((s) => walk(s.row))); } };
  walk(parse(f().state.tex)!);
  return best;
}
const box = (r: DOMRect): { x: number; y: number; w: number; h: number } => ({ x: r.x, y: r.y, w: r.width, h: r.height });
Object.assign(window, {
  kb: {
    open, chars, rowOf,
    text: () => text,
    look: () => ({ text, tex: f().state.tex, clean: texOf(f().state), caret: f().state.caret, picked: ((r) => r && f().state.tex.slice(r.from, r.to))(selection(f().state)), bar: box(f().caretRect()), hidden: (document.querySelector(".formula-caret") as HTMLElement).hidden,
      row: ((e) => e && box(e.getBoundingClientRect()))(document.querySelector(".formula-row")), marks: [...document.querySelectorAll(".formula-picked")].map((e) => box(e.getBoundingClientRect())), holes: document.querySelectorAll(".formula-hole").length, el: box(f().el.getBoundingClientRect()), scroll: f().el.scrollLeft, log: log.length }),
    stops: () => stops(f().state.tex),
    press: (...actions: Action[]) => actions.map((a) => f().dispatch(a).did),
    undo: () => travel(past, future, "before"), redo: () => travel(future, past, "after"), refresh: () => f().refresh(),
    place: (x: number, y: number) => { f().place(x, y); return f().state.caret; },
    /** 纸上每一处真能点到编辑面的地方，隔一个像素点一下：哪些停靠点点得到，各占几格。 */
    sweep(): Record<string, number> {
      const r = paper.getBoundingClientRect(), hits: Record<string, number> = {}, { el } = f(), points: [number, number][] = [];
      for (let y = r.top + 0.5; y < Math.min(r.bottom, 300); y++) for (let x = r.left + 0.5; x < r.right; x++) if (el.contains(document.elementFromPoint(x, y))) points.push([x, y]);
      for (const [x, y] of points) { f().place(x, y); const { row, at } = f().state.caret; hits[`${row}/${at}`] = (hits[`${row}/${at}`] ?? 0) + 1; }
      return hits;
    },
    /** 打开一条，左右键走遍每个停靠点：哪一步光标画不出、看不出动了。接不了手 = null。 */
    walk(source: string): string[] | null {
      if (!open(source, 0, "start")) return null;
      const bad: string[] = [], where = (): string => { const b = f().caretRect(), r = document.querySelector(".formula-row")?.getBoundingClientRect(); return [b.x, b.y, b.height, r?.x ?? 0, r?.width ?? 0].map((v) => v.toFixed(1)).join(); };
      const all = stops(f().state.tex), ground = document.querySelector(".formula-field .katex-html")!.getBoundingClientRect();
      for (let i = 0, was = ""; i < all.length; i++) {
        const now = where(), b = f().caretRect();
        if (now === was) bad.push(`没动 ${i} ${JSON.stringify(f().state.caret)}`);
        if (!(b.height > 4) || b.x < ground.left - 30 || b.x > ground.right + 60 || b.bottom < ground.top - 30 || b.top > ground.bottom + 30) bad.push(`跑出去了 ${i} ${now}`);
        was = now;
        f().dispatch({ type: "move", dir: "right" });
      }
      return bad;
    },
    /** 第 3 刀的键面接到这条公式上，钉在屏幕底下。 */
    keys() {
      const kb = createFormulaKeyboard({
        state: () => f().state, onAction: (a) => { f().dispatch(a); }, onCommand: (c) => { if (c === "undo") travel(past, future, "before"); },
      });
      kb.el.style.cssText = "position: fixed; inset: auto 0 0"; document.body.append(kb.el);
      addEventListener("keydown", (e) => { kb.keydown(e); }); addEventListener("keyup", (e) => kb.keyup(e));
    },
    /** 名字叫这个的键，中心在哪。 */
    keyAt(name: string) {
      const r = [...document.querySelectorAll(".fk-key")].find((k) => k.getAttribute("aria-label") === name && k.getClientRects().length)!.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    },
    /** 同一条公式照成品那样画（不是编辑面）。 */
    plain(source: string, n = 0) {
      field?.destroy(); field = null;
      const s = [...formulas(compile(source).spans)][n]!, e = document.createElement(s.box.display ? "div" : "span");
      e.className = s.box.display ? "plain md-math-block" : "plain"; drawMath(math, s.box.tex, s.box.display, e);
      paper.replaceChildren(source.slice(0, s.from), e, source.slice(s.to));
    },
  },
});
