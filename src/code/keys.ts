// 写代码的键落什么字：关键词、开块、收块、换一支，和候选里给哪些词。纯函数，不碰 DOM。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
//   工单 ai-docs/workorders/keyboard.md 第 11 刀。每个键算成一处改动（KeyEdit），所以撤销也是一步。语言之间的差别全在 languages.ts。
import { columns, endOf, isBlank, lead, startOf, STEP, type KeyEdit } from "../markdown/indent.ts";
import type { Language } from "./languages.ts";

/** 代码的正文从稿子的第几个字起：找外面那一层时不越过它。 */
type Top = number;
const put = (from: number, to: number, insert: string, blank: number | null = null): KeyEdit => ({ from, to, insert, start: from + insert.length, end: from + insert.length, blank });
/** 深一级：照抄这一行的空白再加四格；用制表符缩进的加一个制表符。 */
const deeper = (space: string): string => space + (space.endsWith("\t") ? "\t" : " ".repeat(STEP));
/** 写在 at 后面的 text：前面已经是空白（或者在一行最前面），text 开头的空格就不写。 */
const after = (source: string, at: number, text: string): string => (isBlank(source.slice(at - 1, at)) || at === startOf(source, at) ? text.replace(/^ +/, "") : text);

/** 关键词、符号：写的就是键上那个。选中的换掉。 */
export const type = (source: string, from: number, to: number, text: string): KeyEdit => put(from, to, after(source, from, text));

/** 开块：写开头的符号，换行，深一级。 */
export function openBlock(source: string, from: number, to: number, lang: Language): KeyEdit {
  const line = startOf(source, from), space = deeper(lead(source.slice(line, from))), head = after(source, from, lang.open);
  return put(from, to, `${head}\n${space}`, from + head.length + 1);
}

/** 外面那一层的空白 = 往上第一个比这一行靠左的行的，照抄。空行、注释、预处理不算；到 top 还没有 = 已经在最外面，不动。 */
function outer(source: string, line: number, top: Top, space: string, lang: Language): string {
  for (let end = line - 1; end >= top;) {
    const start = startOf(source, end), text = source.slice(start, end), own = lead(text), rest = text.slice(own.length);
    if (rest && columns(own) < columns(space) && !lang.loose.some((mark) => rest.startsWith(mark))) return own;
    end = start - 1;
  }
  return space;
}
/** 换行，退一级，写 text。这一行（去掉选中的）只有空白：不另换行，就在这一行退。 */
function leave(source: string, from: number, to: number, top: Top, lang: Language, text: string): KeyEdit {
  const line = startOf(source, from), end = endOf(source, to), before = source.slice(line, from), rest = source.slice(to, end), empty = isBlank(before + rest);
  const space = outer(source, Math.max(line, top), top, empty ? before + rest : lead(before), lang), insert = space + text;
  if (empty) return put(line, end, insert, text || !space ? null : line);
  return put(from, to, `\n${insert}`, text || !space ? null : from + 1);
}
/** 收块：换行，退一级，写收尾的符号。 */
export const closeBlock = (source: string, from: number, to: number, top: Top, lang: Language): KeyEdit => leave(source, from, to, top, lang, lang.close);
/** 换一支（else 之类）：换行，退一级，写那个词；后面不用写条件的接着开块。 */
export function branch(source: string, from: number, to: number, top: Top, lang: Language, { text, opens }: Language["branches"][number]): KeyEdit {
  const edit = leave(source, from, to, top, lang, text);
  if (!opens) return edit;
  const space = lead(edit.insert.replace(/^\n/, "")), head = edit.insert + lang.open;
  return put(edit.from, edit.to, `${head}\n${deeper(space)}`, edit.from + head.length + 1);
}

// ── 候选 ──

// 汉字不算：注释里的中文归输入法
const LETTER = String.raw`(?:(?!\p{Script=Han})[\p{L}\p{N}_])`;
const wordsIn = (text: string, lang: Language): RegExpStringIterator<RegExpExecArray> => text.matchAll(new RegExp(`${LETTER}+${lang.tail && `[${lang.tail}]?`}`, "gu"));
/** 光标左边正在打的那个词从哪起；没在打（前面不是字母、是数字开头、光标在词中间）= null。 */
export function typing(source: string, at: number): number | null {
  const line = source.slice(startOf(source, at), at), word = new RegExp(`${LETTER}+$`, "u").exec(line)?.[0];
  return word && !/^\p{N}/u.test(word) && !new RegExp(`^${LETTER}`, "u").test(source.slice(at)) ? at - word.length : null;
}
/** 以正在打的那几个字母开头的词，最多 limit 个：代码里出现过的在前，离光标近的先（光标前面的先于后面的）；然后是语言的关键词。大小写一样的先于不一样的。
 *  code = 这种语言的代码，at = 光标在里面的位置。每个都是整个词，落的时候换掉 typing 那一段。 */
export function complete(code: string, at: number, lang: Language, limit: number): string[] {
  const from = typing(code, at);
  if (from === null) return [];
  const typed = code.slice(from, at), low = typed.toLowerCase(), before: string[] = [], behind: string[] = [];
  for (const m of wordsIn(code, lang)) if (m.index !== from && m[0].length > typed.length && !/^\p{N}/u.test(m[0]) && m[0].toLowerCase().startsWith(low)) (m.index < from ? before : behind).push(m[0]);
  const keywords = [...lang.words.map((w) => w.trim()), ...lang.more].filter((w) => w.length > typed.length && w.toLowerCase().startsWith(low));
  const all = [...new Set([...before.reverse(), ...behind, ...keywords])];
  return [...all.filter((w) => w.startsWith(typed)), ...all.filter((w) => !w.startsWith(typed))].slice(0, limit);
}
