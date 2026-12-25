// 编程语言的数据：键面上摆什么、三个管「块」的键写什么。加一种语言 = 加一份，不动程序。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
//   工单 ai-docs/workorders/keyboard.md 第 11 刀；为什么这样排 = ai-docs/20261225-code-keyboard-design.md。算「落什么字」在 keys.ts。
//   键位是试案，要改只改这里。不碰界面，也不认识 wxhw 的稿子。

/** 一格：主键上的字、角上的字（⇧）。 */
export type Cell = readonly [main: string, corner: string];
export interface Language {
  readonly id: string;
  /** 围栏上会写的名字，全小写。 */
  readonly names: readonly string[];
  /** 符号排，十一格。 */
  readonly symbols: readonly Cell[];
  /** 摆成键的词，常用的在前；写的就是落下去的，连空格一起。开头的空格：光标前面已经是空白就不写（keys.ts 的 type）。 */
  readonly words: readonly string[];
  /** 其余的关键词：不摆键，打字时进候选。 */
  readonly more: readonly string[];
  /** 开块：写它，换行，深一级。 */
  readonly open: string;
  /** 收块：换行，退一级，写它。 */
  readonly close: string;
  /** 换一支：换行，退一级，写 text；opens = 后面不用写条件，接着开块。 */
  readonly branches: readonly { readonly text: string; readonly opens: boolean }[];
  /** 这样开头的行不算缩进（注释、预处理）：找外面那一层时跳过。 */
  readonly loose: readonly string[];
  /** 名字最后还可以跟的字（Julia 的 push!）。 */
  readonly tail: string;
}

/** 数字排：角上的字照美式实体键盘，每种语言一样。 */
export const DIGITS: readonly Cell[] = [["1", "!"], ["2", "@"], ["3", "#"], ["4", "$"], ["5", "%"], ["6", "^"], ["7", "&"], ["8", "*"], ["9", "("], ["0", ")"]];
/** 字母最后一排右边两格，每种语言一样。 */
export const POINTS: readonly Cell[] = [[",", "~"], [".", "?"]];

/** 「主键一排 / 角上一排」，一格一个字。前四格和 = _ " 在每种语言里位置一样。 */
const cells = (main: string, corner: string): Cell[] => { const c = corner.split(" "); return main.split(" ").map((m, i) => [m, c[i]!]); };
const list = (words: string): string[] => words.split(" ");

const python: Language = {
  id: "python", names: ["python", "py", "python3", "py3", "ipython"],
  symbols: cells(`( ) [ ] : = _ " ' * #`, "{ } < > ; + - ` \\ / |"),
  words: ["def ", "return ", "if ", " in ", "for ", "self", "import ", "None", " else ", "while ", "True", "False", " and ", " or ", "not ", "class ", "from ", " as ", "with ", " is ", "lambda "],
  more: list("assert async await break case continue del elif except finally global match nonlocal pass raise try type yield"),
  open: ":", close: "",
  branches: [{ text: "else", opens: true }, { text: "elif ", opens: false }, { text: "except", opens: false }, { text: "finally", opens: true }],
  loose: ["#"], tail: "",
};
const c: Language = {
  id: "c", names: ["c", "h"],
  symbols: cells(`( ) [ ] ; = _ " * - &`, "{ } < > : + | ' / \\ `"),
  words: ["if (", "return ", "int ", "for (", "while (", "void ", "const ", "char ", "NULL", "static ", "struct ", "double ", "float ", "unsigned ", "sizeof(", "#include ", "#define "],
  more: list("auto bool break case continue default do else enum extern goto inline long register restrict short signed switch typedef union volatile #if #ifdef #ifndef #elif #else #endif #undef #pragma"),
  open: " {", close: "}",
  branches: [{ text: "} else", opens: true }, { text: "} else if (", opens: false }],
  loose: ["#", "//"], tail: "",
};
const julia: Language = {
  id: "julia", names: ["julia", "jl"],
  symbols: cells(`( ) [ ] : = _ " ' ! \\`, "{ } < > ; + - ` * / |"),
  words: ["function ", "return ", "if ", "for ", " in ", "end", "while ", "nothing", "true", "false", "struct ", "using ", "const ", " where ", " do ", "begin", "let ", " isa ", "import "],
  more: list("abstract baremodule break catch ccall continue else elseif export finally global local macro missing module mutable primitive public quote try type"),
  open: "", close: "end",
  branches: [{ text: "else", opens: true }, { text: "elseif ", opens: false }, { text: "catch", opens: false }, { text: "finally", opens: true }],
  loose: ["#"], tail: "!",
};
/** 没写语言、或者还没有那一份数据：符号都打得到，块只管缩进，没有关键词。 */
export const GENERIC: Language = {
  id: "generic", names: [],
  symbols: cells(`( ) [ ] : = _ " ' * -`, "{ } < > ; + | ` \\ / #"),
  words: [], more: [], open: "", close: "", branches: [], loose: [], tail: "",
};
export const LANGUAGES: readonly Language[] = [python, c, julia];

/** 围栏上写的那个名字 → 哪一份数据。认 Python、{python}、{.python}、python:a.py、python{1,3} 这些写法；认不得 = 通用的。 */
export function languageOf(name: string): Language {
  const bare = /^[{.\s]*([^\s{}:,]*)/.exec(name)![1]!.toLowerCase();
  return LANGUAGES.find((l) => l.names.includes(bare)) ?? GENERIC;
}
