// 目录的行：书的树 → 零件库树形列表要的行（纯函数，无 DOM）。created 2026-12-29 by Claude Code，工单 ai-docs/workorders/toc-window.md
//   第 0 行是书名，主干整棵铺在它下面。主干外的页（移出主干的、废弃的、散着的）收在最后一组「不在目录里」。
//   Markdown 页下面的图片页不和子节混排：正文里用着的收成一行「配图 n」，没用到的收成另一行。
import type { TreeListRow } from "@internal/workbench-elements";
import { nodeKind, type TreeNode } from "./format.ts";
import { pageDate, shortPageDate } from "./page-date.ts";
import { listName } from "./page-label.ts";

/** 不是页的行。页的路径不以斜杠开头，所以撞不上。 */
export const BOOK = "//book", OUTSIDE = "//outside";
const USED = "//used/", UNUSED = "//unused/";
export const isPageRow = (id: string): boolean => !id.startsWith("//");

export interface TocSource {
  title: string;
  tree: readonly TreeNode[];
  loose: readonly TreeNode[];
  /** 书里所有的页。 */
  names: Iterable<string>;
  /** 正文用着的图片页。 */
  figures: ReadonlySet<string>;
  current: string | null;
}
export interface TocView {
  /** 展开着的行（页的路径，或者上面那几种组的 id）。 */
  open: ReadonlySet<string>;
  hideDate: boolean;
  canEdit: boolean;
  /** 不出门的页（自己藏的、跟着上级藏的）。 */
  hidden: (name: string) => boolean;
  discarded: (name: string) => boolean;
  /** 日期那几个字的悬停提示。 */
  tip: (name: string) => string;
  text: { outside: (n: number) => string; used: (n: number) => string; unused: (n: number) => string };
}
const nameOf = (n: TreeNode): string => (typeof n === "string" ? n : n.name);
const kidsOf = (n: TreeNode): readonly TreeNode[] => (typeof n === "string" ? [] : n.children);

export function pageRow(name: string, depth: number, v: TocView, current: string | null, caret: "open" | "closed" | null, drag: boolean): TreeListRow {
  const pd = pageDate(name), marks: string[] = [];
  if (name === current) marks.push("here");
  if (v.hidden(name) || v.discarded(name)) marks.push("hidden");
  return { id: name, depth, label: listName(name, v.hideDate), caret, marks, cells: [], rename: v.canEdit, drag: drag && v.canEdit, menu: true,
    ...(nodeKind(name) === "image" ? { icon: "image" } : {}),
    ...(pd ? { tag: { text: shortPageDate(pd.date), label: v.tip(name) } } : {}) };
}
const group = (id: string, depth: number, label: string, open: boolean, icon?: string): TreeListRow => ({ id, depth, label, ...(icon ? { icon } : {}), caret: open ? "open" : "closed", marks: [], cells: [], rename: false, drag: false });

export function tocRows(s: TocSource, v: TocView): TreeListRow[] {
  const rows: TreeListRow[] = [{ id: BOOK, depth: 0, label: s.title, icon: "book", caret: null, marks: [], cells: [], rename: false, drag: false, menu: true }];
  const walk = (nodes: readonly TreeNode[], depth: number): void => {
    for (const n of nodes) {
      const name = nameOf(n), kids = kidsOf(n), md = nodeKind(name) === "md";
      const used = kids.filter((k) => s.figures.has(nameOf(k)));
      const unused = md ? kids.filter((k) => !s.figures.has(nameOf(k)) && nodeKind(nameOf(k)) === "image") : [];
      const own = kids.filter((k) => !used.includes(k) && !unused.includes(k));
      const open = v.open.has(name);
      rows.push(pageRow(name, depth, v, s.current, kids.length ? (open ? "open" : "closed") : null, true));
      if (!open) continue;
      walk(own, depth + 1);
      for (const [id, list, label] of [[USED + name, used, v.text.used], [UNUSED + name, unused, v.text.unused]] as const) {
        if (!list.length) continue;
        const on = v.open.has(id);
        rows.push(group(id, depth + 1, label(list.length), on, "image"));
        if (on) for (const k of list) rows.push(pageRow(nameOf(k), depth + 2, v, s.current, null, false));
      }
    }
  };
  walk(s.tree, 1);
  // 主干外：有孩子的那几棵 + 没列出来的散页（没有孩子的根，loose 里不记）
  const listed = new Set<string>();
  const mark = (nodes: readonly TreeNode[]): void => { for (const n of nodes) { listed.add(nameOf(n)); mark(kidsOf(n)); } };
  mark(s.tree); mark(s.loose);
  const outside: TreeNode[] = [...s.loose, ...[...s.names].filter((n) => !listed.has(n))];
  if (outside.length) {
    outside.sort((a, b) => Number(v.discarded(nameOf(a))) - Number(v.discarded(nameOf(b))) || nameOf(a).localeCompare(nameOf(b), "zh"));
    const on = v.open.has(OUTSIDE);
    rows.push(group(OUTSIDE, 0, v.text.outside(outside.length), on));
    if (on) walk(outside, 1);
  }
  return rows;
}
/** 要让 name 露出来，得展开哪几行（不含它自己）。 */
export function rowsAbove(s: TocSource, name: string): string[] {
  const find = (nodes: readonly TreeNode[], above: string[]): string[] | null => {
    for (const n of nodes) {
      if (nameOf(n) === name) return above;
      const r = find(kidsOf(n), [...above, nameOf(n)]); if (r) return r;
    }
    return null;
  };
  const trunk = find(s.tree, []);
  const path = trunk ?? [OUTSIDE, ...(find(s.loose, []) ?? [])];
  const parent = path.at(-1);
  if (parent && isPageRow(parent) && nodeKind(name) === "image") { if (s.figures.has(name)) path.push(USED + parent); else if (nodeKind(parent) === "md") path.push(UNUSED + parent); }
  return path;
}
/** 所有能展开的行。 */
export function foldableRows(s: TocSource): string[] {
  const out: string[] = [];
  const walk = (nodes: readonly TreeNode[]): void => { for (const n of nodes) if (kidsOf(n).length) { out.push(nameOf(n)); walk(kidsOf(n)); } };
  walk(s.tree); walk(s.loose);
  return out;
}
/** 放下之后那一层的先后：把 name 插到 before 前面（null、或者不在这一层里 = 排最后）。 */
export function placeBefore(siblings: readonly string[], name: string, before: string | null): string[] {
  const rest = siblings.filter((n) => n !== name), i = before == null ? -1 : rest.indexOf(before);
  return i < 0 ? [...rest, name] : [...rest.slice(0, i), name, ...rest.slice(i)];
}
