// 排好的式子上：每个停靠点画在哪、点一下落到哪个停靠点、选中的那一段占多大。created 2026-12-24 by Claude Code（会话 wxhw-kb2；工单 ai-docs/workorders/keyboard.md 第 2 刀）
//   只量，不改 DOM，不改原文。哪个字归哪一项由 dress.ts 说，这里只管位置。坐标都相对 origin 那个点，CSS 像素。
//   基线不猜：KaTeX 每一块基线都立着一根支柱（.strut；上下叠着的每一格是 .pstrut），一层的基线 = 装得下这一层全部墨迹的那一块的支柱。
import type { Caret } from "./edit.ts";
import type { Dressed, Owned } from "./dress.ts";
import type { Item, Range, Row, SlotName } from "./parse.ts";

export interface Rect { left: number; top: number; right: number; bottom: number }
export interface CaretLine { x: number; top: number; bottom: number }
export interface Layout {
  /** 光标画在哪。 */
  caret(c: Caret): CaretLine;
  /** 点在这里 = 光标放哪。 */
  hit(x: number, y: number): Caret;
  /** 选中的那一段（edit.ts 的 selection()）：一行一块。 */
  cover(range: Range): Rect[];
  /** 一层占着的地方（row = 那一层的名字）。 */
  row(from: number): Rect;
  /** 整条公式占着的地方，一行一块。 */
  readonly whole: Rect[];
}

/** 以这一层的字号为单位：光标比基线高多少、低多少；一层至少这么高。 */
const UP = 0.76, DOWN = 0.24;
/** 一整块（分数、标、根号）两边多算一点，里面的末尾和外面的右边才不画在同一处。 */
const SIDE = 0.06;
/** 点在标的右边这么近（外面那一层的字号）还算点在标里：标小，手指粗。 */
const REACH = 0.2;
/** 不画字的一项（\quad 在末尾、\displaystyle）挪过去也要看得出光标动了。 */
const STEP = 0.14;
/** 量不到的一层比外面那一层低多少（光标的高度为单位）。 */
const SHIFT: Readonly<Record<SlotName, number>> = { sup: -0.45, sub: 0.2, num: -0.7, den: 0.7, body: 0 };

interface Line { base: number; em: number }
interface ItemBox { item: Item; index: number; ink: Rect[]; rows: RowBox[]; box: Rect; line: Line; chain: Element[] }
interface RowBox { row: Row; items: (ItemBox | null)[]; hole: Rect | null; stops: CaretLine[]; box: Rect; em: number; chain: Element[] }

const union = (rects: readonly Rect[]): Rect => ({ left: Math.min(...rects.map((r) => r.left)), top: Math.min(...rects.map((r) => r.top)), right: Math.max(...rects.map((r) => r.right)), bottom: Math.max(...rects.map((r) => r.bottom)) });
const outside = (v: number, a: number, b: number): number => Math.max(a - v, 0, v - b);
const distance = (r: Rect, x: number, y: number): number => Math.hypot(outside(x, r.left, r.right), outside(y, r.top, r.bottom));
const tall = (left: number, right: number, { base, em }: Line): Rect => ({ left, right, top: base - UP * em, bottom: base + DOWN * em });

// ── 一个字的墨迹有多高 ──

interface Glyph { ascent: number; up: number; down: number }
const glyphs = new Map<string, Glyph>();
let canvas: CanvasRenderingContext2D | null = null;
/** 字体刚装好的时候调一次：之前量的是替补字体。 */
export function forgetGlyphs(): void { glyphs.clear(); }
function glyph(style: CSSStyleDeclaration, char: string): Glyph {
  const font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`, key = font + char;
  let g = glyphs.get(key);
  if (!g) {
    canvas ??= document.createElement("canvas").getContext("2d")!;
    canvas.font = font;
    const m = canvas.measureText(char);
    glyphs.set(key, g = { ascent: m.fontBoundingBoxAscent / 100, up: m.actualBoundingBoxAscent / 100, down: m.actualBoundingBoxDescent / 100 });
  }
  return g;
}

// ── 量 ──

interface Ink { rect: Rect; em: number; chain: Element[]; char: string }

export function measure(dressed: Dressed, units: readonly Owned[], root: Element, origin: Element): Layout {
  const zero = origin.getBoundingClientRect(), range = document.createRange(), styles = new Map<Element, CSSStyleDeclaration>(), chains = new Map<Element, Element[]>();
  const styleOf = (e: Element): CSSStyleDeclaration => styles.get(e) ?? styles.set(e, getComputedStyle(e)).get(e)!;
  const local = (r: Rect): Rect => ({ left: r.left - zero.left, top: r.top - zero.top, right: r.right - zero.left, bottom: r.bottom - zero.top });
  /** 从外到里，立着支柱的那几层。 */
  const chainOf = (node: Element): Element[] => {
    if (node === root) return [];
    let c = chains.get(node);
    if (!c) {
      const strut = Array.from(node.children).find((e) => e.classList.contains("pstrut") || e.classList.contains("strut"));
      c = chainOf(node.parentElement!);
      chains.set(node, c = strut ? [...c, strut] : c);
    }
    return c;
  };
  const common = (all: readonly Element[][]): Element[] => { const [first = [], ...rest] = all; const n = first.findIndex((e, i) => rest.some((c) => c[i] !== e)); return n < 0 ? first : first.slice(0, n); };
  const bases = new Map<Element, number>();
  const baseOf = (strut: Element): number => {
    let y = bases.get(strut);
    if (y === undefined) {
      // .strut 往下伸 vertical-align 那么多；.pstrut 站在基线上
      y = strut.getBoundingClientRect().bottom - zero.top + (strut.classList.contains("strut") ? parseFloat(styleOf(strut).verticalAlign) || 0 : 0);
      bases.set(strut, y);
    }
    return y;
  };

  const inks = new Map<string, Ink[]>();
  for (const u of units) {
    if (!u.owner) continue;
    const style = styleOf(u.node), em = parseFloat(style.fontSize);
    let rect: Rect;
    if (u.text) {
      range.setStart(u.text, u.from);
      range.setEnd(u.text, u.to);
      const r = range.getBoundingClientRect(), g = glyph(style, u.char), base = r.top + g.ascent * em;
      rect = local({ left: r.left, right: r.right, top: base - g.up * em, bottom: base + g.down * em });
    } else {
      const r = u.node.getBoundingClientRect(), clip = u.node.nodeName.toLowerCase() === "svg" ? u.node.parentElement!.getBoundingClientRect() : r;   // 根号、大括号的 svg 有 400em 宽，外面那一层裁掉
      rect = local({ left: Math.max(r.left, clip.left), right: Math.min(r.right, clip.right), top: Math.max(r.top, clip.top), bottom: Math.min(r.bottom, clip.bottom) });
    }
    const key = `${u.owner.row}/${u.owner.item}`, ink: Ink = { rect, em, chain: chainOf(u.node), char: u.char };
    inks.get(key)?.push(ink) ?? inks.set(key, [ink]);
  }

  const rows = new Map<number, RowBox>();
  function build(row: Row, isTop: boolean): RowBox | null {
    const holes = inks.get(`${row.from}/-1`);
    if (!row.items.length && !holes) return null;
    const parts = row.items.map((item, index) => ({ item, index, ink: inks.get(`${row.from}/${index}`) ?? [], rows: item.slots.map((s) => build(s.row, false)).filter((r) => !!r) }));
    const chainFor = ({ item, ink, rows }: (typeof parts)[number]): Element[] | null => {
      const up = (c: Element[]): Element[] => (item.kind === "scripts" ? c.slice(0, -1) : c);   // 标和撇站在自己那一格里，外面才是这一层
      const all = [...ink.map((k) => (k.char === "′" ? up(k.chain) : k.chain)), ...rows.filter((r) => r.chain.length).map((r) => up(r.chain))];
      return all.length ? common(all) : null;
    };
    const own = parts.map(chainFor), chain = common([...own.filter((c) => !!c), ...(holes ?? []).map((h) => h.chain)]);
    // 这一层的字号：自己的字说了算；只有标、只有一个 {…} 的，从里面推
    const sizes = parts.flatMap(({ item, ink, rows }) => [...ink.filter((k) => k.char !== "′").map((k) => k.em), ...(ink.length || item.kind === "fraction" ? [] : rows.map((r) => (item.kind === "scripts" ? r.em / 0.7 : r.em)))]);
    const em = isTop ? parseFloat(styleOf(root).fontSize) : Math.max(0, ...sizes, ...(holes ?? []).map((h) => h.em)) || parseFloat(styleOf(root).fontSize) * 0.7;
    let lastBase = NaN;   // 上一项那一行的基线：同一行里每块支柱各自取整，差零点几像素，算同一条
    const items = parts.map(({ item, index, ink, rows }, i): ItemBox | null => {
      const mine = own[i];
      if (!mine) return null;
      const strut = isTop && !chain.length ? mine[0] ?? ink[0]?.chain[0] : chain.at(-1);   // 最外层会折行：每一项看自己那一行的支柱
      const base = strut ? baseOf(strut) : (ink[0]?.rect.bottom ?? rows[0]!.box.bottom), line: Line = { base: Math.abs(base - lastBase) < 0.3 * em ? lastBase : (lastBase = base), em };
      const all = [...ink.map((k) => k.rect), ...rows.map((r) => r.box)], side = item.slots.length ? SIDE * em : 0, box = union(all);
      return { item, index, ink: ink.map((k) => k.rect), rows, line, chain: mine, box: { ...box, left: box.left - side, right: box.right + side } };
    });
    const solid = items.filter((b) => !!b), hole = holes?.length ? union(holes.map((h) => h.rect)) : null;
    const line: Line = solid[0]?.line ?? { base: chain.length ? baseOf(chain.at(-1)!) : hole?.bottom ?? 0, em };
    const box = hole ? union([hole, tall(hole.left, hole.right, line)]) : solid.length ? union(solid.flatMap((b) => [b.box, tall(b.box.left, b.box.right, b.line)])) : null;
    if (!box) return null;
    const out: RowBox = { row, items, hole, em, chain, box, stops: hole ? [{ x: (hole.left + hole.right) / 2, top: line.base - UP * em, bottom: line.base + DOWN * em }] : stopsOf(items) };
    rows.set(row.from, out);
    return out;
  }

  const top = build(dressed.top, true);
  const holders = new Map<number, { row: Row; outer: Row | null; index: number; slot: SlotName }>([[dressed.top.from, { row: dressed.top, outer: null, index: 0, slot: "body" }]]);
  const climb = (outer: Row): void => outer.items.forEach((item, index) => item.slots.forEach(({ name, row }) => { holders.set(row.from, { row, outer, index, slot: name }); climb(row); }));
  climb(dressed.top);
  /** 一个字也没画的一层（x^{\quad}、{}）：量不到，照外面那一项估，每个停靠点往右挪一点。 */
  const guess = (from: number, i: number): CaretLine => {
    const { row, outer, index, slot } = holders.get(from)!;
    if (!outer) { const r = local(root.getBoundingClientRect()), em = parseFloat(styleOf(root).fontSize); return { x: r.left + i * STEP * em, top: r.bottom - em, bottom: r.bottom }; }
    const out = rows.get(outer.from)?.stops[index] ?? guess(outer.from, index), box = rows.get(outer.from)?.items[index]?.box;
    const h = out.bottom - out.top, mid = (out.top + out.bottom) / 2 + SHIFT[slot] * h, half = h * (slot === "sub" || slot === "sup" ? 0.35 : 0.5);
    return { x: box ? (box.left + box.right) / 2 + (i - row.items.length / 2) * STEP * h : out.x + (i + 0.5) * STEP * h, top: mid - half, bottom: mid + half };
  };

  const caret = (c: Caret): CaretLine => {
    const i = holders.get(c.row)!.row.items.filter((it) => it.to <= c.at).length;
    return rows.get(c.row)?.stops[i] ?? guess(c.row, i);
  };

  const caretAt = (r: RowBox, i: number): Caret => ({ row: r.row.from, at: i > 0 ? r.row.items[i - 1]!.to : r.row.from });
  function hit(r: RowBox, x: number, y: number): Caret {
    const solid = r.items.filter((b) => !!b);
    if (!solid.length) return caretAt(r, 0);
    // 折成几行的先认行
    const lines = [...new Set(solid.map((b) => b.line.base))].map((base) => solid.filter((b) => b.line.base === base));
    const off = (l: ItemBox[]): number => { const b = union(l.flatMap((i) => [i.box, tall(i.box.left, i.box.right, i.line)])); return outside(y, b.top, b.bottom); };
    const line = lines.reduce((a, b) => (off(b) < off(a) ? b : a));
    /** 离这一项真有东西的地方多远。\sum 和它头上脚下的标左右是叠着的，要靠上下分。 */
    const near = (b: ItemBox): number => Math.min(...b.ink.map((k) => distance(b.item.slots.length ? k : union([k, tall(k.left, k.right, b.line)]), x, y)), ...b.rows.map((s) => distance(s.box, x, y)));
    const beside = (b: ItemBox): number => outside(x, b.box.left, b.box.right);
    const b = line.reduce((a, c) => (beside(c) < beside(a) || (beside(c) === beside(a) && near(c) < near(a)) ? c : a));
    /** 停在这一项的左边还是右边；挨着的是不画字的几项，就看离哪个停靠点近。 */
    const side = (right: boolean): Caret => {
      let i = right ? b.index + 1 : b.index, best = i;
      for (; right ? i <= r.items.length : i >= 0; i += right ? 1 : -1) {
        if (Math.abs(r.stops[i]!.x - x) < Math.abs(r.stops[best]!.x - x) && r.stops[i]!.top === r.stops[best]!.top) best = i;
        if (r.items[right ? i : i - 1]) break;
      }
      return caretAt(r, best);
    };
    if (!b.rows.length) return side(x > (b.box.left + b.box.right) / 2);
    const reach = b.item.kind === "scripts" ? REACH * r.em : 0;
    if (x < b.box.left) return side(false);
    if (x > b.box.right + reach) return side(true);
    const line2d = (s: CaretLine): number => distance({ left: s.x, right: s.x, top: s.top, bottom: s.bottom }, x, y);
    const inner = b.rows.reduce((a, s) => (distance(s.box, x, y) < distance(a.box, x, y) ? s : a));
    const inside = distance({ ...inner.box, right: inner.box.right + reach }, x, y);
    const [before, after] = [line2d(r.stops[b.index]!), line2d(r.stops[b.index + 1]!)];
    return inside <= Math.min(before, after) ? hit(inner, x, y) : side(after <= before);
  }

  return {
    caret,
    whole: top?.hole ? [top.box] : byLine(top?.items.filter((b) => !!b) ?? []),
    hit: (x, y) => (top ? hit(top, x, y) : { row: dressed.top.from, at: dressed.top.from }),
    row: (from) => {
      const seen = rows.get(from)?.box;
      if (seen) return seen;
      const [a, b] = [guess(from, 0), guess(from, holders.get(from)!.row.items.length)];
      return { left: a.x, right: b.x, top: a.top, bottom: a.bottom };
    },
    cover: (range) => {
      for (const r of rows.values()) {
        const i = r.row.items.findIndex((it) => it.from === range.from), j = r.row.items.findIndex((it) => it.to === range.to);
        if (i < 0 || j < i) continue;
        const picked = r.items.slice(i, j + 1).filter((b) => !!b);
        if (!picked.length) { const [a, b] = [r.stops[i]!, r.stops[j + 1]!]; return [{ left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: a.top, bottom: a.bottom }]; }
        return byLine(picked);
      }
      return [];
    },
  };
}

/** 这几项占着的地方，一行一块。 */
function byLine(items: readonly ItemBox[]): Rect[] {
  return [...new Set(items.map((b) => b.line.base))].map((base) => union(items.filter((b) => b.line.base === base).flatMap((b) => [b.box, tall(b.box.left, b.box.right, b.line)])));
}

/** 一层的每个停靠点。两项之间取中间；一行的末尾、中间隔着不画字的几项，匀开。 */
function stopsOf(items: readonly (ItemBox | null)[]): CaretLine[] {
  const out: CaretLine[] = [], at = (x: number, { base, em }: Line): CaretLine => ({ x, top: base - UP * em, bottom: base + DOWN * em });
  for (let i = 0; i <= items.length; i++) {
    let p = i - 1, n = i;
    while (p >= 0 && !items[p]) p--;
    while (n < items.length && !items[n]) n++;
    const prev = items[p], next = items[n], blanks = n - p - 1, t = i - p - 1;   // 夹着几项不画字的，这是第几个
    if (prev && next && prev.line.base === next.line.base) {
      const { em } = prev.line, a = prev.box.right, b = next.box.left, mid = (a + b) / 2;
      const room = blanks && b - a < STEP * em * blanks ? STEP * em * blanks : 0;
      out.push(at(!blanks ? mid : room ? mid + room * (t / blanks - 0.5) : a + (b - a) * (t / blanks), prev.line));
    } else if (prev && (!next || t < blanks || !blanks)) out.push(at(prev.box.right + t * STEP * prev.line.em, prev.line));
    else if (next) out.push(at(next.box.left - (blanks - t) * STEP * next.line.em, next.line));
  }
  return out;
}
