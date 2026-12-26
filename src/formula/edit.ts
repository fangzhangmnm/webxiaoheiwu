// 公式编辑的动作和光标。纯函数：一个状态 + 一个动作 → 新状态。created 2026-12-24 by Claude Code（会话 wxhw-kb1）
//   工单 ai-docs/workorders/keyboard.md 第 1 刀。键面（第 3 刀）只发 Action；排好的式子（第 2 刀）只看 FormulaState，点一下 = 发一个 place。
//
//   调用方可以指望的（test/formula-edit.test.mjs 拿随机公式和随机动作核）：
//     · 稿子里该写什么只看 texOf(state)。state.tex 是正在编辑的样子，多着还没填的空位（x^{}），不落盘。
//     · step.did 不是 "text" 就没有改稿：挪光标、进出一层、开一个空标，texOf 一个字不变。
//     · 只重写碰到的那一层；别处（空格、写法、认不出的命令）逐字不变。
//     · 打开得了的公式，做什么动作都还打开得了；原来画得出的，做完还画得出（拿 KaTeX 核过）。做不到就 refused，状态不动。
//     · 状态不可变，撤销由调用方留着旧状态。这里不碰剪贴板、不碰界面。
import { canCarryScripts, known } from "./commands.ts";
import { parse, type Item, type Range, type Row, type Slot, type SlotName } from "./parse.ts";

/** 光标。row = 在哪一层（那一层内容的起点）；at = 插在原文第几个字前面。
 *  两个都要：x^2 的末尾，在上标里和在外面是同一个 at。 */
export interface Caret { readonly row: number; readonly at: number }
/** 编辑时加上的花括号，at 在它里面的开头。was = 加上之前那里光写着的字。
 *  里面又是这一段（或者上下标里只剩一个字）时拿掉：x^2 → x^{23} → x^2。原来就写着的花括号不在这里，一直留着。 */
export interface Brace { readonly at: number; readonly was: string }
/** 一段正在编辑的原文。 */
export interface Draft {
  readonly tex: string;
  /** 编辑出来的空位，在它的括号里面。{}_c 的 {} 也可能是空位：底字删掉了，标还在。 */
  readonly holes: readonly number[];
  readonly braces: readonly Brace[];
}
export interface FormulaState extends Draft {
  readonly caret: Caret;
  /** 选区的另一头。选中的是哪几项问 selection()。 */
  readonly anchor: Caret | null;
}

export type Direction = "left" | "right" | "up" | "down";
export type Action =
  /** 写一段 LaTeX：一个键的字，或者粘贴的一整段。有选区就替掉。 */
  | { type: "insert"; tex: string }
  /** 给左边那一项加标，已经有就进去改。own = 另列：不和前一个标叠在一列（f^{ab}{}_c）。 */
  | { type: "script"; which: "sub" | "sup"; own?: boolean }
  /** 选区变成分子。command = 同一类的别的写法（dfrac、binom……），缺 = frac。
   *  刚开的空分数里再来一下 = 把它左边的收进分子，光标到分母（先打了分子才想起分数线）。收到哪为止见 upTo。 */
  | { type: "fraction"; command?: string }
  /** 选区放进根号。command = 里面同样是一层的别的写法（hat、overline……），缺 = sqrt。 */
  | { type: "root"; command?: string }
  /** 一对括号，光标在中间；有选区就括起来。 */
  | { type: "pair"; open: string; close: string }
  | { type: "backspace" }
  | { type: "move"; dir: Direction; extend?: boolean }
  /** 光标直接放到某处（点一下、拖选）。caret 要是 stops() 里的一个。 */
  | { type: "place"; caret: Caret; extend?: boolean }
  /** 退出一层。在最外层就停住。 */
  | { type: "out" }
  /** 回正文：空位都收掉，由调用方把光标放到公式右边。 */
  | { type: "leave" }
  | { type: "selectAll" }
  | { type: "copy" }
  | { type: "cut" };

export interface Step {
  readonly state: FormulaState;
  /** text = 稿子变了；caret = 只是光标、选区或空位变了；none = 没地方可去、没东西可删；refused = 接不了（粘贴的读不准）；leave = 回正文。 */
  readonly did: "text" | "caret" | "none" | "refused" | "leave";
  /** copy / cut 选中的那一段。 */
  readonly clip?: string;
}

// ── 在哪一层 ──

interface Up { row: Row; index: number; item: Item; slot: Slot }
interface Place { row: Row; up: Up | null }
type Places = ReadonlyMap<number, Place>;

function places(top: Row): Places {
  const out = new Map<number, Place>();
  const walk = (row: Row, up: Up | null): void => {
    out.set(row.from, { row, up });
    row.items.forEach((item, index) => item.slots.forEach((slot) => walk(slot.row, { row, index, item, slot })));
  };
  walk(top, null);
  return out;
}

/** 第 i 个停靠点：前一项的右边。 */
const stop = (row: Row, i: number): number => (i > 0 ? row.items[i - 1]!.to : row.from);
const indexIn = (row: Row, at: number): number => row.items.filter((it) => it.to <= at).length;
const caretIn = (row: Row, i: number): Caret => ({ row: row.from, at: stop(row, i) });
const endOf = (row: Row): Caret => caretIn(row, row.items.length);
const same = (a: Caret, b: Caret): boolean => a.row === b.row && a.at === b.at;

const ORDER: readonly SlotName[] = ["num", "den", "sub", "sup", "body"];
const slotOf = (item: Item, name: SlotName): Slot | undefined => item.slots.find((s) => s.name === name);

/** 左右键依次停的每一处。先下标后上标，和原文写的先后无关。 */
export function stops(tex: string): Caret[] {
  const out: Caret[] = [], top = parse(tex);
  const walk = (row: Row): void => {
    out.push(caretIn(row, 0));
    row.items.forEach((item, i) => {
      if (item.kind !== "group" || item.slots[0]!.row.items.length) for (const name of ORDER) { const s = slotOf(item, name); if (s) walk(s.row); }
      out.push(caretIn(row, i + 1));
    });
  };
  if (top) walk(top);
  return out;
}

// ── 改原文 ──

interface Edited extends Draft { move(c: Caret): Caret }

/** 两段原文接在一起要不要隔一个空格：\alpha 和 b；\\ 和 [；不认得的命令和 {…}。 */
function gap(a: string, b: string): string {
  const [, word, newline] = /(?:^|[^\\])(?:\\\\)*(?:\\([a-zA-Z]+)|(\\\\))$/.exec(a) ?? [];
  return (word && (/^[a-zA-Z]/.test(b) || (!known(word) && /^(?:\[|\{(?!\s*\}))/.test(b)))) || (newline && b.startsWith("[")) ? " " : "";
}

/** 把 [from, to) 换成 text，原样。空位和花括号的记号、光标跟着挪。 */
function splice(d: Draft, from: number, to: number, text: string): Edited {
  const delta = text.length - (to - from);
  /** 一层的起点。正好在 from 上的那一层没动。 */
  const start = (p: number): number => (p <= from ? p : p >= to ? p + delta : from);
  const at = (p: number): number => (p >= to ? p + delta : Math.min(p, from));
  return {
    tex: d.tex.slice(0, from) + text + d.tex.slice(to),
    holes: d.holes.filter((p) => p < from || p > to).map(at),
    braces: d.braces.filter((b) => b.at <= from || b.at >= to).map((b) => ({ ...b, at: start(b.at) })),
    move: (c) => ({ row: start(c.row), at: at(c.at) }),
  };
}
const cut = (d: Draft, from: number, to: number): Edited => splice(d, from, to, gap(d.tex.slice(0, from), d.tex.slice(to)));
/** 在 at 处放进一段带着记号的原文。 */
function insertAt(d: Draft, at: number, piece: Draft): Edited {
  const e = splice(d, at, at, piece.tex);
  return { ...e, holes: [...e.holes, ...piece.holes.map((p) => p + at)], braces: [...e.braces, ...piece.braces.map((b) => ({ ...b, at: b.at + at }))] };
}
/** 拿出一段，连着里面的记号。 */
const lift = (d: Draft, r: Range): Draft => ({
  tex: d.tex.slice(r.from, r.to),
  holes: d.holes.filter((p) => p >= r.from && p <= r.to).map((p) => p - r.from),
  braces: d.braces.filter((b) => b.at > r.from && b.at < r.to).map((b) => ({ ...b, at: b.at - r.from })),
});
const plain = (tex: string): Draft => ({ tex, holes: [], braces: [] });
const NOTHING = plain("");
/** 把几段接起来，字面的部分直接写字符串。 */
function join(...parts: (string | Draft)[]): Draft {
  return parts.reduce<Draft>((a, b) => (typeof b === "string" ? { ...a, tex: a.tex + b } : insertAt(a, a.tex.length, b)), NOTHING);
}
/** 一个空标：^{} 或 _{}。 */
const emptyScript = (which: "sub" | "sup"): Draft => ({ tex: which === "sup" ? "^{}" : "_{}", holes: [2], braces: [{ at: 2, was: "" }] });

const partsFrom = (item: Item): number => Math.min(...item.slots.map((s) => s.from), item.primes?.from ?? Infinity);
/** 挂在左边那个字上的标。 */
export const attached = (item: Item | undefined): item is Item => item?.kind === "scripts" && !item.own;
/** {}_c 的 {} 是删掉底字留下的空位。 */
export const lostBase = (d: Draft, item: Item | undefined): boolean => !!item?.own && d.holes.some((p) => p > item.from && p < partsFrom(item));

/** from / to = 放进去的那一段落在哪；row = 这一层现在的名字。 */
interface Put extends Edited { from: number; to: number; row: number }
/** 把一层的第 i 到 j 项换成 piece：接缝上该垫的垫好，光一个字的那种层补上花括号。读不出来 = null。 */
function put(d: Draft, all: Places, row: Row, i: number, j: number, piece: Draft): Put | null {
  const up = all.get(row.from)!.up, { tex } = d, text = piece.tex, clears = !text && i === 0 && j === row.items.length;
  if (up?.item.kind === "group" && clears) return put(d, all, up.row, up.index, up.index + 1, NOTHING);   // 光秃秃的 {…} 看不见，不留空的
  const mid = parse(text);
  if (!mid) return null;
  const prev = row.items[i - 1], next = row.items[j];
  let from = stop(row, i), to = j > i ? row.items[j - 1]!.to : from, before = "", after: Draft = NOTHING;

  // 标要挂在一个底字上：左边那个字能挂就挂它（看上去就是这样），已经带着标的、换行、空的 {} 不能，垫一个 {}。
  const bare = (item: Item, source: string): string => (item.own ? source.replace(/^\{\s*\}/, "") : source);
  const carries = (a: Item | undefined, source: string, script: string): boolean =>
    !!a && !(a.kind === "group" && !a.slots[0]!.row.items.length) && (a.kind === "scripts" ? parse(`{}${bare(a, source)}${script}`)?.items.length === 1 : canCarryScripts(source));
  const first = mid.items[0], last = mid.items.at(-1);
  if (first && last) {
    let hangs = attached(next);
    if (lostBase(d, next)) { to = partsFrom(next!); hangs = true; }
    if (hangs && text.endsWith("'")) to = partsFrom(next!);   // 撇和后面的 ^ 之间不能有空格
    if (attached(first) && !carries(prev, prev ? tex.slice(prev.from, prev.to) : "", text.slice(first.from, first.to))) before = "{}";
    if (hangs && !carries(last, text.slice(last.from, last.to), tex.slice(partsFrom(next!), next!.to))) after = plain("{}");
  } else if (attached(next) && j > i && (prev?.kind === "scripts" || !carries(prev, prev ? tex.slice(prev.from, prev.to) : "", ""))) after = { tex: "{}", holes: [1], braces: [] };

  const empty = clears && !after.tex && !!up;
  if (empty) { from = row.from; to = row.to; }
  const core = join(before, piece, after), rest = row.wrap === "bare" ? tex.slice(to, row.to) : tex.slice(to);
  const lead = gap(tex.slice(0, from), core.tex || rest), tail = core.tex ? gap(core.tex, rest) : "";
  const whole = join(empty ? "" : lead, core, tail), hole = splice(d, from, to, ""), inside = insertAt(hole, from, whole);
  let done: Draft = inside, start = from + (whole.tex.length - tail.length - core.tex.length) + before.length, name = row.from;
  const end = row.to - (to - from) + whole.tex.length;
  if (row.wrap === "bare") {
    done = splice(splice(done, end, end, "}"), name, name, "{");
    name++; start++;
    done = { ...done, braces: [...done.braces, { at: name, was: tex.slice(row.from, row.to) }] };
  }
  if (empty) done = { ...done, holes: [...done.holes, name] };
  const shift = name - row.from, over = (p: number): number => (shift && p >= end ? p + 2 : p > row.from ? p + shift : p);
  return {
    ...done, row: name, from: start, to: start + text.length,
    // 停在这一层里的光标：前面的跟着起点走，后面的跟着放进去的那一段的右边走
    move: (c) => {
      if (c.row === row.from) return { row: name, at: c.at <= from ? c.at + shift : c.at - to + from + whole.tex.length + shift };
      const m = inside.move(hole.move(c));
      return { row: over(m.row), at: over(m.at) };
    },
  };
}

// ── 收空位 ──

const isHole = (d: Draft, row: Row): boolean => !row.items.length && d.holes.includes(row.from);
const single = (content: string): boolean => /^(?:\\[a-zA-Z]+|\\[^a-zA-Z]|[^\\\s])$/u.test(content) && canCarryScripts(content);

/** 光标不在里面的空标、空分数、空根号收掉；自己加的、用不着了的花括号拿掉。填了一半的分数留着（填过的字不能丢）。 */
function sweep(draft: Draft, carets: readonly Caret[]): { d: Draft; carets: Caret[] } {
  let d = draft, at = [...carets];
  for (;;) {
    const top = parse(d.tex);
    if (!top) return { d, carets: at };
    const all = places(top), done = tidy(d, all, at);
    at = at.map((c) => settle(all, top, c));
    if (!done) return { d, carets: at };
    at = at.map(done.move);
    d = { tex: done.tex, holes: done.holes, braces: done.braces };
  }
}
/** 收一处。没有可收的 = null。 */
function tidy(d: Draft, all: Places, carets: readonly Caret[]): Edited | null {
  const busy = new Set<number>();
  for (const c of carets) for (let p = all.get(c.row); p; p = p.up ? all.get(p.up.row.from) : undefined) busy.add(p.row.from);
  for (const hole of d.holes) {
    const up = all.get(hole)?.up;
    if (!up || up.item.kind === "fence" || busy.has(hole)) continue;
    const { item, slot } = up, whole = (): Edited | null => put(d, all, up.row, up.index, up.index + 1, NOTHING);
    if (item.kind === "scripts") return item.slots.length + (item.primes ? 1 : 0) === 1 ? whole() : cut(d, slot.from, slot.to);
    if (item.slots.some((s) => busy.has(s.row.from))) continue;
    if (item.slots.every((s) => isHole(d, s.row))) return whole();
  }
  for (const b of d.braces) {
    const p = all.get(b.at), content = p && d.tex.slice(p.row.from, p.row.to);
    if (!p?.up || !content || (content !== b.was && !(p.up.item.kind === "scripts" && single(content)))) continue;
    const right = cut({ ...d, braces: d.braces.filter((x) => x !== b) }, p.row.to, p.row.to + 1), left = cut(right, b.at - 1, b.at);
    return { ...left, move: (c) => left.move(right.move(c)) };
  }
  return null;
}

/** 落到真有的停靠点上。 */
function settle(all: Places, top: Row, c: Caret): Caret {
  const row = all.get(c.row)?.row ?? top;
  return caretIn(row, indexIn(row, c.at));
}

/** 该写进稿子的那一份：没填的空位都不算。 */
export const texOf = (state: Draft): string => sweep(state, []).d.tex;

/** 打开一条公式（不带定界符的 LaTeX）。读不准 = null：用原文改。 */
export function open(tex: string, where: "start" | "end" | Caret = "end"): FormulaState | null {
  const top = parse(tex);
  if (!top) return null;
  const caret = where === "start" ? caretIn(top, 0) : where === "end" ? endOf(top) : settle(places(top), top, where);
  return { ...plain(tex), caret, anchor: null };
}

// ── 选区 ──

interface Picked { row: Row; i: number; j: number; from: number; to: number }
function picked(s: FormulaState, all: Places): Picked | null {
  if (!s.anchor) return null;
  const chain = (c: Caret): { row: Row; lo: number; hi: number }[] => {
    let p = all.get(c.row)!;
    const i = indexIn(p.row, c.at), out = [{ row: p.row, lo: i, hi: i }];
    for (; p.up; p = all.get(p.up.row.from)!) out.push({ row: p.up.row, lo: p.up.index, hi: p.up.index + 1 });
    return out;
  };
  const other = chain(s.anchor);
  for (const a of chain(s.caret)) {
    const b = other.find((x) => x.row === a.row);
    if (!b) continue;
    const i = Math.min(a.lo, b.lo), j = Math.max(a.hi, b.hi);
    return i < j ? { row: a.row, i, j, from: a.row.items[i]!.from, to: a.row.items[j - 1]!.to } : null;
  }
  return null;
}

/** 选中的那一段原文。两头不在同一层时，取装得下它们的那一层里的整项。没选中 = null。 */
export function selection(s: FormulaState): Range | null {
  const top = parse(s.tex), p = top && picked(s, places(top));
  return p && { from: p.from, to: p.to };
}

// ── 动作 ──

interface Next extends Draft { caret: Caret; anchor?: Caret | null }

export function apply(s: FormulaState, action: Action): Step {
  const top = parse(s.tex);
  if (!top) return { state: s, did: "refused" };
  const all = places(top), sel = picked(s, all);
  if (action.type === "leave") {
    const { d } = sweep(s, []);
    return { state: { ...d, caret: endOf(parse(d.tex)!), anchor: null }, did: "leave" };
  }
  const clip = sel && (action.type === "copy" || action.type === "cut") ? texOf(lift(s, sel)) : undefined;
  if (action.type === "copy") return { state: s, did: "none", ...(clip !== undefined ? { clip } : {}) };
  const next = act(s, action, top, all, sel);
  if (!next || next === "refused") return { state: s, did: next ?? "none" };
  const parsed = parse(next.tex);
  if (!parsed) return { state: s, did: "refused" };
  const rows = places(parsed), carets = [next.caret, ...(next.anchor ? [next.anchor] : [])].map((c) => settle(rows, parsed, c));
  const swept = sweep(next, carets), [caret, anchor] = swept.carets;
  const state: FormulaState = { ...swept.d, caret: caret!, anchor: anchor && !same(anchor, caret!) ? anchor : null };
  const did = texOf(state) !== texOf(s) ? "text"
    : state.tex !== s.tex || !same(state.caret, s.caret) || !!state.anchor !== !!s.anchor || (state.anchor && s.anchor && !same(state.anchor, s.anchor)) ? "caret" : "none";
  return { state: did === "none" ? s : state, did, ...(clip !== undefined ? { clip } : {}) };
}

function act(s: FormulaState, a: Exclude<Action, { type: "leave" | "copy" }>, top: Row, all: Places, sel: Picked | null): Next | "refused" | null {
  const { row, up } = all.get(s.caret.row)!, here = indexIn(row, s.caret.at);
  const only = (caret: Caret): Next => ({ tex: s.tex, holes: s.holes, braces: s.braces, caret });
  /** 换掉选区（没有选区 = 插在光标处）。 */
  const write = (piece: Draft): Put | null => (sel ? put(s, all, sel.row, sel.i, sel.j, piece) : put(s, all, row, here, here, piece));
  /** 光标进到放进去的那一段里，从 offset 开始的那一层，往后 skip 个字。 */
  const within = (p: Put | null, offset: number, skip = 0): Next | "refused" => (p ? { ...p, caret: { row: p.from + offset, at: p.from + offset + skip } } : "refused");
  const picks = sel ? lift(s, sel) : NOTHING, blank: Draft = { ...NOTHING, holes: [0] };

  switch (a.type) {
    case "insert": {
      const text = a.tex.replace(/\s*\n\s*/g, " "), mid = parse(text);
      if (!mid) return "refused";
      if (!mid.items.length) return null;
      const body = text.slice(mid.items[0]!.from, mid.items.at(-1)!.to), left = row.items[here - 1];
      const primes = mid.items.length === 1 && mid.items[0]!.kind === "scripts" && !mid.items[0]!.own && !mid.items[0]!.slots.length;
      const sup = left && slotOf(left, "sup");
      if (!sel && primes && left?.kind === "scripts" && (left.primes || sup)) {   // 撇要写在 ^ 前面：f^2 后面打 ' = f'^2
        const at = left.primes?.to ?? sup!.from, done = insertAt(s, at, plain(body));
        return { ...done, caret: done.move(s.caret) };
      }
      const p = write(plain(body));
      return p ? { ...p, caret: { row: p.row, at: p.to } } : "refused";
    }

    case "script": {
      const pos = sel ? sel.j : here, line = sel ? sel.row : row, left = line.items[pos - 1], right = line.items[pos];
      if (a.own && left?.kind === "scripts") return within(put(s, all, line, pos, pos, join("{}", emptyScript(a.which))), 4);
      const cluster = left?.kind === "scripts" ? left : attached(right) || lostBase(s, right) ? right! : null;
      if (!cluster) return within(put(s, all, line, pos, pos, emptyScript(a.which)), 2);
      const slot = slotOf(cluster, a.which);
      if (slot) return only(endOf(slot.row));
      const at = a.which === "sup" && cluster.primes ? cluster.primes.to : cluster.to;
      return { ...insertAt(s, at, emptyScript(a.which)), caret: { row: at + 2, at: at + 2 } };
    }

    case "fraction": {
      if (!sel && up?.item.kind === "fraction" && up.item.slots.every((x) => !x.row.items.length)) {
        const line = up.row, i = upTo(s.tex, line, up.index);
        if (i < up.index) {
          const head = `${/^\\[a-zA-Z]+/.exec(s.tex.slice(up.item.from))![0]}{`, num = lift(s, { from: line.items[i]!.from, to: line.items[up.index - 1]!.to });
          return within(put(s, all, line, i, up.index + 1, join(head, num, "}{", blank, "}")), head.length + num.tex.length + 2);
        }
      }
      const head = `\\${a.command ?? "frac"}{`; return within(write(join(head, sel ? picks : blank, "}{", blank, "}")), head.length + (sel ? picks.tex.length + 2 : 0));
    }
    case "root": { const head = `\\${a.command ?? "sqrt"}{`; return within(write(join(head, sel ? picks : blank, "}")), head.length, picks.tex.length); }
    case "pair": {
      const head = a.open + gap(a.open, picks.tex || a.close), text = join(head, picks, gap(picks.tex, a.close), a.close);
      const only = parse(text.tex)?.items, fence = only?.length === 1 && only[0]!.kind === "fence" ? only[0]!.slots[0]!.row.from : null;   // \left( \right) 里面自成一层
      const p = write(fence !== null && !sel ? { ...text, holes: [fence] } : text);
      return p ? { ...p, caret: { row: fence !== null ? p.from + fence : p.row, at: p.from + head.length + picks.tex.length } } : "refused";
    }

    case "cut": case "backspace": {
      if (sel) { const p = write(NOTHING); return p ? { ...p, caret: { row: p.row, at: p.from } } : "refused"; }
      return a.type === "cut" ? null : erase(s, all, s.caret);
    }

    case "selectAll": return top.items.length ? { ...only(endOf(top)), anchor: caretIn(top, 0) } : null;
    case "place": {
      if (!stops(s.tex).some((c) => same(c, a.caret))) return null;
      return { ...only(a.caret), anchor: a.extend ? s.anchor ?? s.caret : null };
    }
    case "out": return up ? only({ row: up.row.from, at: up.item.to }) : only(s.caret);

    case "move": {
      if (a.extend) {
        const anchor = s.anchor ?? s.caret, left = a.dir === "left";
        if (a.dir === "up" || a.dir === "down") return null;
        if (left ? here > 0 : here < row.items.length) return { ...only(caretIn(row, here + (left ? -1 : 1))), anchor };
        return up ? { ...only(caretIn(up.row, up.index + (left ? 0 : 1))), anchor } : null;
      }
      if (sel && a.dir === "left") return only(caretIn(sel.row, sel.i));
      if (sel && a.dir === "right") return only(caretIn(sel.row, sel.j));
      if (a.dir === "left" || a.dir === "right") {
        const list = stops(s.tex), to = list[list.findIndex((c) => same(c, s.caret)) + (a.dir === "left" ? -1 : 1)];
        return to ? only(to) : s.anchor ? only(s.caret) : null;
      }
      const to = vertical(all, s.caret, a.dir);
      return to ? only(to) : s.anchor ? only(s.caret) : null;
    }
  }
}

/** 往左收分子，到这些为止：加减、关系、箭头、标点、求和积分、间隔。乘号、点乘照收。 */
const ENDS = new Set(["+", "-", "=", "<", ">", ",", ";", ":", "&", "\\\\", ...`pm mp le leq leqslant ge geq geqslant ne neq approx sim simeq equiv cong propto in notin ni subset subseteq supset supseteq ll gg to rightarrow longrightarrow
  leftarrow leftrightarrow Rightarrow Longrightarrow Leftarrow Leftrightarrow Longleftrightarrow implies iff mapsto longmapsto mid parallel perp oplus ominus cup cap wedge vee land lor colon coloneqq
  sum prod coprod int iint iiint oint bigoplus bigotimes bigcup bigcap lim quad qquad displaystyle textstyle forall exists ldots cdots dots`.split(/\s+/).map((w) => `\\${w}`)]);
const OPENS = /^(?:[([]|\\(?:\{|lbrace|langle|lfloor|lceil|lvert|lVert))$/, SHUTS = /^(?:[)\]]|\\(?:\}|rbrace|rangle|rfloor|rceil|rvert|rVert))$/;
/** 第 end 项左边的分子从第几项起。一整对括号算一项；end = 左边没有可收的。 */
function upTo(tex: string, row: Row, end: number): number {
  let i = end;
  for (let k = end - 1, deep = 0; k >= 0; k--) {
    const word = tex.slice(row.items[k]!.from, row.items[k]!.to);
    if (SHUTS.test(word)) deep++;
    else if (OPENS.test(word) && --deep < 0) break;
    if (!deep && ENDS.has(word)) break;
    if (!deep) i = k;
  }
  while (i < end && attached(row.items[i])) i++;   // 标留给它的底字
  return i;
}

const FACING: Record<"up" | "down", Partial<Record<SlotName, SlotName>>> = {
  up: { den: "num", sub: "sup" },
  down: { num: "den", sup: "sub" },
};

/** 上下：先找这一层对面的那一层，再往外一层层找；都没有就进光标边上那一项的标或分子分母。
 *  只有一个标时，朝基线那边走 = 出来。 */
function vertical(all: Places, caret: Caret, dir: "up" | "down"): Caret | null {
  const start = all.get(caret.row)!, here = indexIn(start.row, caret.at);
  let i = here;
  for (let p = start; p.up; i = p.up.index + 1, p = all.get(p.up.row.from)!) {
    const { item, slot, row } = p.up, name = FACING[dir][slot.name], other = name && slotOf(item, name);
    if (other) return i >= p.row.items.length ? endOf(other.row) : caretIn(other.row, Math.min(i, other.row.items.length));
    if (slot.name === (dir === "down" ? "sup" : "sub")) return { row: row.from, at: item.to };
  }
  const names: SlotName[] = dir === "up" ? ["sup", "num"] : ["sub", "den"];
  const into = (item: Item | undefined): Slot | undefined => names.map((n) => item && slotOf(item, n)).find((x) => !!x);
  const left = into(start.row.items[here - 1]), right = into(start.row.items[here]);
  return left ? endOf(left.row) : right ? caretIn(right.row, 0) : null;
}

/** 退格：一次去掉光标左边的一个字。左边是一整块就先进到它最后写的那一处，不整块删。 */
function erase(d: Draft, all: Places, caret: Caret): Next | "refused" | null {
  const { row, up } = all.get(caret.row)!, i = indexIn(row, caret.at), only = (c: Caret): Next => ({ tex: d.tex, holes: d.holes, braces: d.braces, caret: c });
  const drop = (line: Row, k: number): Next | "refused" => {
    const p = put(d, all, line, k, k + 1, NOTHING);
    return p ? { ...p, caret: { row: p.row, at: p.from } } : "refused";
  };
  if (i > 0) {
    const item = row.items[i - 1]!, last = item.slots.at(-1);
    if (item.primes && item.primes.from >= (last?.from ?? 0)) {
      if (!last && item.primes.to - item.primes.from === 1) return drop(row, i - 1);
      const done = cut(d, item.primes.to - 1, item.primes.to);
      return { ...done, caret: done.move(caret) };
    }
    if (!last || (item.kind === "group" && !last.row.items.length)) return drop(row, i - 1);
    return erase(d, all, endOf(last.row));
  }
  if (!up) return null;
  if (row.items.length) { const list = stops(d.tex); return only(list[list.findIndex((c) => same(c, caret)) - 1]!); }

  // 空位里再退一次：只去掉这个空位，填过的字和底字都留着
  const { item, slot, index } = up;
  if (item.kind === "scripts" && item.slots.length + (item.primes ? 1 : 0) > 1) {
    const done = cut(d, slot.from, slot.to);
    return { ...done, caret: done.move({ row: up.row.from, at: item.to }) };
  }
  const other = item.slots.find((x) => x !== slot && x.row.items.length);
  if (item.kind === "fraction" && other) {
    const p = put(d, all, up.row, index, index + 1, lift(d, other.row));
    return p ? { ...p, caret: { row: p.row, at: slot.name === "den" ? p.to : p.from } } : "refused";
  }
  return drop(up.row, index);
}
