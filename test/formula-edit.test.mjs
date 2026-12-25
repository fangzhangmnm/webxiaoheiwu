// 公式编辑的动作和光标（src/formula/）。created 2026-12-24 by Claude Code（会话 wxhw-kb1）
//   ① 设计稿那张表和工单第 1 刀的验收，照键一下一下按 ② 每个动作一组 ③ 命令表和 vendor/katex 对得上 ④ 随机公式 × 随机动作核约定
import { readFileSync } from "node:fs";
import { describe, it, eq, assert } from "./runner.mjs";
import { parse } from "../src/formula/parse.ts";
import { ARGS, COVERS, FRACTIONS, LENGTHS, SIZED, SYMBOLS, UNSUPPORTED } from "../src/formula/commands.ts";
import { apply, open, selection, stops, texOf } from "../src/formula/edit.ts";

// ── KaTeX：画不画得出由它说了算 ──
const KATEX = readFileSync(new URL("../vendor/katex/katex.min.js", import.meta.url), "utf8");
const katex = (() => { const m = { exports: {} }; new Function("module", "exports", KATEX)(m, m.exports); return m.exports; })();
const ast = (tex) => katex.__parse(tex, { strict: false, trust: false, throwOnError: true, displayMode: true, maxExpand: 1000 });
const draws = (tex) => { try { ast(tex); return true; } catch { return false; } };
/** 去掉位置只留结构，拿来比「画出来是不是同一个东西」。 */
const shape = (tex) => JSON.stringify(ast(tex), (k, v) => (k === "loc" ? undefined : v));

// ── 按键 ──
const KEYS = {
  上标: { type: "script", which: "sup" }, 下标: { type: "script", which: "sub" },
  另列下标: { type: "script", which: "sub", own: true }, 另列上标: { type: "script", which: "sup", own: true },
  分数: { type: "fraction" }, 根号: { type: "root" }, 括号: { type: "pair", open: "(", close: ")" }, 方括号: { type: "pair", open: "[", close: "]" },
  大括号: { type: "pair", open: "\\left(", close: "\\right)" },
  出: { type: "out" }, 退: { type: "backspace" }, 回正文: { type: "leave" }, 全选: { type: "selectAll" }, 复制: { type: "copy" }, 剪切: { type: "cut" },
  "←": { type: "move", dir: "left" }, "→": { type: "move", dir: "right" }, "↑": { type: "move", dir: "up" }, "↓": { type: "move", dir: "down" },
  "⇧←": { type: "move", dir: "left", extend: true }, "⇧→": { type: "move", dir: "right", extend: true },
};
const press = (state, keys) => {
  let clip = "";
  for (const k of keys.trim().split(/\s+/)) {
    const step = apply(state, k === "粘贴" ? { type: "insert", tex: clip } : KEYS[k] ?? { type: "insert", tex: k });
    state = step.state;
    clip = step.clip ?? clip;
  }
  return state;
};
/** 从空白开始按。 */
const typed = (keys) => press(open(""), keys);
/** 光标写成 ‸；在一个没写花括号的标里面，写成 ⟨a‸⟩。 */
const show = (s) => {
  const { row, at } = s.caret;
  let bare = null;
  const look = (r) => r.items.forEach((it) => it.slots.forEach((x) => { if (x.row.from === row && x.row.wrap === "bare") bare = x.row; look(x.row); }));
  look(parse(s.tex));
  return bare ? `${s.tex.slice(0, row)}⟨${s.tex.slice(row, at)}‸${s.tex.slice(at, bare.to)}⟩${s.tex.slice(bare.to)}` : `${s.tex.slice(0, at)}‸${s.tex.slice(at)}`;
};
const at = (marked) => open(marked.replace("‸", ""), stops(marked.replace("‸", "")).filter((c) => c.at === marked.indexOf("‸")).at(-1));

describe("公式编辑 · 照键按", () => {
  const TABLE = [
    ["J 下标 m 出 上标 a 出", "J_m^a"],
    ["J 下标 m 上标 a 出 出", "J_{m^a}"],
    ["f 上标 a b 出 另列下标 c 出", "f^{ab}{}_c"],
    ["J 下标 m + n 出 上标 c 出", "J_{m+n}^c"],
    ["分数 k ↓ 2 出 m", "\\frac{k}{2}m"],
    ["x 上标 n 出 + y 上标 n 出 = z 上标 n", "x^n+y^n=z^n"],
    ["根号 x 出 + 1", "\\sqrt{x}+1"],
    ["括号 a + b → 上标 2 出 c", "(a+b)^2c"],
    ["大括号 a → 上标 2", "\\left(a\\right)^2"],
    ["\\delta a \\beta 下标 \\alpha 出 b", "\\delta a\\beta_\\alpha b"],
  ];
  for (const [keys, out] of TABLE) it(`${keys} → ${out}`, () => eq(texOf(typed(keys)), out));

  it("验收题从空白按出来，和工单里那一行逐字相同", () => {
    const s = typed("方括号 J 下标 m 出 上标 a 出 , J 下标 n 出 上标 b 出 → = i f 上标 a b 出 另列下标 c 出 J 下标 m + n 出 上标 c 出 + 分数 k ↓ 2 出 m \\delta 上标 a b 出 \\delta 下标 m + n , 0 出");
    eq(texOf(s), "[J_m^a,J_n^b]=if^{ab}{}_cJ_{m+n}^c+\\frac{k}{2}m\\delta^{ab}\\delta_{m+n,0}");
    assert(draws(s.tex));
  });
  it("三种位置在 KaTeX 里也是三样东西", () => {
    const [same, nested, own] = ["J_m^a", "J_{m^a}", "f^{ab}{}_c"].map((t) => ast(t));
    eq(same.length, 1); eq(same[0].type, "supsub"); assert(same[0].sup && same[0].sub);
    eq(nested[0].sup, undefined); eq(nested[0].sub.body[0].type, "supsub");
    eq(own.length, 2); eq(own[1].base.body.length, 0);
  });
});

describe("公式编辑 · 光标和层", () => {
  const steps = (start, keys) => { let s = at(start); return keys.split(" ").map((k) => show(s = press(s, k))).join("  "); };
  it("左右逐步走进走出，下标在前", () => eq(steps("‸J_m^a", "→ → → → → →"), "J‸_m^a  J_⟨‸m⟩^a  J_⟨m‸⟩^a  J_m^⟨‸a⟩  J_m^⟨a‸⟩  J_m^a‸"));
  it("写的先后不影响走的先后", () => eq(steps("J‸^a_m", "→ → → →"), "J^a_⟨‸m⟩  J^a_⟨m‸⟩  J^⟨‸a⟩_m  J^⟨a‸⟩_m"));
  it("{}_c 前面只停一次", () => eq(steps("f^{ab}{}_c‸", "← ← ← ←"), "f^{ab}{}_⟨c‸⟩  f^{ab}{}_⟨‸c⟩  f^{ab}‸{}_c  f^{ab‸}{}_c"));
  it("上下在分子分母、上标下标之间换", () => {
    eq(steps("\\frac{k‸}{2}", "↓ ↑"), "\\frac{k}{2‸}  \\frac{k‸}{2}");
    eq(steps("J_{m‸}^{ab}", "↑ ↓"), "J_{m}^{ab‸}  J_{m‸}^{ab}");
  });
  it("分子里刚写完一个标，往下是分母，不是那个标", () => eq(steps("\\frac{k_1‸}{2}", "↓"), "\\frac{k_1}{2‸}"));
  it("只有一个标：朝基线那边走 = 出来；再往下才到分母", () => eq(steps("\\frac{x^{a‸}}{2}", "↓ ↓"), "\\frac{x^{a}‸}{2}  \\frac{x^{a}}{2‸}"));
  it("在基线上：上下进旁边的标、分子分母", () => {
    eq(steps("J_m^a‸", "↑ ↓"), "J_m^⟨a‸⟩  J_⟨m‸⟩^a");
    eq(steps("‸\\frac{k}{2}", "↓"), "\\frac{k}{‸2}");
  });
  it("没地方可去：none，状态是同一个", () => {
    const s = at("a‸");
    for (const k of ["→", "↑", "↓", "出"]) { const r = apply(s, KEYS[k]); eq(r.did, "none"); assert(r.state === s); }
    eq(apply(at("‸a"), KEYS["←"]).did, "none");
  });
  it("出：一次一层，最外层停住；回正文是另一回事", () => {
    eq(steps("x^{\\frac{a_{b‸}}{c}}", "出 出 出 出"), "x^{\\frac{a_{b}‸}{c}}  x^{\\frac{a_{b}}{c}‸}  x^{\\frac{a_{b}}{c}}‸  x^{\\frac{a_{b}}{c}}‸");
    const r = apply(typed("x 上标"), KEYS.回正文);
    eq(r.did, "leave"); eq(r.state.tex, "x"); eq(r.state.holes.length, 0);
  });
  it("点一下：只认停靠点", () => {
    const s = at("J_m^a‸");
    for (const c of stops(s.tex)) eq(JSON.stringify(apply(s, { type: "place", caret: c }).state.caret), JSON.stringify(c));
    eq(apply(s, { type: "place", caret: { row: 0, at: 2 } }).did, "none");
  });
});

describe("公式编辑 · 空位", () => {
  const tex = (keys) => { const s = typed(keys); return `${s.tex} / ${texOf(s)}`; };
  it("空标不进稿，出去就没了", () => { eq(tex("J 下标"), "J_{} / J"); eq(tex("J 下标 出"), "J / J"); eq(tex("J 下标 ←"), "J / J"); });
  it("空标退格只退空位，底字还在", () => { eq(show(typed("J 下标 退")), "J‸"); eq(show(typed("J 下标 m 出 上标 退")), "J_m‸"); eq(show(typed("f 上标 a 出 另列下标 退")), "f^a‸"); });
  it("分数两头都空才收；填了一头就留着", () => {
    eq(tex("a 分数"), "a\\frac{}{} / a"); eq(tex("a 分数 ↓"), "a\\frac{}{} / a"); eq(tex("a 分数 出"), "a / a");
    eq(tex("a 分数 k"), "a\\frac{k}{} / a\\frac{k}{}"); eq(tex("a 分数 k 出"), "a\\frac{k}{} / a\\frac{k}{}");
  });
  it("空分母里退格 = 分数撤掉，分子留下", () => { eq(show(typed("a 分数 k + 1 ↓ 退 b")), "ak+1b‸"); eq(show(press(at("\\frac{‸a}{b}"), "→ 退 退")), "‸b"); });
  it("一层套一层的空位一起收", () => eq(tex("a 上标 根号 分数 出 出 出"), "a / a"));
  it("原来就写着的空括号不算空位，看一眼不收", () => {
    let s = at("‸x^{}\\frac{}{}y{}");
    for (let n = 0; n < 12; n++) s = press(s, "→");
    eq(texOf(s), "x^{}\\frac{}{}y{}");
  });
  it("删空再填：原来有花括号的留着，没有的不加", () => { eq(texOf(press(at("x_{m‸}+1"), "退 n")), "x_{n}+1"); eq(texOf(press(at("x_m‸"), "← 退 n")), "x_n"); });
  it("自己加的花括号用不着了就拿掉，原来写着的不动", () => {
    eq(texOf(typed("J 下标 m n 退")), "J_m"); eq(texOf(press(at("J_{mn‸}"), "退")), "J_{m}");
    for (const f of ["x^2", "{}_c", "\\frac12", "x^\\mathbf{A}", "\\sqrt\\alpha b"]) for (const c of stops(f)) { const r = apply(open(f, c), KEYS.下标); assert(r.did === "caret" && texOf(r.state) === f && texOf(press(r.state, "出")) === f, `${f} at ${c.row}/${c.at}: ${r.state.tex}`); }
  });
  it("底字删掉再补，还是它的标；左边没有能挂的字就留一个空位，不和前一个标并成一列", () => {
    eq(show(press(at("aJ‸_m"), "退")), "a‸_m"); eq(show(press(at("aJ‸_m"), "退 K")), "aK‸_m"); eq(show(press(at("J‸_m"), "退")), "‸{}_m"); eq(show(press(at("J‸_m"), "退 K")), "K‸_m");
    eq(texOf(press(at("a^2J‸_m^b"), "退 K")), "a^2K_m^b"); eq(texOf(press(at("a^2J‸_m"), "退 出")), "a^2{}_m");
  });
});

describe("公式编辑 · 写和删", () => {
  it("退格一次一个字，从最后写的那处往回", () => {
    let s = at("aJ_m^n\\frac{k}{2}‸"), out = [];
    for (let n = 0; n < 9; n++) out.push(show(s = press(s, "退")));
    eq(out.join("  "), "aJ_m^n\\frac{k}{‸}  aJ_m^nk‸  aJ_m^n‸  aJ_m^{‸}  aJ_m‸  aJ_{‸}  aJ‸  a‸  ‸");
  });
  it("在一层的开头退格：只走出去，不删也不拆", () => { const r = apply(at("x^{‸ab}"), KEYS.退); eq(show(r.state), "x‸^{ab}"); eq(r.did, "caret"); });
  it("撇", () => {
    eq(texOf(typed("f ' ' 上标 2")), "f''^2"); eq(texOf(typed("f 上标 2 出 '")), "f'^2"); eq(texOf(typed("f 下标 a 出 ' 上标 2")), "f_a'^2");
    eq(texOf(press(at("f'_a‸"), "上标 2")), "f'^2_a"); eq(texOf(typed("f ' ' 退")), "f'"); eq(texOf(typed("f ' 退 退")), "");
    eq(texOf(press(at("f‸ ^2"), "'")), "f'^2"); eq(texOf(press(at("f‸ '"), "'")), "f''");
  });
  it("\\log{n} 的 {n} 能进去改；不认得的命令连着参数当一个字", () => { eq(texOf(press(at("\\log{n}‸"), "退 m")), "\\log m"); eq(texOf(press(at("\\log{n‸}"), "+ 1")), "\\log{n+1}"); eq(texOf(press(at("a\\foo{n}‸"), "退")), "a"); });
  it("字体、文字整个当一个字", () => { eq(texOf(press(at("x\\mathbf{A}\\text{若 $x$}‸"), "退")), "x\\mathbf{A}"); eq(texOf(press(at("x\\mathbf{A}‸"), "上标 2 出 退 退")), "x\\mathbf{A}"); });
  it("命令和字母不会粘在一起", () => {
    eq(texOf(press(at("\\alpha‸ b"), "\\beta")), "\\alpha\\beta b"); eq(texOf(press(at("\\alpha+‸b"), "退")), "\\alpha b");
    eq(texOf(press(at("x^\\alpha‸ b"), "退 退 c")), "xc b"); eq(texOf(press(at("x^‸a"), "\\beta")), "x^{\\beta a}");
  });
  it("光一个字的分子分母改起来补花括号", () => { eq(texOf(press(at("\\frac12‸"), "← 3")), "\\frac1{23}"); eq(texOf(press(at("\\sqrt2‸"), "退 a")), "\\sqrt{a}"); });
  it("选一段：替掉、括起来、变分子、放进根号", () => {
    const s = press(at("a+‸b+c"), "⇧→ ⇧→ ⇧→");
    eq(JSON.stringify(selection(s)), JSON.stringify({ from: 2, to: 5 }));
    eq(show(press(s, "x")), "a+x‸"); eq(show(press(s, "括号")), "a+(b+c‸)"); eq(show(press(s, "分数")), "a+\\frac{b+c}{‸}"); eq(show(press(s, "根号")), "a+\\sqrt{b+c‸}"); eq(show(press(s, "退")), "a+‸");
    eq(show(press(s, "←")), "a+‸b+c"); eq(show(press(s, "→")), "a+b+c‸");
  });
  it("往外选：整个标、整个分数；拖过两层取装得下的整项", () => {
    eq(JSON.stringify(selection(press(at("\\frac{a‸b}{c}d"), "⇧← ⇧←"))), JSON.stringify({ from: 0, to: 12 }));
    const s = at("x\\frac{a‸}{b}y");
    const drag = apply(s, { type: "place", caret: stops(s.tex).at(-1), extend: true }).state;
    eq(JSON.stringify(selection(drag)), JSON.stringify({ from: 1, to: 13 }));
  });
  it("复制到后面改一个字，原来那条不动", () => eq(texOf(press(at("J_{m+n}^c‸"), "全选 复制 → 粘贴 ← ← ← ← 退 -")), "J_{m+n}^cJ_{m-n}^c"));
  it("剪切、只复制一个标再贴到别的字上", () => {
    eq(texOf(press(at("x^2y‸"), "← ⇧← 剪切 → 粘贴")), "xy^2");
    eq(texOf(press(at("x^2y^3‸"), "← ← ← ← ⇧← 复制 → → → → → 粘贴")), "x^2y^3{}^2");
  });
  it("粘贴：换行变空格；读不准的不接，状态不动", () => {
    eq(texOf(typed("a").tex ? apply(typed("a"), { type: "insert", tex: "b\n  +c " }).state : ""), "ab +c");
    for (const bad of ["{a", "a}", "$x$", "x^", "a % b", "\\def\\x{1}", "x^1^2", "\\left(a", "\\", "&"]) { const s = at("q‸"), r = apply(s, { type: "insert", tex: bad }); eq(r.did, "refused", bad); assert(r.state === s); }
  });
});

describe("公式编辑 · 原文", () => {
  it("改一处，别处的空格、写法、不认得的命令逐字不动", () => {
    const s = at("  \\foo{a}[b] {x} _{ m‸ } ^ 2 + \\mystery  y \\begin{matrix}a&b\\\\c\\end{matrix} ");
    eq(texOf(press(s, "+ n")), "  \\foo{a}[b] {x} _{ m+n } ^ 2 + \\mystery  y \\begin{matrix}a&b\\\\c\\end{matrix} ");
  });
  it("读不准就不接手", () => {
    for (const t of ["{", "}", "a%b", "\\def\\a{b}", "x^", "x_a_b", "x^2'", "f'_a^2", "f' ^2", "f' '", "\\frac{a}", "\\left(x", "\\begin{matrix}a", "a&b", "\\(x\\)", "\\verb|a|", "{".repeat(99) + "}".repeat(99)]) eq(open(t), null, t);
  });
  it("根指数不进去改，原样留着", () => eq(texOf(press(at("\\sqrt[n+1]{x‸}"), "+ 1 退 退 退 y")), "\\sqrt[n+1]{y}"));
  it("KaTeX 认得的每一条命令，要不要参数和它一致", () => {
    const names = [...new Set([...KATEX.matchAll(/"\\\\([a-zA-Z]+)"/g)].map((m) => m[1]))];
    assert(names.length > 900, `names in katex.min.js: ${names.length}`);
    const console_ = console.log; console.log = () => {};   // \show、\message 会往外打字
    const wrong = [];
    try {
      const known = (n) => ARGS.get(n) ?? (FRACTIONS.has(n) ? 2 : COVERS.has(n) || n === "sqrt" ? 1 : 0);
      for (const n of names) {
        if (UNSUPPORTED.has(n) || SIZED.has(n) || LENGTHS.has(n) || ["begin", "left", "limits", "nolimits"].includes(n)) continue;
        if (draws(`\\${n} `)) { if (known(n)) wrong.push(`${n}: takes no argument`); else if (!SYMBOLS.has(n) && n !== "not") wrong.push(`${n}: not listed`); continue; }
        const need = [1, 2, 3, 4].find((k) => draws(`\\${n}${"{x}".repeat(k)}`));
        if (need && need !== known(n)) wrong.push(`${n}: ${need}, table says ${known(n)}`);
      }
    } finally { console.log = console_; }
    eq(wrong.join("; "), "");
  });
});

// ── 随机 ──
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function formula(rnd, depth = 0) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], group = () => `{${formula(rnd, depth + 1)}}`;
  const ATOMS = ["a", "b", "J", "m", "2", "0", "+", "-", "=", ",", "(", ")", "[", "]", "\\alpha", "\\delta ", "\\sum", "\\int\\limits", "\\to", "\\,", "\\{", "|", "\\mathbf{A}", "\\mathrm d", "\\text{若 a_b}", "\\operatorname*{Tr}", "\\quad", "\\bigl(", "\\not=", "\\displaystyle", "\\\\", "\\begin{matrix}a&b\\\\c&d\\end{matrix}", "{}", "\\kern1em", "'", "字"];
  let out = "";
  for (let n = Math.floor(rnd() * (depth ? 4 : 7)); n >= 0; n--) {
    const r = rnd(), deep = depth < 3;
    out += r < 0.6 || !deep ? pick(ATOMS) : r < 0.72 ? pick(["\\frac", "\\dfrac ", "\\binom"]) + pick([group, () => "1"])() + group() : r < 0.8 ? "\\sqrt" + pick(["", "[3]", "[n+1]"]) + group() : r < 0.86 ? `\\left(${formula(rnd, depth + 1)}\\right]` : r < 0.92 ? pick(["\\hat", "\\overline"]) + group() : group();
    if (rnd() < 0.35 && deep) out += pick([() => "^2", () => "_" + group(), () => "^" + group() + "_c", () => "_{m}^\\alpha ", () => "{}_c", () => "'^2", () => "_ a"])();
    if (rnd() < 0.15) out += " ";
  }
  return out;
}
const PASTES = ["x", "2", "+", "\\beta", "'", "^2", "_m^a", "{}_c", "\\frac{a}{b}", "x_1^2", "\\left[a\\right]", "a b", "\\mathcal{O}", "{y}", "\\\\", "[", "]", "\\sqrt[3]{x}"];
const act = (rnd, s) => {
  const r = rnd(), pick = (a) => a[Math.floor(rnd() * a.length)];
  if (r < 0.3) return { type: "insert", tex: pick(PASTES) };
  if (r < 0.45) return { type: "place", caret: pick(stops(s.tex)), extend: rnd() < 0.4 };
  return pick([...Object.values(KEYS), KEYS.退, KEYS.退, KEYS.退, KEYS.上标, KEYS.下标, KEYS.分数]);
};

describe("公式编辑 · 随机", () => {
  const formulas = (n, seed) => { const rnd = random(seed), out = []; while (out.length < n) { const f = formula(rnd); if (!/\\\\\s*[\^_']/.test(f) && draws(f)) out.push(f); } return out; };   // 换行后面直接写标的不要：KaTeX 把它挂在换行上
  it("KaTeX 画得出的都读得出来；每一项的位置铺得对", () => {
    for (const f of formulas(600, 1)) {
      const top = parse(f);
      assert(top, `unreadable: ${f}`);
      const rows = new Set(), walk = (row) => {
        assert(!rows.has(row.from), `two rows at ${row.from}: ${f}`); rows.add(row.from);
        let p = row.from;
        for (const it of row.items) { assert(/^\s*$/.test(f.slice(p, it.from)) && it.to > it.from, `gap in ${f}`); p = it.to; for (const s of it.slots) { assert(s.from >= it.from && s.to <= it.to); walk(s.row); } }
        assert(/^\s*$/.test(f.slice(p, row.to)), `tail in ${f}`);
      };
      walk(top);
    }
  });
  it("左右能走遍每一处，走到头再走回来；一路不改稿", () => {
    for (const f of formulas(60, 2)) {
      const all = stops(f);
      eq(new Set(all.map((c) => `${c.row}/${c.at}`)).size, all.length, `stops repeat: ${f}`);
      let s = open(f, "start");
      for (const dir of ["right", "left"]) for (let n = 1; n < all.length; n++) {
        const r = apply(s, { type: "move", dir }), want = all[dir === "right" ? n : all.length - 1 - n];
        eq(r.did, "caret"); eq(r.state.tex, f); eq(`${r.state.caret.row}/${r.state.caret.at}`, `${want.row}/${want.at}`, f); s = r.state;
      }
    }
  });
  it("随机动作 4 千下：稿子一直读得出、画得出；没说改稿就没改；光标总在停靠点上", () => {
    const rnd = random(3);
    for (const f of formulas(100, 4)) {
      let s = open(f), log = [];
      for (let n = 0; n < 40; n++) {
        const a = act(rnd, s), r = apply(s, a), before = texOf(s), after = texOf(r.state);
        log.push(JSON.stringify(a));
        const why = () => `${f}\n    ${log.join("\n    ")}\n    ${s.tex}  →  ${r.state.tex}`;
        if (r.did === "leave") { eq(after, before, why()); assert(r.state.tex === after, why()); break; }
        eq(after !== before, r.did === "text", `did=${r.did}: ${why()}`);
        if (["move", "place", "out", "copy", "selectAll", "script"].includes(a.type)) assert(r.did !== "text", why());
        if (r.did === "none" || r.did === "refused") assert(r.state === s, why());
        assert(draws(after), `KaTeX cannot draw: ${why()}`);
        assert(draws(r.state.tex), `KaTeX cannot draw the working text: ${why()}`);
        assert(stops(r.state.tex).some((c) => c.row === r.state.caret.row && c.at === r.state.caret.at), `caret off: ${why()}`);
        for (const h of r.state.holes) assert(/[[{(]$/.test(r.state.tex.slice(0, h)) && /^(?:[\]}]|\\right)/.test(r.state.tex.slice(h)), `hole off at ${h}: ${why()}`);
        for (const b of r.state.braces) assert(r.state.tex[b.at - 1] === "{", `brace off at ${b.at}: ${why()}`);
        s = r.state;
      }
    }
  });
  it("一直退格退得干净，每一下都有动静", () => {
    for (const f of formulas(60, 5)) {
      let s = open(f);
      for (let n = 0; s.tex.trim(); n++) { const r = apply(s, KEYS.退); assert(r.did !== "none" && r.did !== "refused" && n < 400, `stuck: ${f} at ${show(s)}`); s = r.state; }
      eq(texOf(s).trim(), "");
    }
  });
  it("写一个字马上退掉，画出来和原来一样", () => {
    const rnd = random(6);
    for (const f of formulas(150, 7)) {
      const all = stops(f), s = open(f, all[Math.floor(rnd() * all.length)]);
      const back = apply(apply(s, { type: "insert", tex: "q" }).state, KEYS.退).state;
      const base = (t) => shape(t).replaceAll('"base":{"type":"ordgroup","mode":"math","body":[]}', '"base":null');   // 开头就是标的（^2）会垫上 {}，画出来一样
      assert(base(texOf(back)) === base(f), `${show(s)} → ${show(back)}`);
    }
  });
});
