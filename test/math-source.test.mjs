// 改过的公式怎么写回原文（src/markdown/math-source.ts）。created 2026-12-24 by Claude Code（会话 wxhw-kb2；工单 keyboard 第 2 刀）
import { describe, it, eq, assert } from "./runner.mjs";
import { compile } from "../src/markdown/compile.ts";
import { formulas } from "../src/markdown/math-at.ts";
import { mathSource } from "../src/markdown/math-source.ts";
import { apply, open, stops, texOf } from "../src/formula/edit.ts";
import { act, formulas as randomFormulas, random } from "./formula-random.mjs";

const all = (text) => [...formulas(compile(text).spans)];
const patch = (text, e) => text.slice(0, e.from) + e.insert + text.slice(e.to);
/** 第 n 条公式换成 tex 之后的原文。写不进去 = null。 */
const write = (text, tex, n = 0) => { const e = mathSource(text, all(text)[n].from).write(tex); return e && patch(text, e); };
/** 点进第 n 条，光标放到 was 后面，退一格，写 now，再写回去。 */
const edit = (text, was, now, n = 0) => {
  const m = mathSource(text, all(text)[n].from), at = m.tex.indexOf(was) + was.length;
  let s = open(m.tex, stops(m.tex).find((c) => c.at === at));   // 同一个字数上先到的是标里面的末尾
  s = apply(s, { type: "backspace" }).state;
  s = apply(s, { type: "insert", tex: now }).state;
  const e = m.write(texOf(s));
  return e && patch(text, e);
};

const FORMS = [
  ["$…$", "前 $J_m^a$ 后"],
  ["\\(…\\)", "前 \\( J_m^a \\) 后"],
  ["$$…$$ 一行", "$$ J_m^a $$"],
  ["\\[…\\] 一行", "\\[J_m^a\\]"],
  ["$$…$$ 夹在字里", "前 $$J_m^a$$ 后"],
  ["$$ 三行", "前\n$$\nJ_m^a\n$$\n后"],
  ["\\[ 三行", "\\[\n  J_m^a  \n\\]"],
  ["引用里", "> 前\n> $$\n> J_m^a\n> $$\n> 后 $x$"],
  ["列表里", "- 前\n  \\[\n  J_m^a\n  \\]\n- 后 $x$"],
  ["引用套列表", "> 1. $$\n>    J_m^a\n>    $$"],
  ["标题", "## 题 $J_m^a$"],
  ["粗体里", "**前 $J_m^a$ 后**"],
  ["表格", "| 甲 | 乙 |\n|---|---|\n| $x$ | $\\|J_m^a\\|$ |"],
  ["链接里", "[看 $J_m^a$](http://x.y)"],
  ["陌生命令", "$ x$ 前 $\\foo{a}[b] J_m^a \\mystery  y$ 后 `$J_m^a$`"],
];

describe("公式写回原文", () => {
  for (const [name, text] of FORMS) it(`${name}：只进出一个字不变；改一个指标只动那一个字`, () => {
    const n = all(text).findIndex((s) => s.box.tex.includes("J_m^a")), m = mathSource(text, all(text)[n].from), same = m.write(texOf(open(m.tex)));
    eq(patch(text, same), text);
    eq(same.to - same.from + same.insert.length, 0);
    const at = text.indexOf("J_m^a") + 2;
    eq(edit(text, "J_m", "n", n), text.slice(0, at) + "n" + text.slice(at + 1));
    eq(JSON.stringify(m.write(m.tex.replace("J_m", "J_n"))), JSON.stringify({ from: at, to: at + 1, insert: "n" }));
  });
  it("改空 = 连定界符整条拿掉；每次从打开时的原文算，再写上字定界符还在", () => {
    eq(write("前 $x$ 后", ""), "前  后");
    eq(write("前\n$$\nx\n$$\n后", " "), "前\n\n后");
    eq(write("> \\[\n> x\n> \\]", ""), "> ");
    eq(write("| a |\n|---|\n| $x$ |", ""), "| a |\n|---|\n|  |");
    eq(write("$x$ 和 $y$", "", 1), "$x$ 和 ");
    eq(write("\\(x\\)", "y"), "\\(y\\)");
  });
  it("几行的公式：删空一行不留空行；行首的前缀跟着各自的行", () => {
    eq(write("> $$\n> a\n> +b\n> $$", "\n+b"), "> $$\n> +b\n> $$");
    eq(write("$$\na\n+b\n+c\n$$", "a\n\n+c"), "$$\na\n+c\n$$");
    eq(write("> $$\n> a\n>  +b\n>+c\n> $$", "a\n +b+c"), "> $$\n> a\n>  +b+c\n> $$");
    eq(write("$$a\n+b$$", "a\n+c"), "$$a\n+c$$");
  });
  it("表格里新写的竖线照样转义", () => {
    eq(write("| 甲 | 乙 |\n|---|---|\n| $a$ | b |", "|a|"), "| 甲 | 乙 |\n|---|---|\n| $\\|a\\|$ | b |");
    eq(write("$a$", "|a|"), "$|a|$");
  });
  it("两头多出来的空白去掉，$ 才还是公式", () => eq(write("$a b$", " b"), "$b$"));
  it("写进去就不再是这一条了：不接", () => {
    for (const [text, tex] of [["$a$", "a$b"], ["$a$", "a\\ "], ["$$a$$", "a\nb"], ["\\(a\\)", "a\\)b"], ["$a$", "`x`"], ["| $a$ |\n|---|", "\\|a\\|"]]) eq(write(text, tex), null, `${text} ← ${tex}`);
  });
  it("那里没有公式", () => {
    eq(mathSource("前 $x$", 0), null);
    eq(mathSource("`$x$`", 1), null);
  });
  it("随机公式、随机动作：每一步写回去再编译，正是那条公式，外面逐字不变", () => {
    const rnd = random(21), WRAPS = [["前 $", "$ 后 $z$"], ["> 前 \\(", "\\) 后"], ["甲\n\n$$\n", "\n$$\n\n乙 $z$"], ["- \\[ ", " \\]\n- 乙"], ["| 甲 | $", "$ |\n|---|---|\n| $z$ | 乙 |"]];
    let wrote = 0, refused = 0;
    for (const f of randomFormulas(120, 22)) for (const [head, tail] of WRAPS) {
      const cell = head.startsWith("|"), text = head + (cell ? f.trim().replaceAll("|", "\\|") : f.trim()) + tail;
      const n = all(text).find((s) => s.from < head.length && s.to > head.length);
      if (!n || n.box.tex !== f.trim()) continue;   // \| 前面正好是反斜杠这类：编译就不当它是这条公式
      const m = mathSource(text, n.from);
      let s = open(m.tex);
      for (let k = 0; k < 6; k++) {
        const r = apply(s, act(rnd, s));
        if (r.did === "leave") break;
        s = r.state;
        const tex = texOf(s), e = m.write(tex);
        if (!e) { refused++; continue; }
        wrote++;
        if (!tex.trim()) continue;
        const next = patch(text, e);
        assert(next.startsWith(head) && next.endsWith(tail), `${text}\n→ ${next}`);
        eq(all(next).find((x) => x.from === n.from)?.box.tex, tex.trim(), next);
      }
    }
    assert(wrote > 1500 && refused < wrote * 0.08, `wrote ${wrote}, refused ${refused}`);
  });
});
