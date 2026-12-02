// 书的图操作（ADR-0009 / ADR-0014；契约 ai-docs/20261201-path-identity-contract.md；无 DOM）。
// created 2026-09-10 by Claude Fable 5.1；v2 树操作同日由树 session 落地；2026-12-01 Claude Fable 5.2 改成「页的身份 = 路径」。
//   · 页 = pages/ 下的一个文件，身份 = 从 pages/ 起的路径。有孩子的页 = 文件 + 同名文件夹；文件夹结构 = 树结构。
//   · 重名只在兄弟之间禁，按不带扩展名的名字比（page-path.ts pathKey）。打已有的兄弟名 = 跳到那一页；图片进门撞名 = 加 hex4。
//   · 森林：根下每一页都是一棵树的根。p.tree = 主干上的根（连子树）；p.loose = 不在主干上、有孩子的根；别的根 = 没孩子的散页（不列）。
//   · 不变量：孩子的路径 = childDir(父亲的路径) + "/" + 自己的文件名。所以改名 / 搬家 = 子树里每一页的路径一起换（rekey），换了谁记进 p.moved，宿主取走。
//   · 移出主干 = 整棵子树原样变成森林里另一棵树的根，不拆（契约 §1 第 6 条；原来「子树拆平、父子降成链接」的 detachToLinks 退役）。
//   · 废弃 = 只给最上面那一页（文件 + 同名文件夹）加前缀、连子树移出主干；里面的页名字不动。一页算不算废弃 = 路径里任一段带前缀（和 hidden 同一种算法；user 12-01「一个祖先废弃就全家完蛋」）。
//     彻底删除 = 只对废弃的页，连它文件夹里的一起删。
//   · links（指向）这一版界面下线（契约 §1 第 8 条）；数据和这里的函数留着，路径变了跟着改。
import { type Project, type NodeMeta, type TreeNode, writeNodeText, readNodeText, nodeKind, treeNodeName, treeNodeChildren } from "./format.ts";
import { isValidPagePath, pathKey, pathName, pathDir, joinPath, childDir, dirKey, splitPath, isInsideSubtree, rebasePath } from "./page-path.ts";
import { hex4 } from "../doc-model.ts";

export type NowFn = () => number;
const DEFAULT_NOW: NowFn = () => Date.now();
/** 那个位置已经有一页了（同一个文件夹下、不带扩展名同名）。宿主翻成人话。 */
export class NameTakenError extends Error { override name = "NameTakenError"; readonly taken: string; constructor(taken: string) { super(`name taken: ${taken}`); this.taken = taken; } }

/** 按撞名口径找已存在的页（同一个文件夹下、不带扩展名、大小写/NFC 不敏感）；没有 → null。 */
export function resolveName(p: Project, path: string): string | null {
  if (p.contents.has(path)) return path;
  const k = pathKey(path);
  for (const n of p.contents.keys()) if (pathKey(n) === k) return n;
  return null;
}
export function meta(p: Project, name: string): NodeMeta { let m = p.nodes.get(name); if (!m) { m = { links: [], created: 0, modified: 0 }; p.nodes.set(name, m); } return m; }
/** 父页（按文件夹找：父页的 pathKey = 这一页所在文件夹的键）；根下的页 → null。 */
function parentPage(p: Project, path: string): string | null {
  const dir = pathDir(path); if (!dir) return null;
  const k = dirKey(dir);
  for (const n of p.contents.keys()) if (pathKey(n) === k) return n;
  return null;
}
/** 子树里的页：自己在首，其余不保证顺序。 */
const subtreeMembers = (p: Project, path: string): string[] => [path, ...[...p.contents.keys()].filter((k) => isInsideSubtree(path, k))];

// ══ 结构（p.tree / p.loose）的内部件 ══
interface TreeLoc { arr: TreeNode[]; index: number; parent: string | null }
/** 在一组树里找（按路径的键）：所在数组 + 下标 + 父页（顶层 = null）；不在 → null。 */
function locate(nodes: TreeNode[], name: string, parent: string | null = null): TreeLoc | null {
  const k = pathKey(name);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (pathKey(treeNodeName(n)) === k) return { arr: nodes, index: i, parent };
    if (typeof n !== "string") { const r = locate(n.children, name, n.name); if (r) return r; }
  }
  return null;
}
/** 主干和别的树一起找。 */
const locateAny = (p: Project, name: string): TreeLoc | null => locate(p.tree, name) ?? locate(p.loose, name);
function mapTreeNames(nodes: TreeNode[], f: (n: string) => string): TreeNode[] {
  return nodes.map((n) => (typeof n === "string" ? f(n) : { name: f(n.name), children: mapTreeNames(n.children, f) }));
}
/** `{ name, children: [] }` → 字符串（组没了孩子就是普通页）；p.loose 里没孩子的根不列。 */
function collapseEmpty(p: Project): void {
  const walk = (nodes: TreeNode[]): TreeNode[] => nodes.map((n) => (typeof n === "string" ? n : n.children.length ? { name: n.name, children: walk(n.children) } : n.name));
  p.tree = walk(p.tree);
  p.loose = walk(p.loose).filter((n) => typeof n !== "string");
}
/** 把一页（连子树）从结构里摘下来；没列在结构里的散页 → 它自己的路径。 */
function take(p: Project, x: string): TreeNode {
  const l = locateAny(p, x); if (!l) return x;
  const [n] = l.arr.splice(l.index, 1);
  collapseEmpty(p);
  return n!;
}
/** parent 的孩子数组（没有就升格成组；parent 是没列出来的散页 → 进 p.loose）。 */
function childrenArrayOf(p: Project, parent: string): TreeNode[] {
  const l = locateAny(p, parent);
  if (!l) { const g = { name: parent, children: [] as TreeNode[] }; p.loose.push(g); return g.children; }
  const s = l.arr[l.index]!;
  if (typeof s !== "string") return s.children;
  const g = { name: s, children: [] as TreeNode[] }; l.arr[l.index] = g; return g.children;
}
const putLoose = (p: Project, node: TreeNode): void => { if (typeof node !== "string" && node.children.length) p.loose.push(node); };
/** 子树里每一页的路径从 from… 换成 to…：文件、页表、结构、links、cover、editor-state 一起换；换了谁记进 p.moved。 */
function rekey(p: Project, from: string, to: string): void {
  if (from === to) return;
  const map = (x: string): string => rebasePath(x, from, to);
  const moving = subtreeMembers(p, from).map((k) => ({ from: k, to: map(k), bytes: p.contents.get(k)!, meta: p.nodes.get(k) }));
  for (const m of moving) { p.contents.delete(m.from); p.nodes.delete(m.from); }
  for (const m of moving) { p.contents.set(m.to, m.bytes); if (m.meta) p.nodes.set(m.to, m.meta); p.moved.push({ from: m.from, to: m.to }); }
  for (const [, mm] of p.nodes) if (mm.links.length) mm.links = mm.links.map(map);
  p.tree = mapTreeNames(p.tree, map); p.loose = mapTreeNames(p.loose, map);
  if (p.cover) p.cover = map(p.cover);   // 封面来源页跟着走（graph.json cover）
  if (p.editorState.last) p.editorState.last = map(p.editorState.last);
  p.editorState.back = p.editorState.back.map(map);
  if (p.editorState.exportCovers) p.editorState.exportCovers = Object.fromEntries(Object.entries(p.editorState.exportCovers).map(([a, b]) => [map(a), map(b)]));   // 导出封面的指派跟着走
  if (p.editorState.advBackdrop) p.editorState.advBackdrop = map(p.editorState.advBackdrop);   // 对话框背景跟着走
}
/** 搬家的核心：x（连子树）换到文件夹 newDir 下，结构上由 put 放好。那里已有同名的 → 抛 NameTakenError，什么都不动。返回新路径。 */
function moveTo(p: Project, x: string, newDir: string, put: (node: TreeNode) => void): string {
  const dest = joinPath(newDir, pathName(x));
  if (pathKey(dest) !== pathKey(x)) { const clash = resolveName(p, dest); if (clash) throw new NameTakenError(clash); }
  put(take(p, x));
  rekey(p, x, dest);
  collapseEmpty(p);
  return dest;
}
/** 落一页的字节：文件夹的写法对齐到父页的名字；父页不在 → 抛；在文件夹里的页顺手挂到父页的孩子末尾。返回最后的路径。 */
function addPage(p: Project, path: string, bytes: Uint8Array, now: NowFn): string {
  const parent = parentPage(p, path);
  if (pathDir(path) && !parent) throw new Error(`no page owns the folder: ${pathDir(path)}`);
  const final = parent ? joinPath(childDir(parent), pathName(path)) : path;
  p.contents.set(final, bytes);
  const t = now(); p.nodes.set(final, { links: [], created: t, modified: t });
  if (parent) childrenArrayOf(p, parent).push(final);
  return final;
}

// ══ 页 ══
/** 新建页（path = 文件夹 + 文件名；根下 = 只有文件名）：那个位置已有同名的 = 不新建、返回已有的（契约 §1 第 4 条；正文不覆盖）。
 *  根下的新页 = 散页（进主干走 insertSibling / attach*）；文件夹里的新页 = 父页的孩子末尾。返回最终路径。 */
export function createNode(p: Project, path: string, text = "", now: NowFn = DEFAULT_NOW): { name: string; created: boolean } {
  const nfc = path.normalize("NFC");
  if (!isValidPagePath(nfc)) throw new Error(`invalid page name: ${path}`);
  const existing = resolveName(p, nfc);
  if (existing) return { name: existing, created: false };
  const final = addPage(p, nfc, new Uint8Array(0), now);
  writeNodeText(p, final, text);
  return { name: final, created: true };
}
/** 新书的第一页 = 主干的第一个根（唯一的默认页）。新建书 / 升 txt 成书共用这一处——别再各自 emptyProject + createNode（2026-09-10 深夜 user 真机「加兄弟怎么没了」：升上来的书第一页是散页）。返回最终路径。 */
export function seedBook(p: Project, firstPage: string, text = "", now: NowFn = DEFAULT_NOW): string {
  const r = createNode(p, firstPage, text, now);
  if (!inTree(p, r.name)) p.tree.push(take(p, r.name));
  p.editorState.last = r.name;
  return r.name;
}
/** 写正文（内容变了才 touch modified）。 */
export function setNodeText(p: Project, name: string, text: string, now: NowFn = DEFAULT_NOW): boolean {
  const cur = readNodeText(p, name);
  if (cur === text) return false;
  writeNodeText(p, name, text);
  const m = meta(p, name); m.modified = now(); if (!m.created) m.created = m.modified;
  return true;
}
/** 重排出边（只准重排：目标必须都是已有文件的页，悬空一律丢）。 */
export function setLinks(p: Project, name: string, links: string[], now: NowFn = DEFAULT_NOW): void {
  const m = meta(p, name);
  const out: string[] = [];
  for (const l of links) { const r = resolveName(p, l); if (r && !out.includes(r)) out.push(r); }
  m.links = out;
  m.modified = now();
}
/** 加一条出边（默认末尾）；目标必须有文件 → 没有则抛；已有则不重复。 */
export function link(p: Project, from: string, to: string, opts: { at?: "top" | "bottom"; now?: NowFn } = {}): boolean {
  const t = resolveName(p, to); if (!t) throw new Error(`no such page: ${to}`);
  const m = meta(p, from);
  if (m.links.includes(t)) return false;
  if (opts.at === "top") m.links.unshift(t); else m.links.push(t);
  m.modified = (opts.now ?? DEFAULT_NOW)();
  return true;
}
export function unlink(p: Project, from: string, to: string, now: NowFn = DEFAULT_NOW): boolean {
  const m = meta(p, from); const k = pathKey(to); const before = m.links.length;
  m.links = m.links.filter((l) => pathKey(l) !== k);
  if (m.links.length !== before) { m.modified = now(); return true; }
  return false;
}
/** 一页的出边（数组顺序 = 用户手排）。 */
export const links = (p: Project, name: string): string[] => [...meta(p, name).links];
// ── 图片页 / 字节页（2.1） ──
/** 唯一化（在 path 的那个文件夹里）：撞名 → `stem-hex4.ext`（user 2026-09-10「撞名加 hash，我最讨厌 123 这种的序号焦虑」）。不撞 → 原样（NFC）。 */
export function uniqueNodeName(p: Project, path: string): string {
  const nfc = path.normalize("NFC");
  if (!resolveName(p, nfc)) return nfc;
  const dir = pathDir(nfc), name = pathName(nfc);
  const m = name.match(/^(.*?)(\.[A-Za-z0-9]{1,8})?$/); const base = m?.[1] ?? name, ext = m?.[2] ?? "";
  for (let i = 0; i < 64; i++) { const cand = joinPath(dir, `${base}-${hex4()}${ext}`); if (!resolveName(p, cand)) return cand; }
  throw new Error("could not find a unique name");
}
/** 图片进门落在哪：某一页之后（同一层）/ 某一页之下（孩子末尾）；不给 = 根下的散页。 */
export type BytesPlace = { after: string } | { under: string };
/** 新建字节页（图片进门）：撞名不跳、加 hex4（新字节不是同一页）。name = 文件名；落点由 place 定。返回最终路径。 */
export function createBytesNode(p: Project, name: string, bytes: Uint8Array, now: NowFn = DEFAULT_NOW, place?: BytesPlace): string {
  const anchor = place ? resolveName(p, "after" in place ? place.after : place.under) : null;
  if (place && !anchor) throw new Error(`no such page: ${"after" in place ? place.after : place.under}`);
  const dir = !place ? "" : "after" in place ? pathDir(anchor!) : childDir(anchor!);
  const n = uniqueNodeName(p, joinPath(dir, pathName(name)));
  if (!isValidPagePath(n)) throw new Error(`invalid page name: ${name}`);
  const final = addPage(p, n, bytes, now);
  if (place && "after" in place) { const al = locateAny(p, anchor!); if (al) { const node = take(p, final); const al2 = locateAny(p, anchor!)!; al2.arr.splice(al2.index + 1, 0, node); } }
  return final;
}
/** 替换字节（「替换图片」：保名只换内容）。 */
export function replaceNodeBytes(p: Project, name: string, bytes: Uint8Array, now: NowFn = DEFAULT_NOW): void {
  const n = resolveName(p, name); if (!n) throw new Error(`no such page: ${name}`);
  p.contents.set(n, bytes);
  const m = meta(p, n); m.modified = now(); if (!m.created) m.created = m.modified;
}
/** 反链 = 查询（不存）：谁的 links 里有这一页。 */
export function backlinks(p: Project, name: string): string[] {
  const k = pathKey(name); const out: string[] = [];
  for (const [n, m] of p.nodes) if (m.links.some((l) => pathKey(l) === k)) out.push(n);
  return out.sort();
}
/** 改名：只换最后一段（to 给文件名或整条路径都行，只看它的最后一段），文件夹跟着改、子树里的路径跟着换。同一个文件夹下已有同名的 → 抛 NameTakenError。返回新路径。 */
export function renameNode(p: Project, from: string, to: string, now: NowFn = DEFAULT_NOW): string {
  const src = resolveName(p, from); if (!src) throw new Error(`no such page: ${from}`);
  const dest = joinPath(pathDir(src), pathName(to.normalize("NFC")));
  if (!isValidPagePath(dest)) throw new Error(`invalid page name: ${to}`);
  if (dest === src) return src;
  const clash = resolveName(p, dest);
  if (clash && clash !== src) throw new NameTakenError(clash);
  rekey(p, src, dest);
  meta(p, dest).modified = now();
  return dest;
}
/** 路径里任一段带废弃前缀 = 废弃的（自己，或者住在废弃页的文件夹里）。 */
export const isDiscardedPath = (path: string, prefixes: readonly string[]): boolean => splitPath(path).some((seg) => prefixes.some((pre) => pre && seg.startsWith(pre)));
/** 废弃（用户面 = 删除）：最上面那一页改名 `<prefix>x`（根下撞名 → hex4），连子树移出主干、成为根下的另一棵树；里面的页名字不动（路径跟着换开头）。不删字节。
 *  已经废弃的（自己带前缀 / 住在废弃页里）不再套第二层。返回 { renamed: 路径变了的页（x 在首）, detached: 跟着走的子页数 }。 */
export function discard(p: Project, name: string, prefix: string, now: NowFn = DEFAULT_NOW, prefixes: readonly string[] = [prefix]): { renamed: { from: string; to: string }[]; detached: number } {
  const n = resolveName(p, name); if (!n) throw new Error(`no such page: ${name}`);
  const count = subtreeMembers(p, n).length - 1;
  if (isDiscardedPath(pathDir(n), prefixes)) return { renamed: [{ from: n, to: n }], detached: 0 };   // 住在废弃页里：已经算废弃
  const own = pathName(n);
  const want = isDiscardedPath(own, prefixes) ? own : prefix + own;
  const dest = pathKey(want) === pathKey(n) ? n : uniqueNodeName(p, want);
  const mark = p.moved.length;
  putLoose(p, take(p, n));
  rekey(p, n, dest);
  collapseEmpty(p);
  if (dest !== n) meta(p, dest).modified = now();
  const renamed = p.moved.slice(mark).sort((a, b) => Number(b.to === dest) - Number(a.to === dest));
  return { renamed: renamed.length ? renamed : [{ from: n, to: n }], detached: count };
}
/** 彻底删除：只对废弃的页（别的 → 抛；UI 先弹 sheet 写明连带几页）。连它文件夹里的一起删。返回删掉的路径（x 在首）。 */
export function purge(p: Project, name: string, prefixes: readonly string[]): string[] {
  const n = resolveName(p, name); if (!n) throw new Error(`no such page: ${name}`);
  if (!isDiscardedPath(n, prefixes)) throw new Error(`not a discarded page: ${n}`);
  const gone = subtreeMembers(p, n);
  deleteNode(p, n);
  return gone;
}
/** 删除页，连它文件夹里的一起（文件夹结构 = 树结构：父页没了，子页没有地方住）。指向它们的边、cover、editor-state 里的引用一并清掉。UI 只经 purge 用它。 */
export function deleteNode(p: Project, name: string): boolean {
  const n = resolveName(p, name); if (!n) return false;
  const gone = new Set(subtreeMembers(p, n));
  take(p, n);
  for (const g of gone) { p.contents.delete(g); p.nodes.delete(g); }
  for (const [, m] of p.nodes) if (m.links.length) m.links = m.links.filter((l) => !gone.has(l));
  if (p.cover && gone.has(p.cover)) p.cover = null;   // 来源页没了 = 封面无出处（thumbnail 快照留着）
  if (p.editorState.last && gone.has(p.editorState.last)) p.editorState.last = null;
  p.editorState.back = p.editorState.back.filter((x) => !gone.has(x));
  if (p.editorState.exportCovers) p.editorState.exportCovers = Object.fromEntries(Object.entries(p.editorState.exportCovers).filter(([a, b]) => !gone.has(a) && !gone.has(b)));   // 页没了，指派跟着没
  if (p.editorState.advBackdrop && gone.has(p.editorState.advBackdrop)) delete p.editorState.advBackdrop;   // 对话框背景同上
  return true;
}
/** 检索（结果临时）：页名（最后一段）或正文包含 q（大小写不敏感）。返回路径，按 modified 降序。最少字数默认 1。 */
export function search(p: Project, q: string, opts: { minChars?: number; limit?: number } = {}): string[] {
  const min = opts.minChars ?? 1; const needle = q.normalize("NFC").toLowerCase();
  if (needle.length < min) return [];
  const hits: { name: string; modified: number }[] = [];
  for (const n of p.contents.keys()) {
    const inName = pathName(n).toLowerCase().includes(needle);
    const inText = !inName && nodeKind(n) === "txt" && (readNodeText(p, n) ?? "").toLowerCase().includes(needle);   // 图片页只搜名字（字节不是文字）
    if (inName || inText) hits.push({ name: n, modified: p.nodes.get(n)?.modified ?? 0 });
  }
  hits.sort((a, b) => b.modified - a.modified || a.name.localeCompare(b.name));
  return hits.slice(0, opts.limit ?? 50).map((h) => h.name);
}

// ══ 树 ══
/** 在主干上（主干上的根，或者它们子树里的页）。 */
export const inTree = (p: Project, name: string): boolean => !!locate(p.tree, name);
/** 父页；根（主干上的或别的）/ 找不到 → null。 */
export function treeParent(p: Project, name: string): string | null { return locateAny(p, name)?.parent ?? null; }
/** 同一层的兄弟（含自己，数组顺序）。主干上的页、别的树里有父亲的页都有；不在主干上的根（散页 / 别的树的根）→ []。 */
export function treeSiblings(p: Project, name: string): string[] { const l = locateAny(p, name); return l && l.arr !== p.loose ? l.arr.map(treeNodeName) : []; }
/** 孩子（数组顺序）；没孩子 → []。 */
export function treeChildren(p: Project, name: string): string[] { const l = locateAny(p, name); return l ? treeNodeChildren(l.arr[l.index]!).map(treeNodeName) : []; }
/** 祖先链：根 → … → 自己；不在主干上 → []。 */
export function treePath(p: Project, name: string): string[] {
  const out: string[] = []; let cur: string | null = resolveName(p, name);
  if (!cur || !inTree(p, cur)) return [];
  while (cur) { out.unshift(cur); cur = treeParent(p, cur); }
  return out;
}
/** 前序 DFS：自己 → 孩子 → 下一个兄弟 → 回溯（ADR-0014 §6；上一页/下一页与导出的顺序）。不给 root = 主干。 */
export function dfsOrder(p: Project, root?: TreeNode[]): string[] {
  const out: string[] = [];
  const walk = (nodes: TreeNode[]) => { for (const n of nodes) { out.push(treeNodeName(n)); walk(treeNodeChildren(n)); } };
  walk(root ?? p.tree);
  return out;
}
/** 上一页 / 下一页（首尾不绕回：树首 prev = null、树尾 next = null；不在主干上 = null）。 */
export function dfsPrev(p: Project, name: string): string | null { const o = dfsOrder(p); const i = o.findIndex((n) => pathKey(n) === pathKey(name)); return i > 0 ? o[i - 1]! : null; }
export function dfsNext(p: Project, name: string): string | null { const o = dfsOrder(p); const i = o.findIndex((n) => pathKey(n) === pathKey(name)); return i >= 0 && i < o.length - 1 ? o[i + 1]! : null; }
/** 上移 / 下移：只在同一层里交换；到头 / 不在主干上 → false。 */
export function moveUp(p: Project, name: string): boolean { const l = locate(p.tree, name); if (!l || l.index === 0) return false; [l.arr[l.index - 1], l.arr[l.index]] = [l.arr[l.index]!, l.arr[l.index - 1]!]; return true; }
export function moveDown(p: Project, name: string): boolean { const l = locate(p.tree, name); if (!l || l.index >= l.arr.length - 1) return false; [l.arr[l.index + 1], l.arr[l.index]] = [l.arr[l.index]!, l.arr[l.index + 1]!]; return true; }
/** 整层重排（拖拽 / 按日期排，v3.1.0）：parent 的孩子（null = 主干的顶层）换成 order 的顺序。
 *  order 必须正好是这一层现有的页换个次序，否则抛——UI 拿的列表过期了不许半排。顺序没变 → false。子树跟着各自的节点走。 */
export function reorderChildren(p: Project, parent: string | null, order: readonly string[]): boolean {
  let arr: TreeNode[];
  if (parent == null) arr = p.tree;
  else { const l = locateAny(p, parent); if (!l) throw new Error(`reorderChildren: not in tree: ${parent}`); arr = treeNodeChildren(l.arr[l.index]!); }
  const byKey = new Map(arr.map((n) => [pathKey(treeNodeName(n)), n] as const));
  const next = order.map((n) => byKey.get(pathKey(n)));
  if (next.length !== arr.length || new Set(order.map(pathKey)).size !== arr.length || next.some((n) => !n)) throw new Error("reorderChildren: order is not a permutation of the current children");
  if (next.every((n, i) => n === arr[i])) return false;
  arr.splice(0, arr.length, ...(next as TreeNode[]));
  return true;
}
/** 升级：x 出到父亲那一层，排在父亲之后（文件夹跟着搬）；已是根 → false。那一层已有同名的 → 抛 NameTakenError。 */
export function outdent(p: Project, name: string): boolean {
  const l = locateAny(p, name); if (!l || l.parent == null) return false;
  const parent = l.parent, x = treeNodeName(l.arr[l.index]!);
  moveTo(p, x, pathDir(parent), (node) => { const pl = locateAny(p, parent); if (!pl || pl.arr === p.loose) putLoose(p, node); else pl.arr.splice(pl.index + 1, 0, node); });
  return true;
}
/** 降级：x 进到上一个兄弟 S 的孩子末尾（文件夹跟着搬）；没有上一个兄弟 → false。S 下面已有同名的 → 抛 NameTakenError。 */
export function indent(p: Project, name: string): boolean {
  const l = locateAny(p, name); if (!l || l.index === 0 || l.arr === p.loose) return false;
  const x = treeNodeName(l.arr[l.index]!), s = treeNodeName(l.arr[l.index - 1]!);
  moveTo(p, x, childDir(s), (node) => { childrenArrayOf(p, s).push(node); });
  return true;
}
/** 移出主干（用户面动作；契约 §1 第 6 条）：x 连同子树原样变成根下的另一棵树，不拆、不改名（文件夹搬到根下）。返回跟着走的子页数；不在主干上 → null。根下已有同名的 → 抛 NameTakenError。 */
export function detachSubtree(p: Project, name: string): number | null {
  const l = locate(p.tree, name); if (!l) return null;
  const x = treeNodeName(l.arr[l.index]!);
  const count = subtreeMembers(p, x).length - 1;
  moveTo(p, x, "", (node) => putLoose(p, node));
  return count;
}
/** 搬家：x 放到 anchor 之后（同一层），子树跟着走。anchor 在 x 的子树里 → 抛（不能把自己放进自己）；anchor 不在主干上 → 抛；那一层已有同名的 → 抛 NameTakenError。 */
export function attachAfter(p: Project, name: string, anchor: string): void {
  const x = resolveName(p, name), a = resolveName(p, anchor);
  if (!x) throw new Error(`no such page: ${name}`); if (!a) throw new Error(`no such page: ${anchor}`);
  if (x === a) throw new Error("cannot attach a page after itself");
  if (isInsideSubtree(x, a)) throw new Error("anchor is inside the page's own subtree");
  if (!locate(p.tree, a)) throw new Error(`anchor not in tree: ${anchor}`);
  moveTo(p, x, pathDir(a), (node) => { const al = locateAny(p, a)!; al.arr.splice(al.index + 1, 0, node); });
}
/** 搬家：x 放到 parent 之下（孩子末尾）。规则同 attachAfter。 */
export function attachUnder(p: Project, name: string, parent: string): void {
  const x = resolveName(p, name), pa = resolveName(p, parent);
  if (!x) throw new Error(`no such page: ${name}`); if (!pa) throw new Error(`no such page: ${parent}`);
  if (x === pa) throw new Error("cannot attach a page under itself");
  if (isInsideSubtree(x, pa)) throw new Error("parent is inside the page's own subtree");
  if (!locate(p.tree, pa)) throw new Error(`parent not in tree: ${parent}`);
  moveTo(p, x, childDir(pa), (node) => { childrenArrayOf(p, pa).push(node); });
}
/** 放到主干的最末尾（成为主干上的一个根）。 */
export function attachAtEnd(p: Project, name: string): void {
  const x = resolveName(p, name); if (!x) throw new Error(`no such page: ${name}`);
  moveTo(p, x, "", (node) => { p.tree.push(node); });
}
export type InsertResult = { name: string; created: boolean; placed: boolean };
/** 「+ 兄弟」：在 after 那一层打一个名字。新名 = 当场建空文件并排在 after 之后；这一层已有这个名字 = 不新建：它是根下的散页 / 别的树 → 收进主干、排到这里；已在主干上 → 位置不动（placed:false，调用方跳过去即可）。 */
export function insertSibling(p: Project, after: string, newName: string, now: NowFn = DEFAULT_NOW): InsertResult {
  const a = resolveName(p, after); if (!a || !inTree(p, a)) throw new Error(`anchor not in tree: ${after}`);
  const r = createNode(p, joinPath(pathDir(a), pathName(newName)), "", now);
  if (!r.created && inTree(p, r.name)) return { name: r.name, created: false, placed: false };
  const node = take(p, r.name);
  const al = locateAny(p, a)!; al.arr.splice(al.index + 1, 0, node);
  return { name: r.name, created: r.created, placed: true };
}
/** 「+ 子节」（parent 在不在主干上都行：根下每一页都是一棵树的根）：在 parent 下面打一个名字。新名 = 建空文件、排在孩子末尾；已有这个名字的孩子 = 不新建、位置不动。 */
export function insertChild(p: Project, parent: string, newName: string, now: NowFn = DEFAULT_NOW): InsertResult {
  const pa = resolveName(p, parent); if (!pa) throw new Error(`no such page: ${parent}`);
  const r = createNode(p, joinPath(childDir(pa), pathName(newName)), "", now);
  return { name: r.name, created: r.created, placed: r.created };
}
// ── hidden（2026-09-30 user「和 unity 一样，parent hidden -> all child hidden，免得有奇怪的孤儿」「不帮 user 发明语义，只用最 generic 机械的，所以就 hidden」）──
//   每页一面自己的旗子（activeSelf），有效值 = 自己 ∨ 树上任一祖先（activeInHierarchy）；只沿树（归属）传播、不沿 links（指向）。
//   出门（导出 / 长图 / 字数）看有效值：整支砍掉；workbench（导航 / 侧栏 / 检索 / 参考窗）什么都看得见，只画灰。
/** 这页自己的旗子。 */
export const isHidden = (p: Project, name: string): boolean => { const n = resolveName(p, name); return !!n && p.nodes.get(n)?.hidden === true; };
export function setHidden(p: Project, name: string, v: boolean): void {
  const n = resolveName(p, name); if (!n) throw new Error(`no such page: ${name}`);
  const m = meta(p, n); if (v) m.hidden = true; else delete m.hidden;
}
/** 最近一个自己标了 hidden 的祖先（不含自己）；没有 → null。散页 → null。 */
export function hiddenAncestor(p: Project, name: string): string | null {
  let cur = resolveName(p, name);
  while (cur) { const parent = treeParent(p, cur); if (!parent) return null; if (p.nodes.get(parent)?.hidden === true) return parent; cur = parent; }
  return null;
}
/** 有效值（Unity activeInHierarchy）：自己 ∨ 任一祖先。 */
export const isHiddenInTree = (p: Project, name: string): boolean => isHidden(p, name) || hiddenAncestor(p, name) != null;
/** 出门的页序：前序 DFS，自己标了 hidden 的节点连同整支跳过。root 不给 = 整棵树。 */
export function visibleOrder(p: Project, root?: TreeNode[]): string[] {
  const out: string[] = [];
  const walk = (nodes: TreeNode[]) => { for (const n of nodes) { const name = treeNodeName(n); if (p.nodes.get(name)?.hidden === true) continue; out.push(name); walk(treeNodeChildren(n)); } };
  walk(root ?? p.tree);
  return out;
}
/** 这一支出门的页序：**点名的那一页（root）一定在**——它自己藏没藏、被哪个祖先藏着都不看；它下面的页照旧，自己标了 hidden 的连同整支剪掉。散页 = 只有自己。
 *  user 2026-10-01「导出当前支和本页的时候忽视本页的visibility，只看子叶的」：hidden 管的是「跟着整本 / 跟着上级出门时带不带它」，人点名要导出这一页就是要它。
 *  （2026-09-30 的首版是 root 被藏 → 空。） */
export function visibleSubtreeOrder(p: Project, name: string): string[] {
  const n = resolveName(p, name); if (!n) throw new Error(`no such page: ${name}`);
  const l = locateAny(p, n);
  return l ? [n, ...visibleOrder(p, treeNodeChildren(l.arr[l.index]!))] : [n];
}
/** 这一支的页序：选中页的子树前序 DFS；不在树里 → 只有它自己。导航用；导出走 visibleSubtreeOrder（hidden 的支不出门）。 */
export function subtreeOrder(p: Project, name: string): string[] {
  const n = resolveName(p, name); if (!n) throw new Error(`no such page: ${name}`);
  const l = locateAny(p, n);
  return l ? dfsOrder(p, [l.arr[l.index]!]) : [n];
}
export function exportSubtree(p: Project, name: string): string {
  const order = visibleSubtreeOrder(p, name);   // 这一页一定在；它下面 hidden 的支不出门
  return order.filter((x) => nodeKind(x) === "txt").map((x) => (readNodeText(p, x) ?? "").replace(/\s+$/, "")).join("\n\n") + "\n";
}
