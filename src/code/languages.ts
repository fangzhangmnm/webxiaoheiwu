// 编程语言的数据：写代码的键面上摆什么。加一种语言 = 加一份，不动程序。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
//   工单 ai-docs/workorders/keyboard.md 第 11、12 刀；为什么这样排 = ai-docs/20261225-code-keyboard-design.md。
//   键上写什么就落什么，只是有的词后面带一个空格。没有「换行＋缩进＋补符号」合在一起的键：Tab 自己是一个键（仓主 2026-12-25「我满需要对tab的控制的，而不是一个派生的键」）。
//   键位是试案，要改只改这里。不碰界面，也不认识 wxhw 的稿子。

/** 一格：主键上的字、角上的字（⇧）；角上没有 = ""。 */
export type Cell = readonly [main: string, corner: string];
export interface Language {
  readonly id: string;
  /** 围栏上会写的名字，全小写。 */
  readonly names: readonly string[];
  /** 符号排，十一格。 */
  readonly symbols: readonly Cell[];
  /** 位置永远不动的六个词，写的就是落下去的，连空格一起。同一个意思在各语言里同一个位置。 */
  readonly words: readonly string[];
  /** 没在打词的时候摆在候选那半边的词，常用的在前。 */
  readonly idle: readonly string[];
  /** 其余的关键词：不摆，打字时进候选。 */
  readonly more: readonly string[];
  /** 名字最后还可以跟的字（Julia 的 push!）。 */
  readonly tail: string;
}

/** 「主键一排 / 角上一排」，一格一个字。 */
const cells = (main: string, corner: string): Cell[] => { const c = corner.split(" "); return main.split(" ").map((m, i) => [m, c[i]!]); };
/** 数字排，在符号排下面、挨着字母。角上照美式实体键盘。第十一格 = 下划线：写名字常用，不用按 ⇧。 */
export const DIGITS: readonly Cell[] = [...cells("1 2 3 4 5 6 7 8 9 0", "! @ # $ % ^ & * ( )"), ["_", ""]];
/** 字母最后一排右边两格，和平常的英文键盘一样。 */
export const POINTS: readonly Cell[] = [[",", "!"], [".", "?"]];
/** 符号排各语言一样，只有第五格跟语言走：冒号和分号谁常用谁在主键上。 */
const symbols = (fifth: ":" | ";"): Cell[] => cells(`( ) [ ] ${fifth} = " ' + - *`, `{ } < > ${fifth === ":" ? ";" : ":"} ~ \` \\ # | /`);
const list = (words: string): string[] => words.split(" ");

const python: Language = {
  id: "python", names: ["python", "py", "python3", "py3", "ipython"], symbols: symbols(":"),
  words: ["if ", "else", "for ", "in ", "def ", "return "],
  idle: ["self", "import ", "None", "while ", "True", "False", "not ", "and ", "or ", "class ", "from ", "elif ", "with ", "as "],
  more: list("assert async await break case continue del except finally global is lambda match nonlocal pass raise try type yield"), tail: "",
};
const c: Language = {
  id: "c", names: ["c", "h"], symbols: symbols(";"),
  words: ["if (", "else", "for (", "while (", "int ", "return "],
  idle: ["void ", "const ", "char ", "NULL", "static ", "struct ", "double ", "sizeof(", "#include ", "#define "],
  more: list("auto bool break case continue default do enum extern float goto inline long register restrict short signed switch typedef union unsigned volatile #if #ifdef #ifndef #elif #else #endif #undef #pragma"), tail: "",
};
const julia: Language = {
  id: "julia", names: ["julia", "jl"], symbols: symbols(":"),
  words: ["if ", "else", "for ", "end", "function ", "return "],
  idle: ["in ", "while ", "nothing", "true", "false", "struct ", "using ", "const ", "elseif ", "where ", "do ", "begin", "let "],
  more: list("abstract baremodule break catch ccall continue export finally global import isa local macro missing module mutable primitive public quote try type"), tail: "!",
};
/** 没写语言、或者还没有那一份数据：符号都打得到，没有关键词。 */
export const GENERIC: Language = { id: "generic", names: [], symbols: symbols(":"), words: [], idle: [], more: [], tail: "" };
export const LANGUAGES: readonly Language[] = [python, c, julia];

/** 围栏上写的那个名字 → 哪一份数据。认 Python、{python}、{.python}、python:a.py、python{1,3} 这些写法；认不得 = 通用的。 */
export function languageOf(name: string): Language {
  const bare = /^[{.\s]*([^\s{}:,]*)/.exec(name)![1]!.toLowerCase();
  return LANGUAGES.find((l) => l.names.includes(bare)) ?? GENERIC;
}
