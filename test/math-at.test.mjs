// 光标在哪条公式里（src/markdown/math-at.ts）。created 2026-12-24 by Claude Code（会话 wxhw-md6；工单 markdown-epoch 第 6 刀）
//   原文里 ‸ = 光标；两个 ‸ = 选区的两头。
import { describe, it, eq } from "./runner.mjs";
import { compile } from "../src/markdown/compile.ts";
import { completions, mathAt } from "../src/markdown/math-at.ts";

/** 「行内 / 单独一行：公式」，还没关上的后面加 …；不在公式里 = null。顺带核位置：from 是定界符的开头，没关上的 to = 光标。 */
function at(marked) {
  const [a, b, c] = marked.split("‸"), text = a + b + (c ?? ""), start = a.length, end = c == null ? start : start + b.length;
  const here = mathAt(text, compile(text), start, end);
  if (!here) return null;
  eq(/^(\$|\\[([])/.test(text.slice(here.from)), true, `${marked}: from`);
  if (here.open) eq(here.to, start, `${marked}: to`);
  return `${here.display ? "$$" : "$"} ${here.tex.trim().replaceAll("\n", "⏎")}${here.open ? " …" : ""}`;
}
const all = (cases) => { for (const [marked, expected] of cases) eq(at(marked), expected, marked); };

describe("光标在哪条公式里：关上了的", () => {
  it("四种写法，光标在里面、紧跟在后面都算，在前面、隔开了不算", () => all([
    ["设 $x^‸2$ 为", "$ x^2"], ["设 $x^2$‸ 为", "$ x^2"], ["设 $‸x^2$ 为", "$ x^2"], ["设 ‸$x^2$ 为", null], ["设 $x^2$ ‸为", null], ["‸设 $x^2$ 为", null],
    ["设 \\(a‸b\\) 为", "$ ab"], ["\\[a‸b\\]", "$$ ab"], ["\\[ab\\]‸", "$$ ab"], ["$$\na‸b\n$$", "$$ ab"], ["$$\nab\n$$‸", "$$ ab"], ["$$\nab\n$$\n‸", null],
  ]));
  it("挨着的两条，各归各", () => all([["$a$‸$b$", "$ a"], ["$a$ $b‸$", "$ b"], ["$a$ 和 $b‸$", "$ b"], ["$a$ ‸和 $b$", null], ["$a$$b‸$", null]]));   // 最后一个：中间的 $$ 连着，成品里 b 也不是公式
  it("列表、引用、标题、表格里", () => all([
    ["- 一\n- $a‸$", "$ a"], ["> $a‸$", "$ a"], ["# 标题 $a‸$", "$ a"], ["|甲|乙|\n|-|-|\n|1|$a‸$|", "$ a"], ["|甲|$b‸$|\n|-|-|\n|1|$a$|", "$ b"], ["|甲|乙|\n|-|-|\n|1‸|$a$|", null],
  ]));
  it("选区两头都在同一条里才算", () => all([["$a‸b‸c$", "$ abc"], ["‸$abc$‸", null], ["$a‸$ 和 $b‸$", null], ["字‸字 $a‸b$", null]]));
  it("代码里的 $ 不是公式", () => all([["`$a‸$`", null], ["|甲|`$a‸$`|\n|-|-|", null], ["```\n$a‸$\n```", null], ["```\n$$\na‸", null]]));
});

describe("光标在哪条公式里：还没关上的", () => {
  it("四种写法，从左往右写到一半", () => all([
    ["设 $x^2‸", "$ x^2 …"], ["设 \\(x^2‸", "$ x^2 …"], ["\\[\nx^2‸", "$$ x^2 …"], ["$$\nx^2 +‸", "$$ x^2 + …"], ["$$\na\\\\\nb‸", "$$ a\\\\⏎b …"], ["$$x‸", "$$ x …"],
  ]));
  it("后面还有字、还有别的公式", () => all([
    ["设 $x^2‸ 为正", "$ x^2 …"], ["设 $x‸ 与 $y$ 同号", "$ x …"], ["先 $a$ 再 $b‸", "$ b …"], ["先 $a$ 再‸", null], ["$$\nx‸\n\n后面一段", "$$ x …"],
  ]));
  it("末尾刚打了一个反斜杠：不拿它去吃补上的那一头", () => all([["$a+\\‸", "$ a+ …"], ["$$\na \\\\‸", "$$ a \\\\ …"], ["$a_{\\alp‸", "$ a_{\\alp …"]]));
  it("列表、引用里，和以减号开头的一行", () => all([["- 一\n\n  $$\n  a‸", "$$ a …"], ["> $$\n> a‸", "$$ a …"], ["\\[\na\n- c‸", "$$ a⏎- c …"], ["- 一\n    $a‸", "$ a …"], ["    $a‸", "$ a …"]]));
  it("像价钱、像平常的话，不弹", () => all([["一共 $20‸", null], ["花了 $20 买书‸", null], ["$这不是‸", null], ["it costs $five dollars‸", null], ["$‸", null], ["$$‸", null], ["$$\n‸", null]]));
  it("空行隔开就不是同一条了；代码块里不弹", () => all([["$$\na\n\nb‸", null], ["$a\n\nb‸", null], ["```\n$a‸", null]]));
});

describe("写到一半的公式补全", () => {
  it("花括号、环境、left 按顺序关上", () => {
    for (const [tex, whole] of [
      ["\\frac{a", "\\frac{a}"], ["\\frac{a}{b", "\\frac{a}{b}"], ["\\left(\\frac{a", "\\left(\\frac{a}\\right."], ["\\begin{pmatrix} a & b", "\\begin{pmatrix} a & b\\end{pmatrix}"],
      ["\\begin{cases} x^{2", "\\begin{cases} x^{2}\\end{cases}"], ["\\{a", "\\{a"], ["a}", "a}"], ["\\leftarrow", "\\leftarrow"], ["\\left(a\\right)", "\\left(a\\right)"], ["x^2", "x^2"],
    ]) eq(completions(tex)[0], whole, tex);
  });
  it("还缺的那一格：在光标这里、在补上的第一个括号后面，都试", () => {
    for (const [tex, whole] of [["x^", "x^{}"], ["\\sqrt{\\frac{a", "\\sqrt{\\frac{a}{}}"], ["\\frac{a}", "\\frac{a}{}"], ["\\left(\\frac", "\\left(\\frac{}{}\\right."]]) eq(completions(tex).includes(whole), true, `${tex}: ${completions(tex).join("  ")}`);
  });
});
