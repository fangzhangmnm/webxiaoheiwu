// 排好的式子里每个字是原文的哪一项（src/formula/dress.ts）。created 2026-12-24 by Claude Code（会话 wxhw-kb2；工单 keyboard 第 2 刀）
//   拿 vendor/katex 真的画，画成的 HTML 装进一层很薄的假 DOM。点在哪、光标画在哪要真浏览器，在 probe/formula-edit/。
import { describe, it, eq, assert } from "./runner.mjs";
import { parse } from "../src/formula/parse.ts";
import { apply, open } from "../src/formula/edit.ts";
import { dress, matchUp } from "../src/formula/dress.ts";
import { act, formulas, katex, random } from "./formula-random.mjs";

const html = (tex, displayMode) => katex.renderToString(tex, { displayMode, throwOnError: true, strict: false, trust: false, maxSize: 40, maxExpand: 1000, output: "html" });

/** KaTeX 写出来的标记很规矩：引号都是双的，标签都配对，只有 path / line 这几个自己关。 */
function dom(markup) {
  const root = { nodeType: 1, nodeName: "root", childNodes: [], parentElement: null, classes: [], style: {} };
  const rgb = (c) => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c ?? ""); return m ? `rgb(${m.slice(1).map((x) => parseInt(x, 16)).join(", ")})` : c ?? ""; };
  let at = root;
  for (const [, close, name, attrs, self, text] of markup.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g)) {
    if (text !== undefined) { at.childNodes.push({ nodeType: 3, parentElement: at, data: text.replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&") }); continue; }
    if (close) { at = at.parentElement; continue; }
    const attr = (k) => new RegExp(`\\s${k}="([^"]*)"`).exec(attrs)?.[1] ?? "", classes = attr("class").split(/\s+/);
    const node = { nodeType: 1, nodeName: name, childNodes: [], parentElement: at, classList: { contains: (c) => classes.includes(c) }, style: { color: rgb(/(?:^|;)color:([^;]+)/.exec(attr("style"))?.[1]) } };
    at.childNodes.push(node);
    if (!self) at = node;
  }
  assert(at === root, "markup not closed");
  const find = (n) => (n.classList?.contains("katex-html") ? n : n.childNodes?.map(find).find(Boolean));
  return find(root);
}
/** 一条公式 → [画出来的字, 归哪一项的原文]。对不上 = null。 */
function owned(state, display = true) {
  const d = dress(state);
  if (!d) return null;
  const units = matchUp(dom(html(d.shown, display)), dom(html(d.tagged, display)), d.owners);
  if (!units) return null;
  const rows = new Map(), walk = (r) => { rows.set(r.from, r); r.items.forEach((i) => i.slots.forEach((s) => walk(s.row))); };
  walk(d.top);
  return units.map((u) => { const row = u.owner && rows.get(u.owner.row), item = row?.items[u.owner.item]; return [u.char, !u.owner ? "?" : item ? state.tex.slice(item.from, item.to) : "▢"]; });
}
const say = (tex) => owned(typeof tex === "string" ? open(tex) : tex)?.map(([c, t]) => `${c || "—"}=${t}`).join(" ") ?? null;

describe("排好的式子 · 每个字归谁", () => {
  const TABLE = [
    ["J_m^a", "J=J m=m a=a"],
    ["ab12", "a=a b=b 1=1 2=2"],
    ["x_{12}", "x=x 1=1 2=2"],
    ["\\frac{k}{2}m", "2=2 —=\\frac{k}{2} k=k m=m"],
    ["f^{ab}{}_c", "f=f a=a b=b c=c"],
    ["\\alpha\\foo", null],
    ["f'^2", "f=f ′='^2 2=2"],
    ["\\hat{x}\\mathbf{AB}", "x=x ^=\\hat{x} A=\\mathbf{AB} B=\\mathbf{AB}"],
    ["", "□=▢"],
    ["x^{}", "x=x □=▢"],
    ["\\textcolor{red}{ab}c", "a=\\textcolor{red}{ab} b=\\textcolor{red}{ab} c=c"],
    ["\\color{red}a+b", "a=a +=+ b=b"],
  ];
  for (const [tex, out] of TABLE) it(`${tex || "（空）"} → ${out ?? "不接手"}`, () => {
    let got; try { got = say(tex); } catch { got = null; }
    eq(got, out);
  });
  it("底字删掉了：方框归那个标", () => { const s = apply(open("J_m", { row: 0, at: 1 }), { type: "backspace" }).state; eq(s.tex, "{}_m"); eq(say(s), "□={}_m m=m"); });
  it("自己占了标记色的公式不接手", () => eq(dress(open("\\textcolor{#5A0001}{x}")), null));
});

describe("排好的式子 · 随机", () => {
  /** 空格、换行、\displaystyle 这些没有墨迹的不算。 */
  const inks = (tex, item) => { const t = tex.slice(item.from, item.to); return item.kind === "atom" && !/^(?:~|\\(?:[,;:!> \\]|quad|qquad|enspace|displaystyle|textstyle|color|limits|nolimits|hspace|kern|phantom|space)|\\(?:bigl|bigr|big|Big|bigg|Bigg)[lrm]?\s*\.)/.test(t) && !/\{\s*\}$/.test(t); };
  const check = (state, display) => {
    try { html(state.tex, display); } catch { return; }   // 标挂在空格上（\quad_m）：KaTeX 读得出、画不出。成品里也是错的，编辑面不接手
    const units = owned(state, display);
    assert(units, `not matched: ${state.tex}`);
    const d = dress(state), seen = new Set();
    matchUp(dom(html(d.shown, display)), dom(html(d.tagged, display)), d.owners).forEach((u) => u.owner && seen.add(`${u.owner.row}/${u.owner.item}`));
    const walk = (row) => row.items.forEach((item, i) => { if (inks(state.tex, item)) assert(seen.has(`${row.from}/${i}`), `no ink for ${state.tex.slice(item.from, item.to)} in ${state.tex}`); item.slots.forEach((s) => walk(s.row)); });
    walk(parse(state.tex));
  };
  it("画得出的公式：两份逐字对得上，有墨迹的每一项都认得出", () => { for (const f of formulas(500, 11)) { check(open(f), true); check(open(f), false); } });
  it("编辑到一半、带着空位也对得上", () => {
    const rnd = random(12);
    for (const f of formulas(80, 13)) {
      let s = open(f);
      for (let n = 0; n < 25; n++) { const r = apply(s, act(rnd, s)); if (r.did === "leave") break; s = r.state; check(s, n % 2 === 0); }
    }
  });
});
