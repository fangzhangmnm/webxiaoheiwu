// 写代码的键（工单 keyboard 第 11、12 刀）：语言数据、候选里的词。真的按键在 probe/code-keys。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
import { describe, it, eq, assert } from "./runner.mjs";
import { DIGITS, GENERIC, LANGUAGES, languageOf, POINTS } from "../src/code/languages.ts";
import { complete, typing } from "../src/code/words.ts";
import { lineAway } from "../src/input/field.ts";

const [py, c, jl] = ["python", "c", "julia"].map(languageOf);
describe("写代码 · 语言数据", () => {
  const all = [...LANGUAGES, GENERIC];
  it("可打印的 ASCII 每一个都有位置：字母、数字在主键上，符号在主键或者角上", () => {
    for (const l of all) {
      const have = new Set([...DIGITS, ...POINTS, ...l.symbols].flat());
      eq([...Array(94)].map((_, i) => String.fromCharCode(33 + i)).filter((x) => !/[a-z]/i.test(x) && !have.has(x)).join(""), "", l.id);
    }
  });
  it("符号排、数字排各十一格；符号排不重样，各语言只有第五格不一样", () => {
    eq(DIGITS.length, 11);
    for (const l of all) {
      eq(l.symbols.length, 11, l.id); assert(l.symbols.every((x) => x.length === 2 && x.every((s) => s?.length === 1)), l.id); eq(new Set(l.symbols.flat()).size, 22, l.id);
      eq(l.symbols.filter((_, i) => i !== 4).join(" "), GENERIC.symbols.filter((_, i) => i !== 4).join(" "), l.id); eq([...l.symbols[4]].sort().join(""), ":;", l.id);
    }
  });
  it("固定的词六个；if、else、for、return 在各语言里同一个位置", () => {
    for (const l of LANGUAGES) { eq(l.words.length, 6, l.id); eq([0, 1, 2, 5].map((i) => l.words[i].replace(/[ (]+$/, "")).join(), "if,else,for,return", l.id); }
  });
  it("名字、关键词不重复，名字都是小写", () => {
    const names = LANGUAGES.flatMap((l) => l.names); eq(new Set(names).size, names.length); assert(names.every((n) => n === n.toLowerCase()));
    for (const l of LANGUAGES) { const w = [...l.words, ...l.idle, ...l.more].map((x) => x.replace(/[ (]+$/, "")); eq(new Set(w).size, w.length, l.id); }
  });
  it("Python 的关键词齐（keyword.kwlist）", () => {
    const have = new Set([...py.words, ...py.idle, ...py.more].map((w) => w.trim()));
    eq("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" ").filter((w) => !have.has(w)).join(" "), "");
  });
  it("围栏上的各种写法；认不得、没写 = 通用的", () => {
    for (const n of ["python", "Python", "py", "{python}", "{.python", "python:a.py", "python{1,3}", "python,linenos"]) eq(languageOf(n).id, "python", n);
    eq([languageOf("C").id, languageOf("jl").id, languageOf("{julia}").id].join(), "c,julia,julia");
    for (const n of ["", "c++", "cobol", "pythonic", "{}"]) eq(languageOf(n), GENERIC, n);
  });
});

describe("写代码 · 词", () => {
  it("正在打的词：数字开头、在词中间、中文都不算", () => { eq([["a.fo", 4], ["3x", 2], ["foo", 2], ["a ", 2], ["# 注释fo", 6], ["x1", 2]].map(([s, at]) => typing(s, at)).join(), "2,,,,4,0"); });
  const words = (marked, lang = py, limit = 9) => complete(marked.replace("|", ""), marked.indexOf("|"), lang, limit).join(" ");
  it("出现过的在前，离光标近的先；再是关键词；大小写一样的先", () => {
    eq(words("result = reader\nre| = request"), "reader result request return"); eq(words("Node = n0\nn|"), "n0 not nonlocal Node None"); eq(words("total\ntotal\ntot|"), "total");
  });
  it("正打着的这个不算，数字、中文不进；最多几个", () => { eq(words("ab ab| ab"), ""); eq(words("x 注释xa 9xb\nx|"), "xa"); eq(words("aa ab ac ad\na|", py, 2), "ad ac"); });
  it("Julia 的 push!；别的语言不带", () => { eq(words("push!(a)\npu|", jl), "push! public"); eq(words("push!(a)\npu|", GENERIC), "push"); });
});
describe("写代码 · 上下一行（普通文本框）", () => {
  const go = (marked, dir) => { const t = marked.replace("|", ""), at = lineAway(t, marked.indexOf("|"), dir); return t.slice(0, at) + "|" + t.slice(at); };
  it("同一个位置；那一行短就到行尾；空行也算一行", () => { eq(go("abc\nde|f", -1), "ab|c\ndef"); eq(go("a\ndef|", -1), "a|\ndef"); eq(go("\nab|", -1), "|\nab"); eq(go("|\nabc", 1), "\n|abc"); eq(go("ab|c\n\nd", 1), "abc\n|\nd"); eq(go("a|b\ncde", 1), "ab\nc|de"); });
  it("没有上一行到头，没有下一行到尾", () => { eq(go("ab|c", -1), "|abc"); eq(go("a|bc", 1), "abc|"); eq(go("|", 1), "|"); });
});
