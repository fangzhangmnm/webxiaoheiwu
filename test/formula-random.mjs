// 公式测试共用的：真的 KaTeX、一个键一个动作、随机公式和随机动作。created 2026-12-24 by Claude Code（会话 wxhw-kb1），从 formula-edit.test.mjs 抽出来（会话 wxhw-kb2）
import { readFileSync } from "node:fs";
import { stops } from "../src/formula/edit.ts";

// ── KaTeX：画不画得出由它说了算 ──
export const KATEX = readFileSync(new URL("../vendor/katex/katex.min.js", import.meta.url), "utf8");
export const katex = (() => { const m = { exports: {} }; new Function("module", "exports", KATEX)(m, m.exports); return m.exports; })();
export const ast = (tex) => katex.__parse(tex, { strict: false, trust: false, throwOnError: true, displayMode: true, maxExpand: 1000 });
export const draws = (tex) => { try { ast(tex); return true; } catch { return false; } };

// ── 按键 ──
export const KEYS = {
  上标: { type: "script", which: "sup" }, 下标: { type: "script", which: "sub" },
  另列下标: { type: "script", which: "sub", own: true }, 另列上标: { type: "script", which: "sup", own: true },
  分数: { type: "fraction" }, 根号: { type: "root" }, 帽子: { type: "root", command: "hat" }, 二项式: { type: "fraction", command: "binom" }, 括号: { type: "pair", open: "(", close: ")" }, 方括号: { type: "pair", open: "[", close: "]" },
  大括号: { type: "pair", open: "\\left(", close: "\\right)" },
  出: { type: "out" }, 退: { type: "backspace" }, 回正文: { type: "leave" }, 全选: { type: "selectAll" }, 复制: { type: "copy" }, 剪切: { type: "cut" },
  "←": { type: "move", dir: "left" }, "→": { type: "move", dir: "right" }, "↑": { type: "move", dir: "up" }, "↓": { type: "move", dir: "down" },
  "⇧←": { type: "move", dir: "left", extend: true }, "⇧→": { type: "move", dir: "right", extend: true },
};

// ── 随机 ──
export const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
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
export const act = (rnd, s) => {
  const r = rnd(), pick = (a) => a[Math.floor(rnd() * a.length)];
  if (r < 0.3) return { type: "insert", tex: pick(PASTES) };
  if (r < 0.45) return { type: "place", caret: pick(stops(s.tex)), extend: rnd() < 0.4 };
  return pick([...Object.values(KEYS), KEYS.退, KEYS.退, KEYS.退, KEYS.上标, KEYS.下标, KEYS.分数]);
};
export const formulas = (n, seed) => { const rnd = random(seed), out = []; while (out.length < n) { const f = formula(rnd); if (!/\\\\\s*[\^_']/.test(f) && draws(f)) out.push(f); } return out; };   // 换行后面直接写标的不要：KaTeX 把它挂在换行上
