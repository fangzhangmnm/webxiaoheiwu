// 写代码的键（工单 keyboard 第 11 刀）：语言数据、关键词、开块、收块、换一支、候选。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
import { describe, it, eq, assert } from "./runner.mjs";
import { DIGITS, GENERIC, LANGUAGES, languageOf, POINTS } from "../src/code/languages.ts";
import { branch, closeBlock, complete, openBlock, type, typing } from "../src/code/keys.ts";
import { newline, outdent } from "../src/markdown/indent.ts";

const [py, c, jl] = ["python", "c", "julia"].map(languageOf);
// 「|」= 光标，两个 = 选中的一段。代码从 top 起（缺省 0）
const OPEN = Symbol("开块"), CLOSE = Symbol("收块"), ENTER = Symbol("回车"), OUT = Symbol("退一级");
const alt = (n = 0) => ({ alt: n });
function press(lang, marked, keys, top = 0) {
  const [a, b, d] = marked.split("|"); let text = a + b + (d ?? ""), from = a.length, to = d === undefined ? from : from + b.length;
  for (const key of keys) {
    const e = key === OPEN ? openBlock(text, from, to, lang) : key === CLOSE ? closeBlock(text, from, to, top, lang) : key === ENTER ? newline(text, from, to) : key === OUT ? outdent(text, from, to) : typeof key === "object" ? branch(text, from, to, top, lang, lang.branches[key.alt]) : type(text, from, to, key);
    text = text.slice(0, e.from) + e.insert + text.slice(e.to); from = e.start; to = e.end;
    if (e.blank !== null) assert(/^[ \t]+$/.test(text.slice(e.blank, from)) && (e.blank === 0 || text[e.blank - 1] === "\n"), "blank 指着刚补的那行空白");
  }
  return `${text.slice(0, from)}|${text.slice(to)}`;
}
const is = (lang, marked, keys, want, top) => eq(press(lang, marked, keys, top), want);

describe("写代码 · 语言数据", () => {
  const all = [...LANGUAGES, GENERIC];
  it("可打印的 ASCII 每一个都有位置：字母、数字在主键上，符号在主键或者角上", () => {
    for (const l of all) {
      const have = new Set([...DIGITS, ...POINTS, ...l.symbols].flat());
      eq([...Array(94)].map((_, i) => String.fromCharCode(33 + i)).filter((x) => !/[a-z]/i.test(x) && !have.has(x)).join(""), "", l.id);
    }
  });
  it("符号排十一格，一格两个字，不重样；前四格和 = _ \" 每种语言在同一个位置", () => {
    for (const l of all) {
      eq(l.symbols.length, 11, l.id); assert(l.symbols.every((x) => x.length === 2 && x.every((s) => s?.length === 1)), l.id); eq(new Set(l.symbols.flat()).size, 22, l.id);
      eq(l.symbols.map((x) => x[0]).filter((_, i) => i < 4 || (i > 4 && i < 8)).join(""), `()[]=_"`, l.id);
    }
  });
  it("名字、关键词不重复，名字都是小写", () => {
    const names = LANGUAGES.flatMap((l) => l.names); eq(new Set(names).size, names.length); assert(names.every((n) => n === n.toLowerCase()));
    for (const l of LANGUAGES) { const w = [...l.words.map((x) => x.trim()), ...l.more]; eq(new Set(w).size, w.length, l.id); }
  });
  it("Python 的关键词齐（keyword.kwlist）", () => {
    const have = new Set([...py.words.map((w) => w.trim()), ...py.more]);
    eq("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" ").filter((w) => !have.has(w)).join(" "), "");
  });
  it("围栏上的各种写法；认不得、没写 = 通用的", () => {
    for (const n of ["python", "Python", "py", "{python}", "{.python", "python:a.py", "python{1,3}", "python,linenos"]) eq(languageOf(n).id, "python", n);
    eq([languageOf("C").id, languageOf("jl").id, languageOf("{julia}").id].join(), "c,julia,julia");
    for (const n of ["", "c++", "cobol", "pythonic", "{}"]) eq(languageOf(n), GENERIC, n);
  });
});

describe("写代码 · 照键一下一下按（设计稿的三段）", () => {
  it("Python：开块、开块、收块、return", () => is(py, "|", ["def ", "gcd", "(", "a", ",", " ", "b", ")", OPEN, "while ", "b", OPEN, "a, b = b, a % b", CLOSE, "return ", "a"], "def gcd(a, b):\n    while b:\n        a, b = b, a % b\n    return a|"));
  it("C：for 里一句，收块，回车接着写", () => is(c, "|", ["for (", "int ", "i = 0; i < n; i++", ")", OPEN, "s += a[i];", CLOSE, ENTER, "return ", "s;"], "for (int i = 0; i < n; i++) {\n    s += a[i];\n}\nreturn s;|"));
  it("Julia：if、else、end", () => is(jl, "|", ["if ", "x > 0", OPEN, "y = 1", alt(), "y = 2", CLOSE], "if x > 0\n    y = 1\nelse\n    y = 2\nend|"));
  it("换一支的三种写法；后面要写条件的停在词后面", () => {
    is(py, "if a:\n    b|", [alt(), "c"], "if a:\n    b\nelse:\n    c|"); is(py, "if a:\n    b|", [alt(1), "c", OPEN], "if a:\n    b\nelif c:\n    |");
    is(c, "if (a) {\n    b;|", [alt()], "if (a) {\n    b;\n} else {\n    |"); is(c, "if (a) {\n    b;|", [alt(1), "c)", OPEN], "if (a) {\n    b;\n} else if (c) {\n    |");
    is(jl, "try\n    b|", [alt(2), " e", ENTER], "try\n    b\ncatch e\n|");
  });
});

describe("写代码 · 收块退到哪", () => {
  it("外面那一层照抄：两格缩进、制表符、列表里的围栏都对得上开头那一行", () => {
    is(c, "if (a) {\n  b;|", [CLOSE], "if (a) {\n  b;\n}|"); is(c, "\tif (a) {\n\t\tb;|", [CLOSE], "\tif (a) {\n\t\tb;\n\t}|"); is(c, "\tif (a)|", [OPEN], "\tif (a) {\n\t\t|");
    const list = "- 甲\n  ```python\n  "; is(py, `${list}if a|`, [OPEN, "b", CLOSE], `${list}if a:\n      b\n  |`, list.length - 2);
  });
  it("只有空白的行：就在这一行退，不多一行；连着收两次", () => {
    is(py, "def f():\n    if a:\n        b\n        |", [CLOSE], "def f():\n    if a:\n        b\n    |"); is(py, "def f():\n    if a:\n        b|", [CLOSE, CLOSE], "def f():\n    if a:\n        b\n|");
    is(c, "f() {\n    if (a) {\n        b;|", [CLOSE, CLOSE], "f() {\n    if (a) {\n        b;\n    }\n}|"); is(jl, "if a\n    b\n    |", [alt()], "if a\n    b\nelse\n    |"); is(c, "if (a) {\n  |  ", [CLOSE], "if (a) {\n}|");
  });
  it("空行、注释、预处理不算一层", () => {
    is(c, "f() {\n    if (a) {\n#ifdef X\n// 注\n\n        b;|", [CLOSE], "f() {\n    if (a) {\n#ifdef X\n// 注\n\n        b;\n    }|"); is(py, "def f():\n    if a:\n# 注\n        b|", [CLOSE], "def f():\n    if a:\n# 注\n        b\n    |");
  });
  it("已经在最外面：照样换行、写收尾；不看围栏外面的字", () => { is(c, "a;|", [CLOSE], "a;\n}|"); is(py, "正文\n```\n  a|", [CLOSE], "正文\n```\n  a\n  |", 7); });
  it("有选区：先换掉选中的", () => { is(py, "if a|bc|", [OPEN], "if a:\n    |"); is(py, "if a:\n    |bc|", [CLOSE], "if a:\n|"); is(c, "x |ab| y", ["if ("], "x if (| y"); });
});

describe("写代码 · 词", () => {
  it("开头的空格：前面已经是空白、在一行最前面就不写", () => { is(py, "for x|", [" in "], "for x in |"); is(py, "for x |", [" in "], "for x in |"); is(py, "a\n|", [" in "], "a\nin |"); is(c, "if (a) |", [OPEN], "if (a) {\n    |"); is(c, "    |", [OPEN], "    {\n        |"); });
  it("正在打的词：数字开头、在词中间、中文都不算", () => { eq([["a.fo", 4], ["3x", 2], ["foo", 2], ["a ", 2], ["# 注释fo", 6], ["x1", 2]].map(([s, at]) => typing(s, at)).join(), "2,,,,4,0"); });
  const words = (marked, lang = py, limit = 9) => complete(marked.replace("|", ""), marked.indexOf("|"), lang, limit).join(" ");
  it("出现过的在前，离光标近的先；再是关键词；大小写一样的先", () => {
    eq(words("result = reader\nre| = request"), "reader result request return"); eq(words("Node = n0\nn|"), "n0 not nonlocal Node None"); eq(words("total\ntotal\ntot|"), "total");
  });
  it("正打着的这个不算，数字、中文不进；最多几个", () => { eq(words("ab ab| ab"), ""); eq(words("x 注释xa 9xb\nx|"), "xa"); eq(words("aa ab ac ad\na|", py, 2), "ad ac"); });
  it("Julia 的 push!；别的语言不带", () => { eq(words("push!(a)\npu|", jl), "push! public"); eq(words("push!(a)\npu|", GENERIC), "push"); });
});
