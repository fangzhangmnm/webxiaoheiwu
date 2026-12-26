// 页改名、搬家之后，正文里指着书内的地址跟着改（纯函数，不碰 DOM、不碰书）。created 2026-12-25 by Claude Code（会话 wxhw-kb5；仓主「文件夹结构更好，各种bug修一下」）
//   只改「原来指得到、现在指不到同一页」的那几处；本来就断着的、外站的、代码里的都不动，别的字一个不变。
//   改名在主包里当场做完，解析器在「用到才取」的包里，所以这里自己找地址；找得对不对由 test/markdown-readdress.test.mjs 拿 compile 核。
import { pageLookup, relativeAddress } from "./page-target.ts";

/** 写着地址的那一截（带尖括号）和它的意思（去掉尖括号、反斜杠）。 */
export interface Address { from: number; to: number; address: string }

const DEST = /<(?:[^<>\\\n]|\\.)*>|(?:\\[!-/:-@[-`{-~]|[^\s\\()<]|\\|\((?:\\[!-/:-@[-`{-~]|[^\s\\()]|\\)*\))(?:\\[!-/:-@[-`{-~]|[^\s\\()]|\\|\((?:\\[!-/:-@[-`{-~]|[^\s\\()]|\\)*\))*/y;
/** 地址后面只许是空白、题注，然后右括号。 */
const CLOSE = /\s*(?:\s(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\((?:[^()\\]|\\.)*\))\s*)?\)/y;
const plain = (raw: string): string => (raw.startsWith("<") ? raw.slice(1, -1) : raw).replace(/\\([!-/:-@[-`{-~])/g, "$1");

/** 图、链接、链接定义里的地址，按先后。围栏代码块、行内代码、反斜杠挡掉的不算。 */
export function addressesIn(source: string): Address[] {
  const out: Address[] = [];
  const take = (at: number, closed: boolean): number => {
    DEST.lastIndex = at;
    const raw = DEST.exec(source)?.[0];
    CLOSE.lastIndex = at + (raw?.length ?? 0);
    if (raw && closed && !CLOSE.test(source)) return at;
    if (raw) out.push({ from: at, to: at + raw.length, address: plain(raw) });
    return at + (raw?.length ?? 0);
  };
  let fence = "", start = 0, open = 0;   // open = 还没配上的左方括号
  for (const line of source.split("\n")) {
    const from = start, to = from + line.length, mark = /^(?:[ \t>]|[-*+][ \t]|\d{1,9}[.)][ \t])*(`{3,}|~{3,})(.*)$/.exec(line);
    start = to + 1;
    if (!line.trim()) open = 0;
    if (fence) { if (mark && mark[1]!.startsWith(fence) && !mark[2]!.trim()) fence = ""; continue; }
    if (mark && !(mark[1]![0] === "`" && mark[2]!.includes("`"))) { fence = mark[1]!; continue; }
    const definition = /^[ \t>]*\[(?:[^\[\]\\]|\\.)+\]:[ \t]*/.exec(line);
    if (definition) { take(from + definition[0].length, false); continue; }
    for (let i = from; i < to; i++) {
      const ch = source[i];
      if (ch === "\\") i++;
      else if (ch === "`") {   // 行内代码：找一样长的那一串反引号；没有就是普通的字
        let n = 1; while (source[i + n] === "`") n++;
        const rest = source.slice(i + n, to), close = [...rest.matchAll(/`+/g)].find((m) => m[0].length === n);
        i += n - 1 + (close ? close.index + n : 0);
      } else if (ch === "[") open++;
      else if (ch === "]" && open && (open--, source[i + 1] === "(")) {
        let at = i + 2; while (at < to && (source[at] === " " || source[at] === "\t")) at++;
        i = Math.max(i + 1, take(at, true) - 1);
      }
    }
  }
  return out;
}

export interface Move {
  /** 写着这段字的那一页：以前在哪、现在在哪。 */
  was: string; now: string;
  /** 书里的页以前叫什么、现在叫什么（只列变了的）。 */
  moved: ReadonlyMap<string, string>;
  /** 以前、现在书里的全部页。 */
  before: readonly string[]; after: readonly string[];
}
/** 改好的正文、改了几处（0 = 原样），和原文里的一个位置现在在哪（放回光标用）。 */
export function readdress(source: string, { was, now, moved, before, after }: Move): { text: string; count: number; at: (offset: number) => number } {
  const found = addressesIn(source);
  if (!found.length) return { text: source, count: 0, at: (offset) => offset };
  const then = pageLookup(before), today = pageLookup(after), here = new Set(after);
  let text = "", done = 0;
  const ends: { from: number; to: number; end: number }[] = [];   // 换掉的每一处：原文里的起止、新的在哪里结束
  for (const { from, to, address } of found) {
    const old = then(address, was);
    if (old === null) continue;
    const target = moved.get(old) ?? old;
    if (today(address, now) === target || !here.has(target)) continue;
    text += source.slice(done, from) + relativeAddress(now, target); done = to; ends.push({ from, to, end: text.length });
  }
  const at = (offset: number): number => { const last = ends.filter((e) => e.from < offset).at(-1); return last ? last.end + Math.max(0, offset - last.to) : offset; };
  return { text: text + source.slice(done), count: ends.length, at };
}
