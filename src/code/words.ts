// 写代码时候选里给哪些词：这篇里出现过的，和语言的关键词。纯函数，不碰 DOM。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
//   工单 ai-docs/workorders/keyboard.md 第 11、13 刀。只给人点，从不自己落。
import type { Language } from "./languages.ts";

// 汉字不算：注释里的中文归输入法
const LETTER = String.raw`(?:(?!\p{Script=Han})[\p{L}\p{N}_])`;
const TYPED = new RegExp(`${LETTER}+$`, "u"), INSIDE = new RegExp(`^${LETTER}`, "u");
/** 光标左边正在打的那个词从哪起；没在打（前面不是字母、是数字开头、光标在词中间）= null。 */
export function typing(source: string, at: number): number | null {
  const word = TYPED.exec(source.slice(source.lastIndexOf("\n", at - 1) + 1, at))?.[0];
  return word && !/^\p{N}/u.test(word) && !INSIDE.test(source.slice(at, at + 2)) ? at - word.length : null;
}
/** 以正在打的那几个字母开头的词，最多 limit 个：代码里出现过的在前，离光标近的先（光标前面的先于后面的）；然后是语言的关键词。大小写一样的先于不一样的。
 *  code = 这种语言的代码，at = 光标在里面的位置。每个都是整个词，落的时候换掉 typing 那一段。 */
export function complete(code: string, at: number, lang: Language, limit: number): string[] {
  const from = typing(code, at);
  if (from === null) return [];
  const typed = code.slice(from, at), low = typed.toLowerCase(), before: string[] = [], behind: string[] = [];
  for (const m of code.matchAll(new RegExp(`${LETTER}+${lang.tail && `[${lang.tail}]?`}`, "gu"))) if (m.index !== from && m[0].length > typed.length && !/^\p{N}/u.test(m[0]) && m[0].toLowerCase().startsWith(low)) (m.index < from ? before : behind).push(m[0]);
  const keywords = [...lang.words, ...lang.idle, ...lang.more].map((w) => w.replace(/[ (]+$/, "")).filter((w) => w.length > typed.length && w.toLowerCase().startsWith(low));
  const all = [...new Set([...before.reverse(), ...behind, ...keywords])];
  return [...all.filter((w) => w.startsWith(typed)), ...all.filter((w) => !w.startsWith(typed))].slice(0, limit);
}
