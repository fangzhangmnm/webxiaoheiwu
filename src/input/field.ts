// 「正在写的那个地方」：输入管线只认 Field 这一个接口。created 2026-09-29 by Claude Fable 5.1 · 2026-12-24 抽成接口，Claude Code（会话 wxhw-md8）
//   谁实现：文本框、输入框一份（本文件 textBox，点到哪个就有哪个，不用登记）；别的编辑面自己写一份、用 registerField 登记它拿焦点的那个元素
//   （所见即所得 = src/markdown/edit.ts，登记在 view-host.ts）。内置输入法、软键盘、语音退格、打字时规整标点都只经这个接口，不问底下是哪一种。
//   实体键盘上退格、回车、方向键是浏览器或者编辑面自己的默认动作；app 内软键盘没有人替它做，所以接口里有它们——做出来要和按实体键一样。
import { replaceRange } from "../text-edit.ts";

export interface Field {
  /** 拿焦点的那个元素。同一个元素永远是同一个 Field。 */
  readonly el: HTMLElement;
  /** 密码框：不走内置输入法（密码是 ASCII，拼音组字会把它吃掉），候选不显示。 */
  masked(): boolean;
  /** 它自己收不收字（只读、停用、正在换稿）。app 的锁另问（pipeline 的 canEdit）。 */
  writable(): boolean;
  focus(): void;
  /** 打开 = 点进来不叫出系统的软键盘。 */
  hideSystemKeyboard(on: boolean): void;

  /** 选区，小的在前；没选字时两个一样 = 光标。 */
  range(): [number, number];
  slice(from: number, to: number): string;
  /** 把 [from, to) 换成 text，光标落在它后面。进撤销；听改动的人（落盘、排版）照常听得到。 */
  replace(from: number, to: number, text: string): void;
  /** 在光标处落字，有选区就换掉选区。放不下（maxLength）就不落。 */
  insert(text: string): void;
  backspace(): void;
  enter(): void;
  /** 缩进、退一级（= 实体键的 Tab、Shift+Tab）。几个空格由编辑面定，发动作的人不管。没有缩进可言的框：什么都不做。 */
  indent(): void;
  outdent(): void;
  /** 左右挪一个字；有选区 → 收到选区那一头。 */
  move(dir: -1 | 1): void;
  /** 上下挪一行（= 实体键的 ↑ ↓）；没有上下行可言的框：什么都不做。 */
  line(dir: -1 | 1): void;
  /** 系统输入法刚上屏了 text（compositionend 当场叫）：等这几个字读得到了，叫 then，给出它在哪。光标前面不是它 = 不叫。 */
  composed(text: string, then: (from: number, to: number) => void): void;
}

type TextBox = HTMLTextAreaElement | HTMLInputElement;
const TEXT_TYPES = new Set(["", "text", "search", "url", "email", "tel", "password"]);
const isTextBox = (x: unknown): x is TextBox => x instanceof HTMLTextAreaElement || (x instanceof HTMLInputElement && TEXT_TYPES.has((x.getAttribute("type") ?? "").toLowerCase()));

const fields = new WeakMap<Element, Field>();
/** 登记一个不是文本框的编辑面。元素没了自己就没了，不用注销。 */
export function registerField(field: Field): void { fields.set(field.el, field); }
/** 上一行 / 下一行的同一个位置；那一行短 = 行尾，没有那一行 = 稿子的头 / 尾。 */
export function lineAway(text: string, at: number, dir: -1 | 1): number {
  const head = (i: number): number => (i ? text.lastIndexOf("\n", i - 1) + 1 : 0), start = head(at), end = text.indexOf("\n", at);
  if (dir < 0 ? !start : end < 0) return dir < 0 ? 0 : text.length;
  const from = dir < 0 ? head(start - 1) : end + 1, stop = text.indexOf("\n", from);
  return Math.min(from + at - start, stop < 0 ? text.length : stop);
}
/** x（事件的 target、activeElement）在哪个能打字的地方里；不在 = null。编辑面里点到的是里头的小块，所以往外找。 */
export function fieldAt(x: unknown): Field | null {
  if (isTextBox(x)) {
    let box = fields.get(x);
    if (!box) fields.set(x, box = textBox(x));
    return box;
  }
  for (let el = x instanceof Element ? x : null; el; el = el.parentElement) { const f = fields.get(el); if (f) return f; }
  return null;
}

type Segmenter = new (l?: string, o?: { granularity: "grapheme" }) => { segment(s: string): Iterable<{ index: number; segment: string }> };
const segmenter = (): Segmenter | undefined => (Intl as unknown as { Segmenter?: Segmenter }).Segmenter;
/** 光标前一个「字」的起点：整个 emoji / 组合字符算一个（有 Intl.Segmenter 用它，没有就只认代理对）。 */
function prevBoundary(value: string, pos: number): number {
  if (pos <= 0) return 0;
  const from = Math.max(0, pos - 32), chunk = value.slice(from, pos), Seg = segmenter();
  if (Seg) { let last = 0; for (const g of new Seg(undefined, { granularity: "grapheme" }).segment(chunk)) last = g.index; return from + last; }
  return pos - (/[\uDC00-\uDFFF]$/.test(chunk) && chunk.length >= 2 ? 2 : 1);
}
function nextBoundary(value: string, pos: number): number {
  if (pos >= value.length) return value.length;
  const chunk = value.slice(pos, pos + 32), Seg = segmenter();
  if (Seg) { for (const g of new Seg(undefined, { granularity: "grapheme" }).segment(chunk)) return pos + g.segment.length; }
  return pos + (/^[\uD800-\uDBFF]/.test(chunk) && chunk.length >= 2 ? 2 : 1);
}

const ownKeys = new WeakSet<Event>();
/** 这个 keydown 是不是本模块自己发的（软键盘的回车在单行框里 = 合成一次 Enter 让框自己的处理器去提交）。输入管线据此不再路由它。 */
export const isOwnSyntheticKey = (e: Event): boolean => ownKeys.has(e);

/** 文本框、输入框。改字全部经 text-edit 的 replaceRange（保 undo 栈、必发 input）。 */
function textBox(el: TextBox): Field {
  const oneLine = el instanceof HTMLInputElement;
  const range = (): [number, number] => { const s = el.selectionStart ?? el.value.length; return [s, el.selectionEnd ?? s]; };
  const replace = (from: number, to: number, text: string): void => replaceRange(el, from, to, oneLine ? text.replace(/[\r\n]+/g, " ") : text);
  return {
    el, range, replace,
    masked: () => oneLine && (el.type === "password" || !!el.style.getPropertyValue("-webkit-text-security")),
    writable: () => !el.readOnly && !el.disabled,
    focus: () => { try { el.focus({ preventScroll: true }); } catch { /* ignore */ } },
    hideSystemKeyboard: (on) => { if (on) el.setAttribute("inputmode", "none"); else el.removeAttribute("inputmode"); },
    slice: (from, to) => el.value.slice(from, to),
    insert: (text) => {
      const [s, e] = range();
      if (!text || (el.maxLength > 0 && el.value.length - (e - s) + text.length > el.maxLength)) return;
      replace(s, e, text);
    },
    // 光标已在最前面 = 删不了，在框上发一个 `backspaceatstart`（逐段据此和上一段接回去；实体键盘的同一下由框自己的 keydown 认）
    backspace: () => {
      const [s, e] = range();
      if (s !== e) replace(s, e, "");
      else if (s <= 0) el.dispatchEvent(new Event("backspaceatstart"));
      else replace(prevBoundary(el.value, s), s, "");
    },
    // 多行框 = 换行；单行框 = 让这个框自己的 Enter 处理器去做（sheet 确定 / 章节名提交 / 检索）
    enter: () => {
      if (!oneLine) { replace(...range(), "\n"); return; }
      const ev = new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true });
      ownKeys.add(ev);
      el.dispatchEvent(ev);
    },
    indent: () => undefined, outdent: () => undefined,   // Markdown 原文另有一份（markdown/source-keys.ts）
    move: (dir) => {
      const [s, e] = range(), to = s !== e ? (dir < 0 ? s : e) : dir < 0 ? prevBoundary(el.value, s) : nextBoundary(el.value, s);
      try { el.setSelectionRange(to, to); } catch { /* 某些 input 类型不支持选区 */ }
    },
    // 原文里的行，不是折出来的行：文本框不告诉人折在哪
    line: (dir) => {
      if (oneLine) return;
      const [s, e] = range(), to = lineAway(el.value, dir < 0 ? s : e, dir);
      el.setSelectionRange(to, to);
    },
    composed: (text, then) => { const to = range()[1], from = to - text.length; if (from >= 0 && el.value.slice(from, to) === text) then(from, to); },
  };
}
