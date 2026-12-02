import { type Project, type NodeMeta, type TreeNode } from "./format.ts";
export type NowFn = () => number;
/** 那个位置已经有一页了（同一个文件夹下、不带扩展名同名）。宿主翻成人话。 */
export declare class NameTakenError extends Error {
    name: string;
    readonly taken: string;
    constructor(taken: string);
}
/** 按撞名口径找已存在的页（同一个文件夹下、不带扩展名、大小写/NFC 不敏感）；没有 → null。 */
export declare function resolveName(p: Project, path: string): string | null;
export declare function meta(p: Project, name: string): NodeMeta;
/** 新建页（path = 文件夹 + 文件名；根下 = 只有文件名）：那个位置已有同名的 = 不新建、返回已有的（契约 §1 第 4 条；正文不覆盖）。
 *  根下的新页 = 散页（进主干走 insertSibling / attach*）；文件夹里的新页 = 父页的孩子末尾。返回最终路径。 */
export declare function createNode(p: Project, path: string, text?: string, now?: NowFn): {
    name: string;
    created: boolean;
};
/** 新书的第一页 = 主干的第一个根（唯一的默认页）。新建书 / 升 txt 成书共用这一处——别再各自 emptyProject + createNode（2026-09-10 深夜 user 真机「加兄弟怎么没了」：升上来的书第一页是散页）。返回最终路径。 */
export declare function seedBook(p: Project, firstPage: string, text?: string, now?: NowFn): string;
/** 写正文（内容变了才 touch modified）。 */
export declare function setNodeText(p: Project, name: string, text: string, now?: NowFn): boolean;
/** 重排出边（只准重排：目标必须都是已有文件的页，悬空一律丢）。 */
export declare function setLinks(p: Project, name: string, links: string[], now?: NowFn): void;
/** 加一条出边（默认末尾）；目标必须有文件 → 没有则抛；已有则不重复。 */
export declare function link(p: Project, from: string, to: string, opts?: {
    at?: "top" | "bottom";
    now?: NowFn;
}): boolean;
export declare function unlink(p: Project, from: string, to: string, now?: NowFn): boolean;
/** 一页的出边（数组顺序 = 用户手排）。 */
export declare const links: (p: Project, name: string) => string[];
/** 唯一化（在 path 的那个文件夹里）：撞名 → `stem-hex4.ext`（user 2026-09-10「撞名加 hash，我最讨厌 123 这种的序号焦虑」）。不撞 → 原样（NFC）。 */
export declare function uniqueNodeName(p: Project, path: string): string;
/** 图片进门落在哪：某一页之后（同一层）/ 某一页之下（孩子末尾）；不给 = 根下的散页。 */
export type BytesPlace = {
    after: string;
} | {
    under: string;
};
/** 新建字节页（图片进门）：撞名不跳、加 hex4（新字节不是同一页）。name = 文件名；落点由 place 定。返回最终路径。 */
export declare function createBytesNode(p: Project, name: string, bytes: Uint8Array, now?: NowFn, place?: BytesPlace): string;
/** 替换字节（「替换图片」：保名只换内容）。 */
export declare function replaceNodeBytes(p: Project, name: string, bytes: Uint8Array, now?: NowFn): void;
/** 反链 = 查询（不存）：谁的 links 里有这一页。 */
export declare function backlinks(p: Project, name: string): string[];
/** 改名：只换最后一段（to 给文件名或整条路径都行，只看它的最后一段），文件夹跟着改、子树里的路径跟着换。同一个文件夹下已有同名的 → 抛 NameTakenError。返回新路径。 */
export declare function renameNode(p: Project, from: string, to: string, now?: NowFn): string;
/** 路径里任一段带废弃前缀 = 废弃的（自己，或者住在废弃页的文件夹里）。 */
export declare const isDiscardedPath: (path: string, prefixes: readonly string[]) => boolean;
/** 废弃（用户面 = 删除）：最上面那一页改名 `<prefix>x`（根下撞名 → hex4），连子树移出主干、成为根下的另一棵树；里面的页名字不动（路径跟着换开头）。不删字节。
 *  已经废弃的（自己带前缀 / 住在废弃页里）不再套第二层。返回 { renamed: 路径变了的页（x 在首）, detached: 跟着走的子页数 }。 */
export declare function discard(p: Project, name: string, prefix: string, now?: NowFn, prefixes?: readonly string[]): {
    renamed: {
        from: string;
        to: string;
    }[];
    detached: number;
};
/** 彻底删除：只对废弃的页（别的 → 抛；UI 先弹 sheet 写明连带几页）。连它文件夹里的一起删。返回删掉的路径（x 在首）。 */
export declare function purge(p: Project, name: string, prefixes: readonly string[]): string[];
/** 删除页，连它文件夹里的一起（文件夹结构 = 树结构：父页没了，子页没有地方住）。指向它们的边、cover、editor-state 里的引用一并清掉。UI 只经 purge 用它。 */
export declare function deleteNode(p: Project, name: string): boolean;
/** 检索（结果临时）：页名（最后一段）或正文包含 q（大小写不敏感）。返回路径，按 modified 降序。最少字数默认 1。 */
export declare function search(p: Project, q: string, opts?: {
    minChars?: number;
    limit?: number;
}): string[];
/** 在主干上（主干上的根，或者它们子树里的页）。 */
export declare const inTree: (p: Project, name: string) => boolean;
/** 父页；根（主干上的或别的）/ 找不到 → null。 */
export declare function treeParent(p: Project, name: string): string | null;
/** 同一层的兄弟（含自己，数组顺序）。主干上的页、别的树里有父亲的页都有；不在主干上的根（散页 / 别的树的根）→ []。 */
export declare function treeSiblings(p: Project, name: string): string[];
/** 孩子（数组顺序）；没孩子 → []。 */
export declare function treeChildren(p: Project, name: string): string[];
/** 祖先链：根 → … → 自己；不在主干上 → []。 */
export declare function treePath(p: Project, name: string): string[];
/** 前序 DFS：自己 → 孩子 → 下一个兄弟 → 回溯（ADR-0014 §6；上一页/下一页与导出的顺序）。不给 root = 主干。 */
export declare function dfsOrder(p: Project, root?: TreeNode[]): string[];
/** 上一页 / 下一页（首尾不绕回：树首 prev = null、树尾 next = null；不在主干上 = null）。 */
export declare function dfsPrev(p: Project, name: string): string | null;
export declare function dfsNext(p: Project, name: string): string | null;
/** 上移 / 下移：只在同一层里交换；到头 / 不在主干上 → false。 */
export declare function moveUp(p: Project, name: string): boolean;
export declare function moveDown(p: Project, name: string): boolean;
/** 整层重排（拖拽 / 按日期排，v3.1.0）：parent 的孩子（null = 主干的顶层）换成 order 的顺序。
 *  order 必须正好是这一层现有的页换个次序，否则抛——UI 拿的列表过期了不许半排。顺序没变 → false。子树跟着各自的节点走。 */
export declare function reorderChildren(p: Project, parent: string | null, order: readonly string[]): boolean;
/** 升级：x 出到父亲那一层，排在父亲之后（文件夹跟着搬）；已是根 → false。那一层已有同名的 → 抛 NameTakenError。 */
export declare function outdent(p: Project, name: string): boolean;
/** 降级：x 进到上一个兄弟 S 的孩子末尾（文件夹跟着搬）；没有上一个兄弟 → false。S 下面已有同名的 → 抛 NameTakenError。 */
export declare function indent(p: Project, name: string): boolean;
/** 移出主干（用户面动作；契约 §1 第 6 条）：x 连同子树原样变成根下的另一棵树，不拆、不改名（文件夹搬到根下）。返回跟着走的子页数；不在主干上 → null。根下已有同名的 → 抛 NameTakenError。 */
export declare function detachSubtree(p: Project, name: string): number | null;
/** 搬家：x 放到 anchor 之后（同一层），子树跟着走。anchor 在 x 的子树里 → 抛（不能把自己放进自己）；anchor 不在主干上 → 抛；那一层已有同名的 → 抛 NameTakenError。 */
export declare function attachAfter(p: Project, name: string, anchor: string): void;
/** 搬家：x 放到 parent 之下（孩子末尾）。规则同 attachAfter。 */
export declare function attachUnder(p: Project, name: string, parent: string): void;
/** 放到主干的最末尾（成为主干上的一个根）。 */
export declare function attachAtEnd(p: Project, name: string): void;
export type InsertResult = {
    name: string;
    created: boolean;
    placed: boolean;
};
/** 「+ 兄弟」：在 after 那一层打一个名字。新名 = 当场建空文件并排在 after 之后；这一层已有这个名字 = 不新建：它是根下的散页 / 别的树 → 收进主干、排到这里；已在主干上 → 位置不动（placed:false，调用方跳过去即可）。 */
export declare function insertSibling(p: Project, after: string, newName: string, now?: NowFn): InsertResult;
/** 「+ 子节」（parent 在不在主干上都行：根下每一页都是一棵树的根）：在 parent 下面打一个名字。新名 = 建空文件、排在孩子末尾；已有这个名字的孩子 = 不新建、位置不动。 */
export declare function insertChild(p: Project, parent: string, newName: string, now?: NowFn): InsertResult;
/** 这页自己的旗子。 */
export declare const isHidden: (p: Project, name: string) => boolean;
export declare function setHidden(p: Project, name: string, v: boolean): void;
/** 最近一个自己标了 hidden 的祖先（不含自己）；没有 → null。散页 → null。 */
export declare function hiddenAncestor(p: Project, name: string): string | null;
/** 有效值（Unity activeInHierarchy）：自己 ∨ 任一祖先。 */
export declare const isHiddenInTree: (p: Project, name: string) => boolean;
/** 出门的页序：前序 DFS，自己标了 hidden 的节点连同整支跳过。root 不给 = 整棵树。 */
export declare function visibleOrder(p: Project, root?: TreeNode[]): string[];
/** 这一支出门的页序：**点名的那一页（root）一定在**——它自己藏没藏、被哪个祖先藏着都不看；它下面的页照旧，自己标了 hidden 的连同整支剪掉。散页 = 只有自己。
 *  user 2026-10-01「导出当前支和本页的时候忽视本页的visibility，只看子叶的」：hidden 管的是「跟着整本 / 跟着上级出门时带不带它」，人点名要导出这一页就是要它。
 *  （2026-09-30 的首版是 root 被藏 → 空。） */
export declare function visibleSubtreeOrder(p: Project, name: string): string[];
/** 这一支的页序：选中页的子树前序 DFS；不在树里 → 只有它自己。导航用；导出走 visibleSubtreeOrder（hidden 的支不出门）。 */
export declare function subtreeOrder(p: Project, name: string): string[];
export declare function exportSubtree(p: Project, name: string): string;
