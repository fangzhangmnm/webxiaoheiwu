// 公式键盘的表和规则（src/formula/keys.ts）。created 2026-12-24 by Claude Code（会话 wxhw-kb3）
//   手指、换面、收键盘这些要真的点，在 probe/formula-keyboard/。
import { readFileSync } from "node:fs";
import { describe, it, eq as is, assert } from "./runner.mjs";
import { apply, open, texOf } from "../src/formula/edit.ts";
import { FACES, GREEK, LATCH_OFF, SYMBOLS, command, greekTex, isCommandMark, isGreekKey, latchDown, latchDrop, latchUp, latchUsed, letterTex, physical, script, wheelSteps } from "../src/formula/keys.ts";

const KATEX = readFileSync(new URL("../vendor/katex/katex.min.js", import.meta.url), "utf8");
const katex = (() => { const m = { exports: {} }; new Function("module", "exports", KATEX)(m, m.exports); return m.exports; })();
const eq = (got, want, msg) => is(JSON.stringify(got), JSON.stringify(want), msg);
const draws = (tex) => { try { katex.__parse(tex, { strict: false, trust: false, throwOnError: true, displayMode: true }); return true; } catch { return false; } };
const PLAIN = { greek: false, upper: false, face: "it", foldCaps: false };
/** 实体键盘按一下。mods 里写 ctrlKey、capsLock、altGraph 这类。 */
const key = (k, mods = {}) => ({ key: k, code: mods.code ?? "", shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...mods, getModifierState: (m) => (m === "CapsLock" ? !!mods.capsLock : m === "AltGraph" ? !!mods.altGraph : false) });
/** 依次按，写出原文。一项 = 一个键，或者 [键, 修饰]。 */
function type(keys, on = PLAIN, start = "") {
  let s = open(start);
  for (const k of keys) for (const a of physical(Array.isArray(k) ? key(...k) : key(k), s, on) ?? []) { const step = apply(s, a); assert(step.did !== "refused", `refused ${JSON.stringify(a)}`); s = step.state; }
  return s;
}
const chars = (text) => [...text];

describe("公式键盘 · 表", () => {
  it("每个键写出来的都画得出、接得上、再打开还是它", () => {
    const all = [
      ...FACES.flatMap((f) => [..."abcdefghijklmnopqrstuvwxyz"].flatMap((c) => [letterTex(f.id, c, false), letterTex(f.id, c, true)])),
      ...FACES.flatMap((f) => GREEK.flat().flatMap((g) => [greekTex(g, false, f.id), greekTex(g, true, f.id)])),
    ].map((tex) => ({ type: "insert", tex })).concat(SYMBOLS.flat(2).map((m) => m.action));
    for (const a of all) {
      const step = apply(open("x"), a), tex = texOf(step.state);
      assert(step.did === "text" && draws(tex) && open(tex), JSON.stringify(a));
      eq(texOf(apply(step.state, { type: "insert", tex: "b" }).state).length > tex.length, true);
    }
  });
  it("希腊字母照字母表的顺序，三排各八个，实体键盘上一个字母一个", () => {
    eq(GREEK.map((r) => r.map((g) => g.lower).join("")).join(" "), "αβγδϵζηθ ικλμνξοπ ρστυϕχψω");
    eq(GREEK.map((r) => r.map((g) => g.upper).join("")).join(" "), "ABΓΔEZHΘ IKΛMNΞOΠ PΣTΥΦXΨΩ");
    eq(new Set(GREEK.flat().map((g) => g.key)).size, 24);
  });
  it("字母表：花体和黑板粗体只有大写；粗体管得到希腊字母，别的管不到", () => {
    eq([letterTex("it", "a", false), letterTex("bf", "a", false), letterTex("cal", "a", false), letterTex("bb", "z", true), letterTex("frak", "g", false)], ["a", "\\mathbf{a}", "\\mathcal{A}", "\\mathbb{Z}", "\\mathfrak{g}"]);
    const [alpha, , gamma] = GREEK[0];
    eq([greekTex(alpha, false, "bf"), greekTex(gamma, true, "bf"), greekTex(alpha, true, "bf"), greekTex(alpha, false, "bb"), greekTex(alpha, true, "it")], ["\\boldsymbol{\\alpha}", "\\boldsymbol{\\Gamma}", "\\mathbf{A}", "\\alpha", "\\mathrm{A}"]);
  });
  it("同一面上没有两个一样的键", () => {
    const seen = SYMBOLS.flat(2).map((m) => JSON.stringify(m.action));
    eq(new Set(seen).size, seen.length);
  });
});

describe("公式键盘 · 实体键盘", () => {
  it("验收题：光用实体键盘写得全", () => {
    const greek = { ...PLAIN, greek: true };
    let s = type(["[", "J", "_", "m", " ", "^", "a", " ", ",", "J", "_", "n", " ", "^", "b", " ", "]", "=", "i", "f", "^", "a", "b", " ", "_", "_", "c", " ", "J", "_", "m", "+", "n", " ", "^", "c", " ", "+", "%", "k", "ArrowDown", "2", " ", "m"]);
    const go = (keys, on) => { for (const k of keys) for (const a of physical(key(k), s, on)) s = apply(s, a).state; };
    go(["d"], greek); go(["^", "a", "b", " "], PLAIN); go(["d"], greek); go(["_", "m", "+", "n", ",", "0", " "], PLAIN);
    eq(texOf(s), "[J_m^a,J_n^b]=if^{ab}{}_cJ_{m+n}^c+\\frac{k}{2}m\\delta^{ab}\\delta_{m+n,0}");
    assert(draws(texOf(s)));
  });
  it("空标里再按一次同一个标 = 另列；有字了再按 = 进下一层", () => {
    eq(texOf(type(chars("f^ab __c"))), "f^{ab}{}_c");
    eq(texOf(type(chars("T_a ^^b"))), "T_a{}^b");
    eq(texOf(type(chars("x^n^2"))), "x^{n^2}");
    const s = type(chars("f^ab "));
    eq(script("sub", s, true), [{ type: "script", which: "sub", own: true }]);
    eq(script("sub", apply(s, { type: "script", which: "sub" }).state), [{ type: "script", which: "sub", own: true }]);
  });
  it("希腊修饰键开着：字母写希腊字母，没有对应的照写拉丁字母，数字和运算符照旧", () => {
    eq(texOf(type(chars("a-b+g-d"), { ...PLAIN, greek: true })), "\\alpha-\\beta+\\gamma-\\delta");
    eq(texOf(type(["G", "j", "2"], { ...PLAIN, greek: true })), "\\Gamma j2");
    eq(texOf(type(["g"], { ...PLAIN, greek: true, upper: true })), "\\Gamma");
    eq(isGreekKey(key("`")) && !isGreekKey(key("~", { code: "Backquote", shiftKey: true })) && !isGreekKey(key("`", { ctrlKey: true })), true);
    eq(texOf(type(chars("a~b"))), "a\\sim b");
  });
  it("应用、语音、浏览器和输入法的键一个不碰", () => {
    const s = open("x");
    for (const e of [key("s", { ctrlKey: true }), key("c", { ctrlKey: true }), key("z", { metaKey: true }), key("p", { altKey: true }), key("ArrowLeft", { altKey: true }), key("Control", { ctrlKey: true, code: "ControlLeft" }),
      key("CapsLock"), key("Shift", { shiftKey: true }), key("Alt", { altKey: true }), key("Escape"), key("Tab"), key("F5"), key("PageDown")]) eq(physical(e, s, PLAIN), null, e.key);
    eq(physical(key("{", { ctrlKey: true, altKey: true, altGraph: true }), s, PLAIN), [{ type: "insert", tex: "\\{" }]);
  });
  it("CapsLock：平常照大写；当语音键用时只看 Shift", () => {
    const caps = { capsLock: true }, on = { ...PLAIN, foldCaps: true };
    eq(texOf(type([["A", caps]])), "A");
    eq(texOf(type([["A", caps], ["a", { ...caps, shiftKey: true }]], on)), "aA");
  });
  it("Delete 去掉右边一个字；右边是一整块就不动", () => {
    eq(texOf(type(["Home", "Delete"], PLAIN, "ab")), "b");
    eq(texOf(type(["Home", "Delete"], PLAIN, "\\frac{a}{b}")), "\\frac{a}{b}");
    eq(texOf(type([["ArrowLeft", { shiftKey: true }], "Delete"], PLAIN, "ab")), "a");
  });
  it("括号：选了一段就括起来，没选照字面；公式里没有意思的字符不写", () => {
    eq(texOf(type([["Home", { shiftKey: true }], "("], PLAIN, "a+b")), "(a+b)");
    eq(texOf(type(chars("[{a}]"))), "[\\{a\\}]");
    eq(texOf(type(chars("a\\#&\"b"))), "ab");
  });
  it("按住字母不连打，按住退格和方向键照系统的连", () => {
    const s = open("ab");
    eq(physical(key("a", { repeat: true }), s, PLAIN), []);
    eq(physical(key("Backspace", { repeat: true }), s, PLAIN), [{ type: "backspace" }]);
  });
});

describe("公式键盘 · 修饰键和滚轮", () => {
  const tap = (l, at) => latchUp(latchDown(l, at));
  it("点一下管一个字；连点两下锁住；再点一下关", () => {
    const once = tap(LATCH_OFF, 1000);
    eq([once.mode, latchUsed(once, false).mode, latchUsed(once, true).mode], ["once", "once", "off"]);
    const lock = tap(once, 1200);
    eq([lock.mode, latchUsed(lock, true).mode, tap(lock, 1300).mode], ["lock", "lock", "off"]);
    eq(tap(once, 1600).mode, "off");
  });
  it("按住期间写多少个都算，松手回去；按住什么都没写 = 点了一下", () => {
    let l = latchDown(LATCH_OFF, 1000);
    for (const letter of [true, false, true]) { l = latchUsed(l, letter); eq(l.mode, "once"); }
    eq(latchUp(l).mode, "off");
    eq(latchUp(latchDown(LATCH_OFF, 1000)).mode, "once");
  });
  it("刚写完一个字紧接着再点，还是「管一个字」，不当成连点两下", () => eq(tap(latchUsed(tap(LATCH_OFF, 1000), true), 1200).mode, "once"));
  it("手指被拿走：没锁住的放开，锁住的留着", () => {
    eq(latchDrop(latchDown(LATCH_OFF, 1000)).mode, "off");
    eq(latchDrop(tap(tap(LATCH_OFF, 1000), 1100)).mode, "lock");
  });
  it("鼠标滚轮一格一档；触控板攒够 40 px 才走", () => {
    eq(wheelSteps({ deltaMode: 0, deltaY: 100 }, 0), { steps: 1, acc: 0 });
    eq(wheelSteps({ deltaMode: 1, deltaY: -3 }, 0), { steps: -1, acc: 0 });
    let acc = 0, n = 0;
    for (let i = 0; i < 9; i++) { const r = wheelSteps({ deltaMode: 0, deltaY: 10 }, acc); acc = r.acc; n += r.steps; }
    eq([n, acc], [2, 10]);
  });
});
describe("公式 · 打命令名", () => {
  it("和按键一样的那几个，就是那个键的动作", () => { eq(command("frac"), { type: "fraction" }); eq(command("sqrt"), { type: "root" }); eq(command("mathbb"), "bb"); eq(command("mathcal"), "cal"); });
  it("键面上的符号、希腊字母都能打名字写出来，写的字一样", () => {
    const tex = [...SYMBOLS.flat(2).flatMap((m) => (m.action.type === "insert" ? [m.action.tex] : [])), ...GREEK.flat().map((g) => greekTex(g, false, "it"))].filter((t) => /^\\[a-zA-Z]+$/.test(t));
    assert(tex.length > 40); for (const t of tex) eq(command(t.slice(1)), { type: "insert", tex: t });
  });
  it("自己带空位的：光标在里面，写了再出来", () => {
    const go = (name, ...rest) => { let s = open(""); for (const a of [command(name), ...rest]) s = apply(s, a).state; return texOf(s); }, x = { type: "insert", tex: "x" }, y = { type: "insert", tex: "y" }, right = { type: "move", dir: "right" }, out = { type: "out" };
    is(go("hat", x, out, y), "\\hat{x}y"); is(go("overline", x, y), "\\overline{xy}"); is(go("dfrac", x, right, y), "\\dfrac{x}{y}"); is(go("binom", x, right, y, out, x), "\\binom{x}{y}x"); is(go("vec"), "\\vec{}");
  });
  it("不认得的、这里写不了的 = null；\\{ 这种一个符号的单列", () => { for (const n of ["fra", "foo", "", "begin", "left", "text", "displaystyle", "over", "color", "not"]) eq(command(n), null); assert(isCommandMark("{") && isCommandMark(",") && !isCommandMark("a") && !isCommandMark("\\")); });
});
