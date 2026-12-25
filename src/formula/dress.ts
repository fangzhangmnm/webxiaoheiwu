// 排好的式子里每个字是原文的哪一项。created 2026-12-24 by Claude Code（会话 wxhw-kb2；工单 ai-docs/workorders/keyboard.md 第 2 刀）
//   KaTeX 画出来的 DOM 不带原文的位置。办法：同一条公式画两份。
//     · shown = 给人看的那一份，就是正在编辑的原文，空着的地方补一个方框。
//     · tagged = 不上屏的一份，每一项包一层 \textcolor，颜色就是它的号。
//   两份按画出来的先后逐字对上，shown 里每个字就知道归谁。给人看的那一份没有动过手脚，和成品一个样。
//   对不上（多一个字、少一个字、有字认不出是谁的）= null：不接手，用原文改。
import { startsMode } from "./commands.ts";
import { attached, lostBase, type Draft } from "./edit.ts";
import { parse, type Item, type Row } from "./parse.ts";

/** 画出来的一样东西归谁：row = 哪一层（parse.ts 的名字），item = 那一层的第几项；-1 = 这一层是空的。hole = 画的是空位的方框。 */
export interface Owner { readonly row: number; readonly item: number; readonly hole?: boolean }
export interface Dressed { readonly top: Row; readonly shown: string; readonly tagged: string; readonly owners: readonly Owner[] }

const TAG = "5a";
const BOX = "\\square";
/** 这一层空着，要画方框。光秃秃的 {} 不画：停不进去。 */
const boxed = (row: Row, holder: Item | null): boolean => !row.items.length && holder?.kind !== "group";

export function dress(d: Draft): Dressed | null {
  const { tex } = d, top = parse(tex);
  if (!top || tex.toLowerCase().includes(`#${TAG}`)) return null;
  const owners: Owner[] = [], boxes: number[] = [];
  const tag = (row: Row, item: number, body: (color: string) => string, hole = false): string => {
    const color = `#${TAG}${(owners.push({ row: row.from, item, hole }) - 1).toString(16).padStart(4, "0")}`;
    return `\\textcolor{${color}}{${body(color)}}`;
  };

  function rowOf(row: Row, holder: Item | null): string {
    if (boxed(row, holder)) { boxes.push(row.from); return tag(row, -1, () => BOX, true); }
    let out = "";
    for (let i = 0; i < row.items.length; i++) {
      const item = row.items[i]!, next = row.items[i + 1], source = tex.slice(item.from, item.to);
      if (item.kind === "scripts") out += tag(row, i, () => scripts(row, i, item));
      else if (startsMode(source)) out += `${source} `;   // 管着后面所有字的（\displaystyle、\color、\\）：包起来就管不到了。它自己不画字
      // 底字和它的标包在一起，标里面另外有自己的颜色：KaTeX 看底字是什么来定标的位置，底字单独包一层会变样
      else if (attached(next)) { out += tag(row, i, (color) => body(item, color) + scripts(row, i + 1, next)); i++; }
      else out += tag(row, i, (color) => body(item, color));
    }
    return out;
  }
  /** 一项：能进去的几处换成标好的，别的照抄。里面自己写了颜色的，换成它的号。 */
  function body(item: Item, color: string): string {
    if (!item.slots.length) return tex.slice(item.from, item.to).replace(/\\(textcolor|color)\s*\{[^{}]*\}/g, (_, name: string) => `\\${name}{${color}}`);
    let out = "", at = item.from;
    for (const { from, to, row } of item.slots) {
      const inner = rowOf(row, item);
      out += tex.slice(at, from) + (row.wrap === "none" ? inner : `{${inner}}`);
      at = to;
    }
    return out + tex.slice(at, item.to);
  }
  function scripts(row: Row, index: number, item: Item): string {
    let out = "";
    if (item.own) {
      const lost = lostBase(d, item);
      if (lost) boxes.push(d.holes.find((p) => p > item.from && p < item.slots[0]!.from)!);
      out = lost ? `{${tag(row, index, () => BOX, true)}}` : "{}";
    }
    const inside = (name: "sub" | "sup"): string => { const s = item.slots.find((x) => x.name === name); return s ? `{${rowOf(s.row, item)}}` : ""; };
    const sub = inside("sub"), sup = inside("sup"), { primes } = item;
    if (sub) out += `_${sub}`;
    if (primes) out += `^{${tag(row, index, () => "\\prime".repeat(primes.to - primes.from))}${sup}}`;   // f'^2 在 KaTeX 里就是 f^{\prime{2}}
    else if (sup) out += `^${sup}`;
    return out;
  }

  const tagged = rowOf(top, null);
  let shown = "", at = 0;
  for (const p of boxes.sort((a, b) => a - b)) { shown += tex.slice(at, p) + BOX; at = p; }
  return { top, shown: shown + tex.slice(at), tagged, owners };
}

// ── 两份画好的 DOM 逐字对上 ──

/** 画出来的一样东西：文字节点里的一个字，或者一条线、一个 svg（text = null）。 */
export interface Unit { readonly node: Element; readonly text: Text | null; readonly from: number; readonly to: number; readonly char: string }
export interface Owned extends Unit { readonly owner: Owner | null }

const LINES = ["frac-line", "overline-line", "underline-line", "rule", "fbox"];
function* units(node: Element): Generator<Unit> {
  if (node.classList.contains("tag") || (node as HTMLElement).style?.color === "transparent") return;   // \tag 的编号排在公式外面；\phantom 看不见
  if (node.nodeName.toLowerCase() === "svg" || LINES.some((c) => node.classList.contains(c))) { yield { node, text: null, from: 0, to: 0, char: "" }; return; }
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 1) yield* units(child as Element);
    else if (child.nodeType === 3) for (const m of (child as Text).data.matchAll(/[^\s​][̀-ͯ]*/gu)) yield { node, text: child as Text, from: m.index, to: m.index + m[0].length, char: m[0] };
  }
}
/** \dots 看后面跟着什么来定点的高低，包了一层就看不见了：这两种点算同一个字。 */
const sameChar = (a: string, b: string): boolean => a === b || (/^[…⋯]$/.test(a) && /^[…⋯]$/.test(b));

function ownerOf(node: Element, root: Element, owners: readonly Owner[]): Owner | null {
  for (let e = node; e !== root; e = e.parentElement!) {
    const color = (e as HTMLElement).style?.color;
    if (!color) continue;
    const [, r, g, b] = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color) ?? [];
    return Number(r) === parseInt(TAG, 16) ? owners[Number(g) * 256 + Number(b)] ?? null : null;
  }
  return null;
}
/** shown / tagged = 两份各自的 .katex-html。 */
export function matchUp(shown: Element, tagged: Element, owners: readonly Owner[]): Owned[] | null {
  const a = [...units(shown)], b = [...units(tagged)], out: Owned[] = [];
  if (a.length !== b.length) return null;
  for (let i = 0; i < a.length; i++) {
    const owner = ownerOf(b[i]!.node, tagged, owners);
    if (!sameChar(a[i]!.char, b[i]!.char) || (!owner && a[i]!.char)) return null;
    out.push({ ...a[i]!, owner });
  }
  return out;
}
