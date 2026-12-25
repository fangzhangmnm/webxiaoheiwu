// Markdown 页的四个键（工单 markdown-paper 第 3 刀）：回车、退格、Tab、Shift+Tab 的纯函数。真的按键在 probe/md-indent。
//   created 2026-12-25 by Claude Code（会话 wxhw-paper3）；回车那几条原来在 markdown-view.test.mjs（会话 wxhw-paper2）
import { describe, it, eq } from "./runner.mjs";
import { backspace, indent, newline, outdent, withLeftBehind } from "../src/markdown/indent.ts";

// 「|」= 光标，两个 = 选中的一段；「·」= 空格，「→」= 制表符
const plain = (s) => s.replaceAll("·", " ").replaceAll("→", "\t");
const read = (marked) => { const [a, b, c] = plain(marked).split("|"); return c === undefined ? { text: a + b, from: a.length, to: a.length } : { text: a + b + c, from: a.length, to: a.length + b.length }; };
const draw = (text, s, e) => (s === e ? `${text.slice(0, s)}|${text.slice(s)}` : `${text.slice(0, s)}|${text.slice(s, e)}|${text.slice(e)}`);
/** 依次按几个键，光标可以在中间挪（写一个新的带「|」的样子 = 挪过去）。 */
function press(marked, ...keys) {
  let { text, from, to } = read(marked), blank = null;
  for (const key of keys) {
    const k = typeof key === "string" ? { from, to, insert: key, start: from + key.length, end: from + key.length, blank: null } : key(text, from, to);
    if (!k) return "不归它";
    const e = withLeftBehind(text, blank, k);
    text = text.slice(0, e.from) + e.insert + text.slice(e.to); from = e.start; to = e.end; blank = e.blank;
  }
  return draw(text, from, to);
}
const is = (marked, keys, want) => eq(press(marked, ...[keys].flat()), plain(want), marked);

describe("markdown 四个键：回车", () => {
  it("换一行；选中的换掉", () => { is("甲|乙", newline, "甲\n|乙"); is("# 标题|", newline, "# 标题\n|"); is("|- 甲", newline, "\n|- 甲"); is("甲|乙|丙", newline, "甲\n|丙"); });
  it("照抄这一行开头的空白，制表符也照抄；不续 - 、编号、> 、任务框；围栏里一样", () => {
    is("····甲|", newline, "····甲\n····|"); is("→甲|乙", newline, "→甲\n→|乙"); is("上\n··下|", newline, "上\n··下\n··|");
    is("····- 甲|", newline, "····- 甲\n····|"); is("3. 甲|", newline, "3. 甲\n|"); is("> 甲|", newline, "> 甲\n|"); is("- [ ] 甲|", newline, "- [ ] 甲\n|"); is("```\n··let|", newline, "```\n··let\n··|");
  });
  it("光标停在空白中间：只抄左边的", () => { is("··|··甲", newline, "··\n··|··甲"); is("|····甲", newline, "\n|····甲"); });
});
describe("markdown 四个键：退格", () => {
  it("光标前面只有空白：退到上一个 4 的倍数", () => { is("········|甲", backspace, "····|甲"); is("······|甲", backspace, "····|甲"); is("···|甲", backspace, "|甲"); is("····|····甲", backspace, "|····甲"); is("甲\n·····|", backspace, "甲\n····|"); is("→|甲", backspace, "|甲"); is("····→|甲", backspace, "····|甲"); });
  it("光标前面有字、在行首、选中了一段：不归它，照常删", () => { for (const s of ["····甲|", "- |甲", "|甲", "甲\n|乙", "|····|甲", ">·|甲"]) is(s, backspace, "不归它"); });
});
describe("markdown 四个键：Tab", () => {
  it("从光标那一列补到下一个 4 的倍数；汉字占两列", () => { is("|甲", indent, "····|甲"); is("··|甲", indent, "····|甲"); is("ab|c", indent, "ab··|c"); is("甲|", indent, "甲··|"); is("甲乙|", indent, "甲乙····|"); is("- |甲", indent, "- ··|甲"); });
  it("只有空白的行：一次一级，不看上面缩进多少", () => { is("········甲\n|", indent, "········甲\n····|"); is("········甲\n|", [indent, indent], "········甲\n········|"); is("甲\n|··", indent, "甲\n····|"); is("········甲\n········|", indent, "········甲\n············|"); is("甲\n|", indent, "甲\n····|"); is("|", indent, "····|"); is("→甲\n|", indent, "→甲\n····|"); });
  it("选了几行、正好一整行：各缩进一级，空行不动，末尾停在行首的那一行不算", () => { is("|甲\n\n··乙|", indent, "|····甲\n\n····乙|"); is("|甲|", indent, "|····甲|"); is("|甲\n|乙", indent, "|····甲\n|乙"); is("一|甲\n乙|二", indent, "····一|甲\n····乙|二"); is("····|甲\n→乙|", indent, "····|····甲\n········乙|"); });
  it("一行里选了一截：换成空格", () => { is("ab|cd|e", indent, "ab··|e"); is("|甲|乙", indent, "····|乙"); });
});
describe("markdown 四个键：Shift+Tab", () => {
  it("整行退一级，不看光标在哪", () => { is("········甲|乙", outdent, "····甲|乙"); is("······|甲", outdent, "····|甲"); is("··甲|", outdent, "甲|"); is("|····甲", outdent, "|甲"); is("····- 甲|", outdent, "- 甲|"); is("→甲|", outdent, "甲|"); });
  it("选区碰到的每一行；没选中的下属不动；没有可退的 = 什么都不改", () => { is("····|甲\n········乙|\n········丙", outdent, "|甲\n····乙|\n········丙"); is("甲\n····|乙\n|····丙", outdent, "甲\n|乙\n|····丙"); is("甲|乙", outdent, "不归它"); });
});
describe("markdown 四个键：程序补的空白", () => {
  it("没在上面打字就再回车：那一行的空白删掉，新的一行照样带着", () => { is("····甲|", [newline, newline], "····甲\n\n····|"); is("····甲|", [newline, newline, newline, "乙"], "····甲\n\n\n····乙|"); is("····甲|\n丙", [newline, newline], "····甲\n\n····|\n丙"); is("|", [indent, newline], "\n····|"); });
  it("打了字、退过格就留着；人自己打的空白不删", () => { is("····甲|", [newline, "乙", newline], "····甲\n····乙\n····|"); is("········甲|", [newline, backspace, newline], "········甲\n····\n····|"); is("····|", newline, "····\n····|"); });
  it("样稿的前半：退格出来一级，全程没有多出来的空白", () => is("········先保留原式。|", [newline, backspace, "小结", newline, backspace, "另起一件事"], "········先保留原式。\n····小结\n另起一件事|"));
});
