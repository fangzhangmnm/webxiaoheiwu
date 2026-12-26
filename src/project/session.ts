// 书会话（headless；ADR-0008/0009/0010/0014）：一个打开的 `<名字>.webxiaoheiwu.zip` 的内存态 + 落盘节律。
// created 2026-09-10 by Claude Fable 5.1；v2 树动词同日由树 session 落地。UI 归 user；这里只管数据与不变量：
//   · 正文改了才 dirty；**跳转 / 滚动不标脏**（ADR-0010）——editor-state.last 随下一次保存写
//   · 落盘 = 整包重写（ADR-0008 §4），字节源 = packProject（同内容同字节）
//   · 撞名 = 链接不是新建；占位符已废（ADR-0014 §4）：跳到没有的名字 = 抛，不再「跳上去才生文件」
//   · 改动动词表（全部经 assertMutable 一道守卫；user 2026-09-10「不要 ad hoc add hooks…workpiece 级别」）：正文 / spawn / 兄弟·子节新建 / 连·断·排序 / 改名 / 删 / 废弃 / 彻底删 /
//     树移动六件（上移·下移·升级·降级·移出树·归档）/ 图片页（可指定位置）/ 封面 / 断入边 / 修改锁本身。删除模型 = 断开链接 / 废弃 / 彻底删除 三个显式动词，无引用计数（ADR-0014 §8）
import { type Project, type UnpackResult, type EditorState, emptyProject, nodeKind, packProject, unpackProject, readNodeText, treeNodeName } from "./format.ts";
import { figuresIn } from "../markdown/figures.ts";
import { readdress } from "../markdown/readdress.ts";
import type { Component } from "./migrate/index.ts";
/** 书级偏好（editor-state 里跟着书走、算正经改动的那几个键）；值 undefined = 删掉这个键（回到「跟默认走」）。 */
export type EditorPrefsPatch = Partial<Pick<EditorState, "lineWidth" | "exportLineWidth" | "exportFont" | "font" | "exportCovers" | "exportEmbedText" | "exportBodyHeadings" | "advLines" | "advBackdrop">>;
import { createNode, seedBook, setNodeText, link, unlink, setLinks, links as linksOf, renameNode, deleteNode, search, backlinks, resolveName, discard as discardNode, purge as purgeNode, createBytesNode, replaceNodeBytes, subtreeOrder, visibleOrder, visibleSubtreeOrder, isHidden as isHiddenNode, isHiddenInTree as isHiddenInTreeNode, hiddenAncestor as hiddenAncestorOf, setHidden as setHiddenNode,
  inTree, treeParent, treeSiblings, treeChildren, treePath, dfsOrder, moveUp, moveDown, reorderChildren, outdent, indent, detachSubtree, attachAfter, attachUnder, attachAtEnd, insertSibling, insertChild, exportSubtree, isDiscardedPath, type NowFn, type BytesPlace } from "./graph.ts";
import { pathDir, pathName, joinPath, pathKey, childDir } from "./page-path.ts";

/** 参考窗目录的进出口（ADR-0016）：session 对目录零知识——保存前向宿主要一份，读到的整份由 mode 交出去。 */
export interface ReferenceHooks {
  /** 保存前：交出参考目录（路径 → 字节，路径在 REFERENCES_DIR 下）。 */
  collect(): Promise<Map<string, Uint8Array>>;
}
export interface ProjectSessionDeps {
  /** 参考窗目录（ADR-0016）。不给 = 目录原样带着（读到什么写回什么）。 */
  references?: ReferenceHooks;
  read(name: string): Promise<Blob | null>;                                     // store file(name,{isZip:true}).open()
  write(name: string, blob: Blob, opts: { push: boolean }): Promise<{ pushed?: boolean; reason?: string; resolution?: "keepMine" | "takeCloud" }>;   // reason / resolution 原样透传（store SaveResult）：takeCloud = 本地 IDB 已换成云端版本，调用方必须整体重载
  now?: NowFn;
}
export type OpenResult = { kind: "ok"; warnings: string[]; /** minor 比本版新的子结构（宿主告诉用户一次；能开能存） */ newerThanApp: Component[] } | { kind: "unavailable" } | Exclude<UnpackResult, { kind: "ok" }>;

export function createProjectSession(d: ProjectSessionDeps) {
  const now: NowFn = d.now ?? (() => Date.now());
  let name: string | null = null;
  let project: Project = emptyProject();
  let dirty = false;
  let editEpoch = 0;             // 每次改动 +1：落盘期间又有改动 → 写完不许清 dirty（2026-09-29；以前 flush 写完无条件清，上传那一两秒里切页收进来的字就成了「没标脏的改动」，不再落盘）
  let readOnly = false;          // too-new 只读、禁覆盖（ADR-0009 §9）
  let gen = 0;

  const requireCurrent = (): string => { const c = project.editorState.last; if (!c) throw new Error("project session: no current page"); return c; };
  const touch = () => { dirty = true; editEpoch++; };
  /** 能不能改：太新（格式）或作品自己上了修改锁 → 一律不能。**所有**改动动词都经这一道；UI 只是读它画灰，不再各处自己判。无头 / 无地同一份 session，天然同守。 */
  const canMutate = (): boolean => !readOnly && !project.readOnly;
  const assertMutable = (): void => { if (readOnly) throw new Error("read-only project (format too new)"); if (project.readOnly) throw new LockedBookError(); };

  async function open(projectName: string): Promise<OpenResult> {
    const g = ++gen;
    const blob = await d.read(projectName);
    if (g !== gen) return { kind: "unavailable" };
    if (!blob) return { kind: "unavailable" };
    const r = await unpackProject(blob);
    if (g !== gen) return { kind: "unavailable" };
    if (r.kind !== "ok") {
      if (r.kind === "too-new") { name = projectName; project = emptyProject(); readOnly = true; dirty = false; }
      return r;
    }
    name = projectName; project = r.project; dirty = false; readOnly = false;
    if (!project.editorState.last) project.editorState.last = dfsOrder(project)[0] ?? [...project.contents.keys()].sort()[0] ?? null;   // 没记位置：树首；没树：名字序第一
    return { kind: "ok", warnings: r.warnings, newerThanApp: project.newerThanApp };
  }
  /** 新书：空图 + 一个空页（名字由调用方给）= 树的第一个节点。 */
  function create(projectName: string, firstNode: string): void {
    gen++;
    name = projectName; project = emptyProject(); readOnly = false;
    seedBook(project, firstNode, "", now);   // 第一页 = 树的第一个节点（与 app.ts 升 txt 成书同一处）
    dirty = true;
  }
  function close(): void { gen++; name = null; project = emptyProject(); dirty = false; readOnly = false; }

  // ── 当前页 ──
  const current = (): string | null => project.editorState.last;
  const currentText = (): string => { const c = current(); return c ? (readNodeText(project, c) ?? "") : ""; };
  function setCurrentText(text: string): boolean {
    if (!canMutate()) return false;
    const c = requireCurrent();
    const changed = setNodeText(project, c, text, now);
    if (changed) touch();
    return changed;
  }
  /** 跳转（不标脏，editor-state 随下次保存写）。目标没文件 → 抛（占位符已废）。返回落到的名字。 */
  function jump(target: string): string {
    const existing = resolveName(project, target);
    if (!existing) throw new Error(`no such page: ${target}`);
    project.editorState.last = existing;
    return existing;
  }
  /** spawn（分裂 / 拖进来的 txt）：新页带正文，成为当前页的孩子（末尾），光标跳过去。当前页下面已有这个名字 → 跳到已有的那一页（正文不覆盖）。2026-12-01 以前 = 根下的散页 + 当前页一条链接；链接界面下线后改成孩子。 */
  function spawn(newName: string, selectedText: string): string {
    assertMutable();
    const from = requireCurrent();
    const r = createNode(project, joinPath(childDir(from), pathName(newName)), selectedText, now);
    touch();
    project.editorState.last = r.name;
    return r.name;
  }
  /** 改身份（书文件在 store 里改了名）：只换 name，不动内存图、不标脏。 */
  function adoptName(newName: string): void { if (name) name = newName; }
  const guard = <A extends unknown[], R>(fn: (...a: A) => R) => (...a: A): R => { assertMutable(); const r = fn(...a); touch(); return r; };
  const addLink = guard((to: string, at: "top" | "bottom" = "bottom") => link(project, requireCurrent(), to, { at, now }));
  const removeLink = guard((to: string) => unlink(project, requireCurrent(), to, now));
  const setLinksOrder = guard((list: string[]) => setLinks(project, requireCurrent(), list, now));
  /** 改名：只换最后一段（to = 新的文件名），文件夹和子树里的路径跟着换。返回新路径。 */
  const rename = guard((from: string, to: string) => renameNode(project, from, to, now));
  const remove = guard((target: string) => deleteNode(project, target));
  /** 修改锁（跟着作品进 graph.json）：切换 = 正经改动（标脏；调用方随即落盘/推云）。唯一不受锁挡的改动（解锁本身）；格式太新仍不许。 */
  function setReadOnly(v: boolean): void { if (readOnly) throw new Error("read-only project (format too new)"); if (project.readOnly === v) return; project.readOnly = v; touch(); }
  /** 废弃（用户面 = 删除）：最上面那一页加前缀（按界面语言给）、连子树移出主干；里面的页名字不动；不删字节。 */
  const discard = guard((target: string, prefix: string, prefixes: readonly string[] = [prefix]) => discardNode(project, target, prefix, now, prefixes));
  /** 彻底删除：只对废弃的页；连它文件夹里的一起删。返回删掉的路径。 */
  const purge = guard((target: string, prefixes: readonly string[]) => purgeNode(project, target, prefixes));
  /** 断一条**入**边：from → 当前页（user 2026-09-10「显示入度的时候需要加一个删除入度边的功能」）。纯断边，不走「移出」的孤儿改名。 */
  const cutIncoming = guard((from: string) => { const src = resolveName(project, from); if (!src) return false; return unlink(project, src, requireCurrent(), now); });
  // ── 主干树（ADR-0014 §8：全部是对一个数组的编辑，links 不动）──
  const treeUp = guard((target: string) => moveUp(project, target));
  const treeDown = guard((target: string) => moveDown(project, target));
  const treeOutdent = guard((target: string) => outdent(project, target));
  const treeIndent = guard((target: string) => indent(project, target));
  /** 整层重排：parent 的孩子（null = 顶层）换成 order 的顺序（拖拽 / 按名字排，v3.1.0）。顺序没变 → false。 */
  const treeReorder = guard((parent: string | null, order: readonly string[]) => {
    const figures = figuresIn(project.contents), listed = new Set(order.map(pathKey));   // 侧栏不逐张列配图：没列到的配图照旧的先后排在最后
    return reorderChildren(project, parent, [...order, ...treeChildrenOf(parent).filter((n) => figures.has(n) && !listed.has(pathKey(n)))]);
  });
  /** 移出主干：x 连同子树原样变成根下的另一棵树（不拆、不改名）。返回跟着走的子页数；不在主干上 → null。 */
  const treeDetach = guard((target: string) => detachSubtree(project, target));
  /** 归档：散页（或树里别处的页，子树跟着走）放到 anchor 之后 / parent 之下 / 树末尾。 */
  const archiveAfter = guard((target: string, anchor: string) => attachAfter(project, target, anchor));
  const archiveUnder = guard((target: string, parent: string) => attachUnder(project, target, parent));
  const archiveAtEnd = guard((target: string) => attachAtEnd(project, target));
  /** 「+ 兄弟」/「+ 子节」（相对当前页；当前页必须在树里）：新名当场建空文件；已有散页 = 归档到这里；已在树里 = 不动位置。都跳过去。 */
  const newSibling = guard((newName: string) => { const r = insertSibling(project, requireCurrent(), newName, now); project.editorState.last = r.name; return r; });
  const newChild = guard((newName: string) => { const r = insertChild(project, requireCurrent(), newName, now); project.editorState.last = r.name; return r; });
  // ── 图片页（2.1，ADR-0012/0013）：字节页 + 封面 ──
  /** 图片进门：减肥后的字节 → 新页（撞名 hex4）+ 当前页末尾长一条边。只管建页 + 一条边；放进树（兄弟 / 子节）由 mode.addImagePages 在上层用 archiveAfter / archiveUnder 挂（user 2026-09-10「加图片没说清楚是兄弟还是孩子」）。不跳转（UI 自己 jump）。返回最终名。 */
  const addBytesPage = guard((pageName: string, bytes: Uint8Array, place?: BytesPlace) => { const from = requireCurrent(); const n = createBytesNode(project, pageName, bytes, now, place); if (!place) link(project, from, n, { at: "bottom", now }); return n; });
  /** 替换图片：保名保边只换字节。 */
  const replaceBytes = guard((target: string, bytes: Uint8Array) => replaceNodeBytes(project, target, bytes, now));
  const currentBytes = (): Uint8Array | null => { const c = current(); return c ? (project.contents.get(c) ?? null) : null; };
  const bytesOf = (target: string): Uint8Array | null => { const n = resolveName(project, target); return n ? (project.contents.get(n) ?? null) : null; };
  /** 封面 = Thumbnails/thumbnail.png 本身（ADR-0012）+ 来源页 graph.json `cover`（2026-09-30 修订，user「加 cover 字段」）：设 / 清都是正经改动。
   *  source = 这张封面从哪一页生成的（图片页名）；不给 / 解析不到 = 无出处；png 为 null（清封面）时出处一并清。 */
  const setThumbnail = guard((png: Uint8Array | null, source?: string | null) => {
    project.thumbnail = png && png.length ? png : null;
    project.cover = project.thumbnail && source ? resolveName(project, source) : null;
  });
  const thumbnail = (): Uint8Array | null => project.thumbnail;
  /** 封面来源页（graph.json cover；没有 = null）。 */
  const coverPage = (): string | null => project.cover;

  // ── 查询（零态度：无全图、无计数）──
  /** 当前页的邻域（侧栏数据；ADR-0014 §7）：树里 = 父 / 兄弟 / 孩子；links = 出边；incoming = 谁指向这里。 */
  const neighborhood = () => {
    const c = current();
    if (!c) return { current: null, inTree: false, parent: null, siblings: [] as string[], children: [] as string[], figures: [] as string[], links: [] as string[], incoming: [] as string[], prev: null, next: null };
    const tin = inTree(project, c), used = figuresIn(project.contents), kids = treeChildren(project, c), order = tin ? dfsOrder(project) : [], here = order.findIndex((n) => pathKey(n) === pathKey(c));
    const own = (n: string): boolean => !used.has(n) || pathKey(n) === pathKey(c);   // 配图跟着正文走：不当单独的一页列，前后翻页也跳过
    return { current: c, inTree: tin, parent: treeParent(project, c), siblings: treeSiblings(project, c).filter(own), children: kids.filter((n) => !used.has(n)), figures: kids.filter((n) => used.has(n)),   // 不在主干上的树（移出主干 / 废弃的那一支）里照样有父亲、兄弟、孩子：侧栏能走进去
       links: linksOf(project, c), incoming: backlinks(project, c), prev: order.slice(0, Math.max(0, here)).filter(own).at(-1) ?? null, next: here < 0 ? null : order.slice(here + 1).find(own) ?? null };
  };
  /** 配图：在 Markdown 页的文件夹里、正文用着的图片页（现算的）。 */
  const figures = (): Set<string> => figuresIn(project.contents);
  const sidebar = (): string[] => { const c = current(); return c ? linksOf(project, c) : []; };
  const backlinksOf = (target: string) => backlinks(project, target);
  const find = (q: string, limit = 50) => search(project, q, { limit, minChars: 1 });
  const exists = (target: string) => resolveName(project, target) != null;
  /** target 所在的那一层里，newName 这个名字是不是被别的页占着（不带扩展名比；target 自己不算）。改名前问。 */
  const siblingTaken = (target: string, newName: string): boolean => { const hit = resolveName(project, joinPath(pathDir(target), pathName(newName))); return hit != null && pathKey(hit) !== pathKey(target); };
  /** parent 下面有没有叫 newName 的孩子（不带扩展名比）。 */
  const childTaken = (parent: string, newName: string): boolean => resolveName(project, joinPath(childDir(parent), pathName(newName))) != null;
  /** 路径里任一段带废弃前缀 = 废弃的。 */
  const isDiscarded = (target: string, prefixes: readonly string[]) => isDiscardedPath(target, prefixes);
  /** 树操作记下的「谁的路径变了」：取走并清空（宿主的回退栈 / 参考窗跟着改）。 */
  const drainMoved = (): { from: string; to: string }[] => project.moved.splice(0);
  /** 页改了路径之后，各 Markdown 页正文里指着书内的地址跟着改。moves = drainMoved 拿到的，按先后。返回改了哪几页（每页附一个「原来的位置现在在哪」）、一共几处。 */
  function followMoves(moves: readonly { from: string; to: string }[]): { pages: Map<string, (offset: number) => number>; count: number } {
    assertMutable();
    const moved = new Map<string, string>(), back = new Map<string, string>(), pages = new Map<string, (offset: number) => number>();
    for (const { from, to } of moves) { const first = back.get(from) ?? from; back.delete(from); back.set(to, first); moved.set(first, to); }
    const after = [...project.contents.keys()], before = after.map((p) => back.get(p) ?? p);
    let count = 0;
    for (const page of after) {
      if (nodeKind(page) !== "md") continue;
      const r = readdress(readNodeText(project, page) ?? "", { was: back.get(page) ?? page, now: page, moved, before, after });
      if (r.count && setNodeText(project, page, r.text, now)) { pages.set(page, r.at); count += r.count; }
    }
    if (count) touch();
    return { pages, count };
  }
  /** 这本书是从旧的平铺格式读进来的（null = 不是）；renamed 非空 = 有页在读进来时改了名，要问人。 */
  const upgrade = () => project.upgrade;
  /** 人没同意旧书升级时的改名 → 这一次只读打开、不写回。 */
  function refuseUpgrade(): void { readOnly = true; dirty = false; }
  /** 人同意了：升级后的样子算正经改动（下次落盘按新格式写）。 */
  function acceptUpgrade(): void { if (project.upgrade) { project.upgrade = { ...project.upgrade, renamed: [] }; touch(); } }
  const pathOf = (target: string) => treePath(project, target);
  const isInTree = (target: string) => inTree(project, target);
  /** 一层的孩子（null = 顶层；不在树里 = []）。整层重排 / 按名字排取当前顺序用。 */
  const treeChildrenOf = (parent: string | null): string[] => (parent == null ? project.tree.map(treeNodeName) : treeChildren(project, parent));
  const order = () => dfsOrder(project);
  /** 导出这一支：target 子树 DFS 拼接的正文（ADR-0014 §6）。 */
  const exportBranch = (target: string) => exportSubtree(project, target);
  /** 这一支的页序（子树前序 DFS；散页 = 只有自己）。导航 / 计数用。 */
  const branchOrder = (target: string) => subtreeOrder(project, target);
  /** 出门的页序（hidden 的支砍掉；2026-09-30）：target 给 = 这一支，不给 = 整本。长图 / PDF / txt 导出取序用。 */
  const exportOrder = (target: string | null) => (target == null ? visibleOrder(project) : visibleSubtreeOrder(project, target));
  // ── hidden（每页自己的旗子；有效值看祖先）──
  const setHidden = guard((target: string, v: boolean) => setHiddenNode(project, target, v));
  const isHidden = (target: string) => isHiddenNode(project, target);
  const isHiddenInTree = (target: string) => isHiddenInTreeNode(project, target);
  const hiddenAncestor = (target: string) => hiddenAncestorOf(project, target);

  // ── 落盘 ──
  /** opts.force：不脏也写（推云节律用——本地 200ms 落盘已清 dirty，15s 后推云还得把同一份字节以 tryPush 再交给库，否则永远推不出去）。 */
  async function flush(push: boolean, opts: { force?: boolean } = {}): Promise<{ wrote: boolean; pushed?: boolean; reason?: string; resolution?: "keepMine" | "takeCloud" }> {
    if (!name || readOnly || (!dirty && !opts.force)) return { wrote: false };
    const g = gen, n = name, e = editEpoch;
    if (d.references) project.references = await d.references.collect();   // 参考目录随保存捞（ADR-0016；翻页 / 滚动不标脏，这里顺手带走）
    const blob = await packProject(project);
    if (g !== gen) return { wrote: false };
    const r = await d.write(n, blob, { push });
    if (g === gen && e === editEpoch) dirty = false;   // 打包 / 写盘 / 上传期间又改过 → 这一版里没有那些改动，dirty 留着
    return { wrote: true, pushed: r.pushed, reason: r.reason, resolution: r.resolution };
  }
  /** 回退栈（UI 的内存态镜像进 editor-state；不标脏，随下次保存写——ADR-0010 口径）。 */
  function setBack(list: readonly string[]): void { project.editorState.back = list.slice(-50); }
  /** 只写 editor-state 变化（跳转后想记住位置但没改正文）：不算脏、由调用方在「本来就要保存」时顺带。 */
  const toBlob = async () => { if (d.references) project.references = await d.references.collect(); return packProject(project); };
  /** 参考目录的内容变了（加 / 删 / 挪卡）= 正经改动，标脏（ADR-0016；只翻页 / 滚动 / 改字号不走这里）。 */
  function touchReferences(): void { if (!canMutate()) return; touch(); }
  /** 书级偏好（行宽 / 导出行宽 / 字体 / 导出字体 / 分支封面 / 嵌字）：写进 editor-state 并**算正经改动**（2026-10-06 审计：app 直写不标脏 →
   *  关书前没打字就丢；周账 F-23，2026-10-21）。锁着的书 / 格式太新：只改内存、不标脏、不落盘（锁的语义：成品不被改写）。 */
  function setEditorPrefs(patch: EditorPrefsPatch): void {
    const es = project.editorState as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(patch)) { if (v === undefined) delete es[k]; else es[k] = v; }
    if (canMutate()) touch();
  }

  return {
    open, create, close, flush, toBlob, adoptName, setBack, touchReferences, setEditorPrefs,
    get name() { return name; }, get dirty() { return dirty; }, get readOnly() { return readOnly; }, get project() { return project; },
    current, currentText, setCurrentText, jump, spawn, addLink, removeLink, setLinksOrder, rename, remove, discard, purge, setReadOnly,
    cutIncoming, addBytesPage, replaceBytes, currentBytes, bytesOf, setThumbnail, thumbnail, coverPage,
    treeUp, treeDown, treeReorder, treeOutdent, treeIndent, treeDetach, archiveAfter, archiveUnder, archiveAtEnd, newSibling, newChild,
    neighborhood, figures, sidebar, backlinksOf, find, exists, siblingTaken, childTaken, isDiscarded, drainMoved, followMoves, upgrade, refuseUpgrade, acceptUpgrade, pathOf, isInTree, treeChildrenOf, order, branchOrder, exportOrder, exportBranch, canMutate, setHidden, isHidden, isHiddenInTree, hiddenAncestor,
  };
}
export type ProjectSession = ReturnType<typeof createProjectSession>;
/** 作品上了修改锁（graph.json readOnly）。UI 捕获后提示「先解除只读」。 */
export class LockedBookError extends Error { override name = "LockedBookError"; constructor() { super("book is read-only (edit lock)"); } }
