// Markdown 页的四个键：回车、退格、Tab、Shift+Tab。纯函数，不碰 DOM：原文、选区进去，要改的那一截和改完的选区出来。
//   created 2026-12-25 by Claude Code（会话 wxhw-paper2；工单 ai-docs/workorders/markdown-paper.md 第 2 刀）· 四个键齐 = 第 3 刀，会话 wxhw-paper3
//   只看行首的空白，不问编译。照 VS Code 的 Monaco（读的是 getDeleteRange、_enter、getCommands、_replaceJumpToNextIndent、ShiftCommand、_pushEditOperations）。
//   两处在用：所见即所得 edit.ts，原文 source-keys.ts。下面几个小函数写代码的键（src/code/keys.ts）也用。
export interface Edit { from: number; to: number; insert: string }
/** start、end = 改完之后的选区（新稿子里的位置，小的在前）。
 *  blank = 改完之后，光标所在的这一行只有程序刚补的空白：这一行的开头。人没在上面打字就走了，下一次改别处时顺手删掉（leftBehind）。 */
export interface KeyEdit extends Edit { start: number; end: number; blank: number | null }

export const STEP = 4;
export const startOf = (source: string, at: number): number => source.lastIndexOf("\n", at - 1) + 1;
export const endOf = (source: string, at: number): number => { const n = source.indexOf("\n", at); return n < 0 ? source.length : n; };
export const lead = (line: string): string => /^[ \t]*/.exec(line)![0];
export const isBlank = (line: string): boolean => lead(line).length === line.length;
const spaces = (n: number): string => " ".repeat(n);
/** 全角字、emoji 占两列（同 VS Code），制表符到下一个 4 的倍数。 */
const WIDE = /[⺀-힯豈-﫿！-～]|\p{Extended_Pictographic}/u;
export function columns(text: string): number {
  let n = 0;
  for (const ch of text) n += ch === "\t" ? STEP - (n % STEP) : /[\p{M}‍]/u.test(ch) ? 0 : ch > "ÿ" && WIDE.test(ch) ? 2 : 1;
  return n;
}
const previousStop = (column: number): number => Math.max(0, column - 1 - ((column - 1) % STEP));
const nextStop = (column: number): number => column + STEP - (column % STEP);
const put = (from: number, to: number, insert: string, blank: number | null = null): KeyEdit => ({ from, to, insert, start: from + insert.length, end: from + insert.length, blank });

/** 回车：换一行，照抄这一行开头的空白。光标停在空白中间：只抄光标左边的那些。不续记号。 */
export function newline(source: string, from: number, to: number): KeyEdit {
  const carried = lead(source.slice(startOf(source, from), from));
  return put(from, to, "\n" + carried, from === to && carried && from === endOf(source, from) ? from + 1 : null);
}

/** 退格：光标前面只有空白 → 退到上一个 4 的倍数。null = 不归这里，照常删一个字（或者选中的）。 */
export function backspace(source: string, from: number, to: number): KeyEdit | null {
  const start = startOf(source, from), before = source.slice(start, from);
  if (from !== to || !before || !isBlank(before)) return null;
  const stop = previousStop(columns(before));
  let keep = 0;
  while (columns(before.slice(0, keep)) < stop) keep++;
  return put(start + keep, from, "");
}

/** Tab：没选中 = 补空格到下一个 4 的倍数；只有空白的行不看光标在哪、先补满一级；选了几行或者正好一整行 = 各缩进一级；一行里选了一截 = 换成空格。 */
export function indent(source: string, from: number, to: number): KeyEdit | null {
  const start = startOf(source, from), end = endOf(source, from), line = source.slice(start, end);
  if (from !== to && (to > end || (from === start && to === end))) return shift(source, from, to, nextStop);
  // 上面那一行缩进多少不管：VS Code 只在语言登记了回车规则时才照上面补，Markdown 没有登记
  if (from === to && isBlank(line) && !line.startsWith(spaces(STEP))) return put(start, end, spaces(STEP), line ? null : start);
  const column = columns(source.slice(start, from));
  return put(from, to, spaces(nextStop(column) - column), from === to && isBlank(line) ? start : null);
}

/** Shift+Tab：选区碰到的每一行各退一级，不看光标在行里哪儿。null = 没有可退的。 */
export const outdent = (source: string, from: number, to: number): KeyEdit | null => shift(source, from, to, previousStop);

/** 选区碰到的每一行，行首的空白换成 stop 给的那么多空格。选区的末尾正好在一行最前面：那一行不算。 */
function shift(source: string, from: number, to: number, stop: (column: number) => number): KeyEdit | null {
  const first = startOf(source, from), last = to > from && startOf(source, to) === to ? to - 1 : to;
  let insert = "", done = first, moved = 0, start = from, end = to, changed = false;
  for (let at = first; ; at = endOf(source, at) + 1) {
    const line = source.slice(at, endOf(source, at)), old = lead(line), now = line === "" ? "" : spaces(stop(columns(old)));
    if (from >= at && from <= at + line.length) start = from <= at + old.length ? at + Math.min(from - at, now.length) : from + now.length - old.length;   // 选区的头在行首的空白里：留在原来那一列（同 VS Code）
    if (to >= at && to <= at + line.length) end = moved + (to >= at + old.length ? to + now.length - old.length : at + Math.min(to - at, now.length));
    insert += source.slice(done, at) + now; done = at + old.length; moved += now.length - old.length; changed ||= now !== old;
    if (endOf(source, at) >= last) break;
  }
  if (last < to) end = to + moved;
  return changed ? { from: first, to: done, insert, start, end, blank: null } : null;
}

/** 人离开了程序补的那行空白（blank = 它的开头），现在改的是别处：要删掉的那些空白。改的就是这一行 = null，留着。只挪光标不删，同 VS Code 的 trimAutoWhitespace。 */
export function leftBehind(source: string, blank: number | null, edit: Edit): Edit | null {
  if (blank === null || startOf(source, blank) !== blank) return null;
  const end = endOf(source, blank), { from, to, insert } = edit;
  if (end === blank || !isBlank(source.slice(blank, end))) return null;
  const beside = from === to && ((from === end && insert.startsWith("\n")) || (from === blank && insert.endsWith("\n")));   // 在它末尾回车：另起了一行，它自己没动
  return from > end || to < blank || beside ? { from: blank, to: end, insert: "" } : null;
}
/** 把上面那一截并进这一下：撤销是一步。 */
export function withLeftBehind(source: string, blank: number | null, key: KeyEdit): KeyEdit {
  const gone = leftBehind(source, blank, key);
  if (!gone) return key;
  if (gone.from >= key.to) return { ...key, to: gone.to, insert: key.insert + source.slice(key.to, gone.from) };
  const n = gone.to - gone.from;
  return { from: gone.from, to: key.to, insert: source.slice(gone.to, key.from) + key.insert, start: key.start - n, end: key.end - n, blank: key.blank === null ? null : key.blank - n };
}
