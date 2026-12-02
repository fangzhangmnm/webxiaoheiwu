// 书的容器格式 v2（ADR-0008 / ADR-0009 / ADR-0010 / ADR-0014）：`<名字>.webxiaoheiwu.zip` = graph.json + pages/ + .webxiaoheiwu/editor-state.json (+ Thumbnails/thumbnail.png)。
// created 2026-09-10 by Claude Fable 5.1；v2（主干树 + links）同日由树 session 落地。硬规则：zip 内 entry 增删改名必须给 user 完整目录清单（ADR-0008 §3 是 as-of 清单）。
//   作品.webxiaoheiwu.zip
//   ├─ graph.json                 清单：format / version=2 / wroteWith / readOnly?（修改锁跟着作品）/ cover?（封面来源页的完整文件名，2026-09-30 user「加 cover 字段」；ADR-0012 修订）/ tree[]（主干树）/ pages{ <完整文件名>: { links[], created, modified, hidden? } }
//   │                             · hidden（2026-09-30 user「和 unity 一样，parent hidden -> all child hidden」「不帮 user 发明语义，只用最 generic 机械的，所以就 hidden」）= 这页自己的旗子（Unity activeSelf）；
//   │                               「出不出门」看有效值 = 自己 ∨ 树上任一祖先（activeInHierarchy）：导出 / 长图 / 字数统计跳过整支；导航 / 侧栏 / 检索照走（workbench 什么都看得见，只画灰）。只写 true。
//   │                             · tree = 整理：嵌套数组，节点 = 名字字符串 或 { name, children }；一页至多一个父亲、兄弟有序、成员资格可选（散页合法）。
//   │                               没有 folder 类型、没有节点类型、没有 compile 标记：组 = 有孩子的页（ADR-0014 §2）。
//   │                             · links = 指向：多对多，房间的边 / wiki 关系。一句话：兄弟 = 顺序，孩子 = 归属，link = 指向。
//   │                             · 不变量（§3）：一个名字在 tree 中至多一次（重复 → corrupt）；tree / links / cover 里的每个名字必有 pages/ 文件（读到悬空 → 丢 + warning；写出绝不产生）。
//   │                             · cover = 「设为封面」时的来源图片页（Thumbnails/thumbnail.png 仍是快照本体；这个字段只记出处，给导出取高清图）。改名跟着改、彻底删除即清；没有 = 封面无出处（老书 / 来源页已删）。
//   │                             · version !== 2 一律拒开：>2 = too-new（只读不覆盖）、<2 = not-project。legacy 零分支（user 2026-09-10「legacy 不用分支代码」）。
//   ├─ pages/                     abandonware 时唯一的东西。扁平，不许子目录（user 2026-09-10「zip/pages，是吃这个书」）
//   │   ├─ *.txt                  正文页
//   │   └─ *.jpg|png|webp|gif      图片页（2.1，ADR-0013）：同一张 pages 表，STORE；别的扩展名合法但不打开
//   ├─ .webxiaoheiwu/
//   │   ├─ editor-state.json      { last, back }：上次所在页 + 回退栈（≤50，旧在前）。随保存写，导航不标脏（ADR-0010）
//   │   └─ references/            参考窗（2026-09-29，ADR-0016；契约归 @internal/reference-window，本模块零知识：整个目录原样进出）
//   │       ├─ manifest.json       清单（库的目录制契约；卡可以 target: "page:<页名>" 指向书里的页 = 立绘只存一次）
//   │       └─ r<i>.<ext>          有字节的卡（外来的图 / 文字）；链接卡零字节
//   └─ Thumbnails/thumbnail.png   封面（2.1，ADR-0012；ORA 同款路径）：**永远最后一个 entry**、STORE、≤256²、≤70 KB，可带 iTXt Description = 腰封。
import { zipPack, zipUnpackRaw, zipReadRaw, levelForPath, type RawEntry, type ZipEntryIn } from "../zip.ts";
import { encodeText, decodeTextBytes } from "../doc-model.ts";
import { APP_VERSION } from "../version.ts";
import { nameKey, isValidNodeName, nodeExt, pathName, pathDir, joinPath, childDir, pageStem, siblingKey, dirKey, pathKey, isValidPagePath } from "./page-path.ts";
import { naturalCompare } from "./naming.ts";
import { upgradeGraph2 } from "./migrate/graph-2-to-3.ts";
import { FORMAT, migrate, readStamp, stampFields, FormatTooNewError, FormatTooOldError, MIN_MAJOR, type BookComponent, type Component, type Stamp } from "./migrate/index.ts";

// ── 格式版本纪律（2026-10-21，周账 F-23 / F-69，家族规矩 = 家族根 ai-docs/20261021-format-version-discipline.md，user「三级语义 同意」）──
//   · 拍子（major.minor.patch）、升级代码、too-new / too-old 判定全住 `./migrate/`（SSoT = FORMAT 表）；本文件只负责字段的解析与直通。
//   · major 只在**老读者会读错**时才 +1（改含义 / 改形状 / 删字段 / 重大安全）；+1 后老版本拒开（too-new → 整本只读、禁覆盖）。
//   · **加字段 = minor +1，不动 major**：新字段必须是「缺省 = 老行为」的可选字段。老读者读不懂就忽略，但要**原样带回**——三张 JSON（graph.json 顶层 /
//     pages[名] / editor-state.json 顶层）里本版不认识的键，解包时装进 extra 袋、打包时原样写回（CatsUp 立宪同款）。所以 ≥ v2.3.46 的任何客户端
//     都不会把更新客户端写的字段静默截掉。诚实账：v2.3.45 及以前（含今天的 prod）没有这条，它们保存一次就截掉自己不认识的字段——治法只有推 prod。
//   · 已知字段登记在下面 KNOWN_*_FIELDS 三张表（test/project-format.test.mjs 钉死）：加字段 = 改表 + 改这段 + CLAUDE.md 记一笔；漏了测试红。
//   · 嵌套在已知对象里的未知键（如 lineWidth.futureProp）不直通——已知对象按类型重建；要加子字段就改父字段的解析。
export const PROJECT_FORMAT = "webxiaoheiwu";
export const PROJECT_FORMAT_VERSION = FORMAT.graph.major;   // = 清单的 major；拍子 SSoT 在 ./migrate/index.ts
const MIN_GRAPH_MAJOR = MIN_MAJOR.graph;
export const GRAPH_ENTRY = "graph.json";
export const CONTENTS_DIR = "pages/";   // 目录名 pages/（2026-09-10 吃书）；内存里的 Map 仍叫 contents/nodes（代码标识符不动）
export const EDITOR_STATE_ENTRY = ".webxiaoheiwu/editor-state.json";
/** 参考窗目录（ADR-0016）：本模块只搬字节不解释，路径必须以此开头。 */
export const REFERENCES_DIR = ".webxiaoheiwu/references/";
/** 封面缩略图（ORA 同款路径；ADR-0012）。写时永远最后一个 entry（store getPeek 一次尾读命中）。 */
export const THUMBNAIL_ENTRY = "Thumbnails/thumbnail.png";
/** 图片页扩展名（2.1）：认这些就当图片页打开；GIF 动图原字节直通。 */
export const IMAGE_EXTS: readonly string[] = ["jpg", "jpeg", "png", "webp", "gif"];
export type NodeKind = "txt" | "image" | "other";
/** entry 时间戳钉死 → 同内容同字节（ADR-0008 §4/§6）。 */
export const PINNED_MTIME = new Date(Date.UTC(1980, 0, 1));
/** 三张 JSON 的已知键（格式版本纪律，见上）：不在表里的键 = 未知，原样直通。改表前读上面那段。 */
export const KNOWN_GRAPH_FIELDS: readonly string[] = ["format", "version", "minor", "patch", "wroteWith", "readOnly", "cover", "trunk", "order", "pages"];
export const KNOWN_PAGE_FIELDS: readonly string[] = ["links", "created", "modified", "hidden"];
export const KNOWN_EDITOR_STATE_FIELDS: readonly string[] = ["version", "minor", "patch", "last", "back", "refPanel", "lineWidth", "exportLineWidth", "exportFont", "font", "exportCovers", "exportEmbedText", "exportBodyHeadings", "advLines", "advBackdrop"];
/** o 里不在 known 表上的键（非对象 / 数组 / 空 → {}）。 */
function extraOf(o: unknown, known: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (o && typeof o === "object" && !Array.isArray(o)) for (const [k, v] of Object.entries(o as Record<string, unknown>)) if (!known.includes(k)) out[k] = v;
  return out;
}

export interface NodeMeta { links: string[]; created: number; modified: number; /** 这页自己的「不出门」旗子（Unity activeSelf；有效值看树上祖先，graph.ts isHiddenInTree）。缺 = 出门。 */ hidden?: boolean; /** 本版不认识的键，原样带回（格式版本纪律）。 */ extra?: Record<string, unknown> }
/** 主干树节点：名字字符串（叶）或 { name, children }（组 = 有孩子的页）。`{ name, children: [] }` 与字符串同义，写出时折成字符串。 */
export type TreeNode = string | { name: string; children: TreeNode[] };
export interface ProjectGraphJson { format: typeof PROJECT_FORMAT; version: number; minor?: number; patch?: number; wroteWith: string; readOnly?: boolean; cover?: string; /** 主干上的根，按顺序（值 = pages/ 根下的文件名）。 */ trunk: string[]; /** 每个文件夹里的手排顺序：键 = 文件夹路径，值 = 那一层的文件名。 */ order: Record<string, string[]>; pages: Record<string, NodeMeta> }
/** 参考窗的窗口状态（ADR-0016）：开没开、在哪、多大。随 editor-state 走，不标脏（同 last / back）。 */
export interface RefPanelState { open: boolean; left: number; top: number; width: number; height: number }
/** 这本书的行宽（每行几个字；2026-09-30 user「editor state 里面的行宽是跟着书走的吧。这个语义上确实是书的属性」）。编辑器和导出都读它；没有 = 用账号默认。随 editor-state 走、不标脏（同 refPanel；手动保存顺手捞）。 */
export interface LineWidthState { charsPerLine: number }
/** `exportLineWidth`（2026-10-01）= 这本书导出（长图 / PDF）用的行宽；没有 = 跟 `lineWidth` 走。user「所以轻小说我写的时候用14来逼对话和节奏，20导出？」「好，同意。加」。同样随保存写、不标脏。 */
export interface EditorState { last: string | null; back: string[]; refPanel?: RefPanelState; lineWidth?: LineWidthState; exportLineWidth?: LineWidthState; /** 这本书导出（长图 / PDF）用的字体；没有 = 黑体。目前只认 "pinyin"（萌神拼音，2026-10-01）。 */ exportFont?: string; /** 这本书在编辑器里用的字体（2026-10-01 user「编辑器换字体 做，书的属性，导出默认跟随」）："sans" / "pinyin"；没有 = 账号默认。导出没另选（exportFont）时跟它走。 */ font?: string; /** 「这一页 / 这一支」导出时用的封面：起点页名 → 图片页名（2026-10-01 user「导出非整本的时候可以指定封面图片（某一页），然后长图也有效」）。整本的封面是 graph.json 的 cover，不在这里。 */ exportCovers?: Record<string, string>; /** 长图里要不要附上文字（藏在图片文件的元数据里）。缺省附；只有关掉才写 false（2026-10-01 user「也可以选择不嵌入」）。 */ exportEmbedText?: false; /** TXT（markdown 树）导出时正文里自己写的 # 标题怎么办：缺省 = 加级（挪到页名底下）；"escape" = 转义成 \#；"raw" = 原样（2026-10-23 user「加一行段选」；editor-state 1.1.0）。 */ exportBodyHeadings?: "escape" | "raw"; /** 对话框模式的框几行高（2026-10-25 user「行数可以配置。和宽度一样」；editor-state 1.2.0）；没有 = 账号默认。 */ advLines?: number; /** 对话框模式的背景：书里一张图片页的名字，只当提示（2026-10-25 user「背景可以配置一张图片页引用」「做成视图层全书配置，只是用来cue」；1.2.0）。页改名跟着改、页没了跟着没。 */ advBackdrop?: string }
export const BACK_STACK_MAX = 50;
export interface Project {
  nodes: Map<string, NodeMeta>;               // key = 路径（从 pages/ 起；契约 ai-docs/20261201-path-identity-contract.md）
  contents: Map<string, Uint8Array>;          // key 同上；值 = 原始字节（txt 就是 UTF-8）
  /** 主干（ADR-0014）：主干上的根连同它们的子树，节点名 = 路径。只经 graph.ts 的树操作改。不变量：孩子的路径 = childDir(父亲的路径) + "/" + 自己的文件名。 */
  tree: TreeNode[];
  /** 不在主干上、但有孩子的根（森林里别的树；契约 §1 第 5 / 6 条）。没孩子的散页不列在这里（有文件、在根下、不在 tree 里 = 散页）。 */
  loose: TreeNode[];
  /** 这一次是从旧的平铺书（graph 2.x）读进来的：paths = 旧页名 → 现在的路径；renamed = 同一层不带扩展名同名、读进来时改了名的页（宿主要问人，没同意 = 只读）。不是旧书 = null。 */
  upgrade: { paths: Map<string, string>; renamed: { from: string; to: string }[] } | null;
  /** 树操作记下的「谁的路径变了」（改名 / 搬家 / 废弃，子树里每页一条）。宿主取走（回退栈、参考窗跟着改）后清空；不进文件。 */
  moved: { from: string; to: string }[];
  editorState: EditorState;
  /** 格式版本纪律：graph.json 顶层 / editor-state.json 顶层里本版不认识的键，原样带回（写时先铺它们、再铺已知键，已知键永远赢）。 */
  graphExtra: Record<string, unknown>;
  editorStateExtra: Record<string, unknown>;
  /** 读到的各子结构的拍子（./migrate/ 判过：老的已升到本版 major；minor / patch 可能比本版新）。 */
  readStamps: Record<BookComponent, Stamp>;
  /** minor 比本版新的子结构（能开能存、未知键带回；宿主告诉用户一次）。patch 比本版新不列（静默）。 */
  newerThanApp: Component[];
  /** 修改锁（user 2026-09-10「zip 锁跟着作品」）：成品不想被误改。切换 = 正经改动（标脏、推云）。 */
  readOnly: boolean;
  /** 封面 PNG 字节（Thumbnails/thumbnail.png）；null = 没有封面（书库显示 book 图标）。 */
  thumbnail: Uint8Array | null;
  /** 封面来源页（graph.json `cover`；2026-09-30 user「加 cover 字段」「契约级别的东西越早改越好」）：「设为封面」时抄下来的图片页名。thumbnail 仍是快照本体，这里只记出处（导出长图 / PDF 取高清图）。null = 无出处。 */
  cover: string | null;
  /** 参考窗目录（ADR-0016）：路径（含 REFERENCES_DIR 前缀）→ 字节。本模块零知识，原样进出；内容由 @internal/reference-window 编解码。 */
  references: Map<string, Uint8Array>;
  /** 增量重打（ADR-0015）：字节对象 → 它上次进 zip 时的已压缩 entry。键是**对象身份**：页一改（writeNodeText 换新 Uint8Array）自然失效，改名 / 搬树不换对象照样命中；不用记脏页集合。 */
  rawCache: WeakMap<Uint8Array, RawEntry>;
}
/** packProject 的统计（测试 / 诊断）：passThrough = 原样塞回的 entry 数；encoded = 这次真 deflate / store 的 entry 数。 */
export interface PackStats { passThrough: number; encoded: number }
export type UnpackResult =
  | { kind: "ok"; project: Project; warnings: string[] }
  | { kind: "not-project"; reason: string }          // 不是本版的书：没 graph.json 也没 pages/，或 graph.json version < 2（v1 链表格式，零 legacy 分支）
  | { kind: "too-new"; version: number; component: Component; stamp: Stamp }   // 某子结构 major > 本版 → 整本只读、禁覆盖（version = 那个 major，老字段名保留）
  | { kind: "corrupt"; reason: string };

export { nameKey, isValidNodeName, nodeExt };   // 定义住 page-path.ts（叶子模块）；这里转出口，老 import 不动
/** 图片页扩展名 → MIME（页上显示 / 对话框背景做 blob URL 用）。 */
export const IMAGE_MIME: Readonly<Record<string, string>> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
/** 页的种类（只看扩展名）：txt 正文 / image 图片页 / other（合法但不打开）。 */
export const nodeKind = (name: string): NodeKind => { const e = nodeExt(name); return e === "txt" ? "txt" : IMAGE_EXTS.includes(e) ? "image" : "other"; };

export function emptyProject(): Project { return { nodes: new Map(), contents: new Map(), tree: [], loose: [], upgrade: null, moved: [], editorState: { last: null, back: [] }, graphExtra: {}, editorStateExtra: {}, readStamps: { graph: { ...FORMAT.graph }, editorState: { ...FORMAT.editorState } }, newerThanApp: [], readOnly: false, thumbnail: null, cover: null, references: new Map(), rawCache: new WeakMap() }; }

// ── 树的形状工具（纯函数，graph.ts 的树操作也用）──
export const treeNodeName = (n: TreeNode): string => (typeof n === "string" ? n : n.name);
export const treeNodeChildren = (n: TreeNode): TreeNode[] => (typeof n === "string" ? [] : n.children);
/** 规范形：`{ name, children: [] }` 折成字符串；递归。 */
export function normalizeTree(nodes: TreeNode[]): TreeNode[] {
  return nodes.map((n) => (typeof n === "string" ? n : n.children.length ? { name: n.name, children: normalizeTree(n.children) } : n.name));
}
/** 打包（整包重写；ADR-0008 §4）。页写在 pages/ + 路径；graph.json 的 trunk / order 从内存里的树照抄（文件夹结构 = 树结构）。严格写：links / cover 只留有文件的目标。
 *  增量重打（ADR-0015 a）：字节对象在 rawCache 里的页 / 封面 → passThrough 原样塞回（字节 = 上次的确定性输出，同内容同字节不变量不动）；只有新 / 改过的对象才 deflate，打完收割进 rawCache。
 *  graph.json / editor-state 小且每次都变（时间戳 / 位置），永远重压。 */
export async function packProject(p: Project, opts: { stats?: PackStats } = {}): Promise<Blob> {
  const has = (n: string) => p.contents.has(n);
  const nodes: Record<string, NodeMeta> = {};
  for (const name of [...p.contents.keys()].sort()) {
    const m = p.nodes.get(name) ?? { links: [], created: 0, modified: 0 };
    const links = m.links.filter(has);
    nodes[name] = { ...(m.extra ?? {}), ...(links.length ? { links } : {}), created: m.created, modified: m.modified, ...(m.hidden ? { hidden: true } : {}) } as NodeMeta;   // links 这一版界面不显示，文件里有的原样留着（契约 §1 第 8 条）；没有就不写
  }
  const orderOf: Record<string, string[]> = {};
  const walk = (list: TreeNode[]) => { for (const n of list) { const kids = treeNodeChildren(n).filter((k) => has(treeNodeName(k))); if (kids.length) { orderOf[childDir(treeNodeName(n))] = kids.map((k) => pathName(treeNodeName(k))); walk(kids); } } };
  walk(p.tree); walk(p.loose);
  const order: Record<string, string[]> = {}; for (const k of Object.keys(orderOf).sort()) order[k] = orderOf[k]!;
  const trunk = p.tree.map(treeNodeName).filter(has).map(pathName);
  const graph: ProjectGraphJson = { ...p.graphExtra, format: PROJECT_FORMAT, ...stampFields("graph"), wroteWith: APP_VERSION, ...(p.readOnly ? { readOnly: true } : {}), ...(p.cover && has(p.cover) ? { cover: p.cover } : {}), trunk, order, pages: nodes };   // cover 严格写：来源页没文件就不写（不产生悬空）
  const stats: PackStats = opts.stats ?? { passThrough: 0, encoded: 0 };
  const fresh: { path: string; bytes: Uint8Array }[] = [];   // 这次真压的字节对象：打完收割 raw 进缓存
  const bytesEntry = (path: string, bytes: Uint8Array): ZipEntryIn => {
    const raw = p.rawCache.get(bytes);
    if (raw) { stats.passThrough++; return { path, data: bytes, raw }; }
    stats.encoded++; fresh.push({ path, bytes }); return { path, data: bytes };
  };
  const entries: ZipEntryIn[] = [{ path: GRAPH_ENTRY, data: JSON.stringify(graph, null, 1) }];
  for (const name of [...p.contents.keys()].sort()) entries.push(bytesEntry(CONTENTS_DIR + name, p.contents.get(name)!));
  // 参考目录（ADR-0016）：库给什么写什么，顺序照库的（manifest.json 在前）；路径不在目录下 = 编程错误，响亮拒
  for (const [path, bytes] of p.references) {
    if (!path.startsWith(REFERENCES_DIR)) throw new Error(`reference entry outside ${REFERENCES_DIR}: ${path}`);
    entries.push(bytesEntry(path, bytes));
  }
  entries.push({ path: EDITOR_STATE_ENTRY, data: JSON.stringify({ ...p.editorStateExtra, ...stampFields("editorState"), last: p.editorState.last ?? null, back: p.editorState.back.slice(-BACK_STACK_MAX), ...(p.editorState.refPanel ? { refPanel: p.editorState.refPanel } : {}), ...(p.editorState.lineWidth ? { lineWidth: p.editorState.lineWidth } : {}), ...(p.editorState.exportLineWidth ? { exportLineWidth: p.editorState.exportLineWidth } : {}), ...(p.editorState.exportFont ? { exportFont: p.editorState.exportFont } : {}), ...(p.editorState.font ? { font: p.editorState.font } : {}), ...(p.editorState.exportCovers && Object.keys(p.editorState.exportCovers).length ? { exportCovers: p.editorState.exportCovers } : {}), ...(p.editorState.exportEmbedText === false ? { exportEmbedText: false } : {}), ...(p.editorState.advLines ? { advLines: p.editorState.advLines } : {}), ...(p.editorState.advBackdrop ? { advBackdrop: p.editorState.advBackdrop } : {}), ...(p.editorState.exportBodyHeadings ? { exportBodyHeadings: p.editorState.exportBodyHeadings } : {}) }) });
  if (p.thumbnail && p.thumbnail.length) entries.push(bytesEntry(THUMBNAIL_ENTRY, p.thumbnail));   // 永远最后一个 entry（ADR-0012；WeebPaint v398 学费：不是最后就会被别的东西挤出尾窗）
  stats.encoded += 2;   // graph.json + editor-state
  const blob = await zipPack(entries, { levelFor: levelForPath, lastModDate: PINNED_MTIME });
  if (fresh.length) {   // 收割：刚 deflate 过的 entry 的已压缩字节留下来，下次没改就 passThrough
    const raws = await zipReadRaw(blob, fresh.map((f) => f.path));
    for (const f of fresh) { const r = raws[f.path]; if (r) p.rawCache.set(f.bytes, r); }
  }
  return blob;
}

/** 旧书（graph 2.x）的 tree 字段 → 名字树：形状不对 → 抛（调用方翻成 corrupt）；名字 NFC；重名（大小写/NFC 不敏感）→ 抛。只给读旧书用。 */
function parseTreeV2(raw: unknown, seen: Set<string>, path = "tree"): TreeNode[] {
  if (!Array.isArray(raw)) throw new Error(`${path} is not an array`);
  return raw.map((n, i) => {
    const here = `${path}[${i}]`;
    let name: string, kids: unknown;
    if (typeof n === "string") { name = n; kids = []; }
    else if (n && typeof n === "object" && typeof (n as { name?: unknown }).name === "string") { name = (n as { name: string }).name; kids = (n as { children?: unknown }).children ?? []; }
    else throw new Error(`${here} is neither a name nor { name, children }`);
    name = name.normalize("NFC");
    const k = nameKey(name);
    if (seen.has(k)) throw new Error(`name appears twice in tree: ${name}`);
    seen.add(k);
    const children = parseTreeV2(kids, seen, here + ".children");
    return children.length ? { name, children } : name;
  });
}
/** 旧的平铺书：graph.json（2.x）+ 平铺的文件名 → 规范好的 2.x JSON（名字都换成文件的写法；没文件的页 / 悬空的 link、tree 名字、cover 丢掉并记 warning；有文件没进 pages 表的补一条）。
 *  tree 形状错 / 重名 → 抛。交给 migrate/graph-2-to-3.ts 的 upgradeGraph2。 */
function normalizeGraphV2(graph: Record<string, unknown>, canon: Map<string, string>, warnings: string[]): Record<string, unknown> {
  const resolve = (n: string): string | null => canon.get(nameKey(n)) ?? null;
  const rawPages = (graph.pages ?? {}) as Record<string, Record<string, unknown>>;
  const metaByKey = new Map<string, Record<string, unknown>>(Object.entries(rawPages).map(([k, v]) => [nameKey(k), v]));
  const pages: Record<string, Record<string, unknown>> = {};
  for (const name of canon.values()) {
    const m = metaByKey.get(nameKey(name));
    const links: string[] = [];
    if (Array.isArray(m?.links)) for (const l of m.links as unknown[]) {
      if (typeof l !== "string") continue;
      const r = resolve(l);
      if (!r) { warnings.push(`dangling link dropped: ${name} -> ${l}`); continue; }
      if (!links.includes(r)) links.push(r);
    }
    pages[name] = { ...(m && typeof m === "object" ? m : {}), links };
  }
  for (const n of Object.keys(rawPages)) if (!resolve(n)) warnings.push(`graph.json page without pages/ file dropped: ${n}`);
  let tree: TreeNode[] = [];
  if (graph.tree === undefined) warnings.push("graph.json has no tree; all pages loose");
  else {
    const parsed = parseTreeV2(graph.tree, new Set());
    const fix = (list: TreeNode[]): TreeNode[] => { const out: TreeNode[] = []; for (const n of list) { const name = resolve(treeNodeName(n)), kids = fix(treeNodeChildren(n)); if (name) out.push(kids.length ? { name, children: kids } : name); else { warnings.push(`tree name without pages/ file dropped: ${treeNodeName(n)}`); out.push(...kids); } } return out; };
    tree = fix(parsed);
  }
  const out: Record<string, unknown> = { ...graph, tree, pages };
  if (graph.cover !== undefined) { const c = typeof graph.cover === "string" ? resolve(graph.cover) : null; if (c) out.cover = c; else { delete out.cover; warnings.push(`graph.json cover without pages/ file dropped: ${String(graph.cover)}`); } }
  return out;
}

/** 解包。文件夹是真相（契约 §1）：pages/ 下每个文件 = 一页，路径 = 身份，文件夹结构 = 树结构；graph.json 只补顺序、哪些根在主干上、每页的时间和旗子。
 *  宽容读：没进 graph.json 的文件也是页（一包 txt 的 zip 也是合法的书，根下的全是散页）；没记顺序的页排到那一层末尾（按名字自然排）；只有文件夹没有同名页 → 补一张空页（user 12-01「可以」）；
 *  graph.json 里指向不存在文件的条目 / 悬空 link / cover → 丢 + warning。同一层不带扩展名同名 → corrupt。
 *  旧的平铺书（graph 2.x）：先按它的 tree 把每页的路径算出来（migrate/graph-2-to-3.ts），再走同一条读法；project.upgrade 记下这件事。 */
export async function unpackProject(blob: Blob): Promise<UnpackResult> {
  let unpacked: Record<string, { data: Uint8Array; raw: RawEntry }>;
  try { unpacked = await zipUnpackRaw(blob); } catch (e) { return { kind: "corrupt", reason: "not a zip: " + String(e) }; }
  const names = Object.keys(unpacked);
  const hasGraph = GRAPH_ENTRY in unpacked;
  const contentNames = names.filter((n) => n.startsWith(CONTENTS_DIR) && !n.endsWith("/")).map((n) => n.slice(CONTENTS_DIR.length));
  if (!hasGraph && contentNames.length === 0) return { kind: "not-project", reason: "no graph.json and no pages/" };
  const warnings: string[] = [];
  let graph: Record<string, unknown> | null = null;
  let graphStamp: Stamp = { ...FORMAT.graph };   // 没 graph.json 的裸 pages/ 包 = 当本版写的
  const newer: Component[] = [];
  let flat = false;   // 旧的平铺书（graph 2.x）
  if (hasGraph) {
    try { graph = JSON.parse(new TextDecoder().decode(unpacked[GRAPH_ENTRY]!.data)) as Record<string, unknown>; }
    catch (e) { return { kind: "corrupt", reason: "graph.json is not JSON: " + String(e) }; }
    if (!graph || typeof graph !== "object") return { kind: "corrupt", reason: "graph.json is not an object" };
    if (graph.format !== PROJECT_FORMAT) return { kind: "not-project", reason: `graph.json format=${String(graph.format)}` };
    if (typeof graph.version !== "number") return { kind: "corrupt", reason: "graph.json version missing" };
    if (graph.pages != null && (typeof graph.pages !== "object" || Array.isArray(graph.pages))) return { kind: "corrupt", reason: "graph.json pages is not an object" };
    flat = readStamp("graph", graph)?.major === 2;
    if (flat) graphStamp = readStamp("graph", graph)!;   // 升级在下面做（要先看文件名）
    else try {   // 拍子判定（./migrate/）：比本版新的 major → too-new；比 2 老 → 不是本版的书
      const m = migrate("graph", graph);
      graph = m.json; graphStamp = m.stamp; if (m.verdict === "newer-minor") newer.push("graph");
    } catch (e) {
      if (e instanceof FormatTooNewError) return { kind: "too-new", version: e.fileStamp.major, component: "graph", stamp: e.fileStamp };
      if (e instanceof FormatTooOldError) return { kind: "not-project", reason: `graph.json version ${e.fileStamp.major} (pre-v2 format; this version reads v${MIN_GRAPH_MAJOR}–v${FORMAT.graph.major})` };
      return { kind: "corrupt", reason: "graph.json: " + (e instanceof Error ? e.message : String(e)) };
    }
  }
  const p = emptyProject();
  p.readStamps.graph = graphStamp;
  // ── 文件 → 路径 ──
  const fileOf = new Map<string, string>();   // 路径 → zip 里的 entry 名
  /** editor-state 里的页引用 → 现在的路径（旧书 = 旧名字查表；新书 = 路径）。 */
  let refToPath: (s: string) => string | null;
  if (flat) {
    const canon = new Map<string, string>();   // nameKey → 文件名
    for (const raw of contentNames) {
      if (raw.includes("/")) { warnings.push(`pages/ subfolder entry ignored (flat book): ${raw}`); continue; }
      if (!isValidNodeName(raw)) { warnings.push(`invalid page name ignored: ${raw}`); continue; }
      const name = raw.normalize("NFC"), k = nameKey(name);
      if (canon.has(k)) return { kind: "corrupt", reason: `name collision (case/NFC-insensitive): ${canon.get(k)} vs ${name}` };
      canon.set(k, name); fileOf.set(name, CONTENTS_DIR + raw);
    }
    let up: ReturnType<typeof upgradeGraph2>;
    try { up = upgradeGraph2(normalizeGraphV2(graph!, canon, warnings)); } catch (e) { return { kind: "corrupt", reason: "graph.json tree: " + (e instanceof Error ? e.message : String(e)) }; }
    graph = up.json;
    const moved = new Map<string, string>(); for (const [name, entry] of fileOf) moved.set(up.paths.get(name)!, entry);
    fileOf.clear(); for (const [k, v] of moved) fileOf.set(k, v);
    p.upgrade = { paths: up.paths, renamed: up.renamed };
    refToPath = (s) => { const n = canon.get(nameKey(s)); return n ? (up.paths.get(n) ?? null) : null; };
  } else {
    for (const raw of contentNames) {
      if (!isValidPagePath(raw)) { warnings.push(`invalid page path ignored: ${raw}`); continue; }
      const path = raw.normalize("NFC");
      if (fileOf.has(path)) return { kind: "corrupt", reason: `two pages with the same name in one folder (NFC): ${path}` };
      fileOf.set(path, CONTENTS_DIR + raw);
    }
    refToPath = (s) => byKey.get(pathKey(s)) ?? null;
  }
  // ── 页表：补父页、把文件夹的写法对齐到父页的名字、查同层重名 ──
  const byKey = new Map<string, string>();   // pathKey → 路径（最后的写法）
  const kidsOf = new Map<string, string[]>();   // 父页的路径（根 = ""）→ 孩子的路径
  const bytesOf = new Map<string, Uint8Array>();
  const rawPaths = [...fileOf.keys()];
  const seenRaw = new Map<string, string>();
  for (const path of rawPaths) { const k = pathKey(path); if (seenRaw.has(k)) return { kind: "corrupt", reason: `two pages with the same name in one folder (extension not counted): ${seenRaw.get(k)} vs ${path}` }; seenRaw.set(k, path); }
  for (const path of rawPaths) for (let dir = pathDir(path); dir; dir = pathDir(dir)) {   // 只有文件夹没有同名页 → 补一张空页
    if (seenRaw.has(dirKey(dir))) continue;
    const pp = dir + ".txt"; seenRaw.set(dirKey(dir), pp); bytesOf.set(pp, new Uint8Array(0));
    warnings.push(`folder without its page; empty page added: ${pp}`);
  }
  const all = [...seenRaw.values()].sort((a, b) => a.split("/").length - b.split("/").length || (a < b ? -1 : a > b ? 1 : 0));   // 浅的先：孩子落位时父亲已经定了写法
  for (const raw of all) {
    const dir = pathDir(raw);
    const parent = dir ? byKey.get(dirKey(dir))! : "";
    const path = joinPath(parent ? childDir(parent) : "", pathName(raw));
    byKey.set(pathKey(path), path);
    (kidsOf.get(parent) ?? kidsOf.set(parent, []).get(parent)!).push(path);
    const entry = fileOf.get(raw);
    const bytes = entry ? unpacked[entry]!.data : bytesOf.get(raw)!;
    p.contents.set(path, bytes);
    if (entry) p.rawCache.set(bytes, unpacked[entry]!.raw);   // 原样留住已压缩字节：路径没变的下次没改就 passThrough（ADR-0015）；路径变了的 zip.ts 自己按新名字重写头
  }
  const resolve = (s: string): string | null => byKey.get(pathKey(s)) ?? null;
  // ── graph.json：每页的时间 / 旗子 / links，cover，readOnly ──
  p.readOnly = graph?.readOnly === true;
  p.graphExtra = extraOf(graph, KNOWN_GRAPH_FIELDS);   // 未知顶层键直通（格式版本纪律）
  const metaByKey = new Map<string, NodeMeta>(Object.entries((graph?.pages ?? {}) as Record<string, NodeMeta>).map(([k, v]) => [pathKey(k), v]));
  for (const path of p.contents.keys()) {
    const m = metaByKey.get(pathKey(path));
    const links: string[] = [];
    if (Array.isArray(m?.links)) for (const l of m.links) {
      if (typeof l !== "string") continue;
      const r = resolve(l);
      if (!r) { warnings.push(`dangling link dropped: ${path} -> ${l}`); continue; }
      if (!links.includes(r)) links.push(r);
    }
    const extra = extraOf(m, KNOWN_PAGE_FIELDS);   // 未知页级键直通（格式版本纪律）
    p.nodes.set(path, { links, created: Number(m?.created) || 0, modified: Number(m?.modified) || 0, ...(m?.hidden === true ? { hidden: true } : {}), ...(Object.keys(extra).length ? { extra } : {}) });
  }
  if (graph) for (const n of Object.keys((graph.pages ?? {}) as object)) { if (!resolve(n)) warnings.push(`graph.json page without pages/ file dropped: ${n}`); }
  // ── 树：文件夹给结构；order 给每一层的顺序（没记的排末尾，按名字自然排）；trunk 给主干上的根 ──
  const orderByDir = new Map<string, string[]>();
  if (graph && graph.order && typeof graph.order === "object" && !Array.isArray(graph.order)) for (const [dir, list] of Object.entries(graph.order as Record<string, unknown>)) if (Array.isArray(list)) orderByDir.set(dirKey(dir), list.filter((x): x is string => typeof x === "string"));
  const ordered = (parent: string): string[] => {
    const kids = kidsOf.get(parent) ?? [];
    const byName = new Map(kids.map((k) => [siblingKey(pathName(k)), k] as const));
    const out: string[] = [];
    for (const n of orderByDir.get(dirKey(parent ? childDir(parent) : "")) ?? []) { const k = byName.get(siblingKey(n)); if (k && !out.includes(k)) out.push(k); }
    const rest = kids.filter((k) => !out.includes(k)).sort((a, b) => naturalCompare(pathName(a), pathName(b)) || (a < b ? -1 : a > b ? 1 : 0));
    return [...out, ...rest];
  };
  const build = (path: string): TreeNode => { const kids = ordered(path); return kids.length ? { name: path, children: kids.map(build) } : path; };
  const roots = kidsOf.get("") ?? [];
  const rootByName = new Map(roots.map((k) => [siblingKey(k), k] as const));
  const trunk: string[] = [];
  if (graph) {
    if (!Array.isArray(graph.trunk)) warnings.push("graph.json has no trunk; all root pages loose");
    else for (const n of graph.trunk as unknown[]) { if (typeof n !== "string") continue; const k = rootByName.get(siblingKey(n)); if (!k) { warnings.push(`trunk name without pages/ file dropped: ${n}`); continue; } if (!trunk.includes(k)) trunk.push(k); }
  }
  p.tree = trunk.map(build);
  p.loose = roots.filter((r) => !trunk.includes(r) && (kidsOf.get(r)?.length ?? 0) > 0).sort((a, b) => naturalCompare(a, b) || (a < b ? -1 : a > b ? 1 : 0)).map(build);
  // cover（封面来源页）：宽容读——解析到文件才认；悬空 → 丢 + warning（thumbnail 本体不受影响）
  if (graph && graph.cover !== undefined) {
    const c = typeof graph.cover === "string" ? resolve(graph.cover) : null;
    if (c) p.cover = c; else warnings.push(`graph.json cover without pages/ file dropped: ${String(graph.cover)}`);
  }
  if (EDITOR_STATE_ENTRY in unpacked) {
    try {
      const raw = JSON.parse(new TextDecoder().decode(unpacked[EDITOR_STATE_ENTRY]!.data)) as unknown;
      let st: Partial<EditorState>;
      try {   // 拍子判定（./migrate/）：缺 version = 1.0.0（以前从没写过）；非对象当空（下面全走默认）
        const m = migrate("editorState", (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>);
        st = m.json as Partial<EditorState>; p.readStamps.editorState = m.stamp; if (m.verdict === "newer-minor") newer.push("editorState");
      } catch (e) {
        if (e instanceof FormatTooNewError) return { kind: "too-new", version: e.fileStamp.major, component: "editorState", stamp: e.fileStamp };
        throw e;   // 其余 = 读不懂 → 外层 catch 记 warning，当没有 editor-state
      }
      p.editorStateExtra = extraOf(st, KNOWN_EDITOR_STATE_FIELDS);   // 未知顶层键直通（格式版本纪律）
      // 里面指页的值（last / back / exportCovers / advBackdrop）跟着 graph.json 的 major 读：graph 2 的书里是页名，graph 3 的书里是路径
      p.editorState.last = typeof st.last === "string" ? refToPath(st.last) : null;
      p.editorState.back = Array.isArray(st.back) ? st.back.filter((x): x is string => typeof x === "string").map((x) => refToPath(x)).filter((x): x is string => !!x).slice(-BACK_STACK_MAX) : [];
      const rp = st.refPanel;
      if (rp && typeof rp === "object" && [rp.left, rp.top, rp.width, rp.height].every((n) => Number.isFinite(n))) p.editorState.refPanel = { open: !!rp.open, left: rp.left, top: rp.top, width: rp.width, height: rp.height };
      const lw = st.lineWidth;
      if (lw && typeof lw === "object" && Number.isFinite(lw.charsPerLine)) p.editorState.lineWidth = { charsPerLine: lw.charsPerLine };
      const ew = st.exportLineWidth;
      if (ew && typeof ew === "object" && Number.isFinite(ew.charsPerLine)) p.editorState.exportLineWidth = { charsPerLine: ew.charsPerLine };
      if (typeof st.exportFont === "string" && st.exportFont) p.editorState.exportFont = st.exportFont;
      if (typeof st.font === "string" && st.font) p.editorState.font = st.font;
      if (st.exportEmbedText === false) p.editorState.exportEmbedText = false;
      if (st.exportBodyHeadings === "escape" || st.exportBodyHeadings === "raw") p.editorState.exportBodyHeadings = st.exportBodyHeadings;   // 1.1.0；别的值 = 缺省（加级）
      const al = st.advLines; if (typeof al === "number" && Number.isInteger(al) && al >= 1 && al <= 12) p.editorState.advLines = al;   // 1.2.0；本版界面只给 2–5，读宽一点：别的版本给过别的档也别丢
      if (typeof st.advBackdrop === "string") { const b = refToPath(st.advBackdrop); if (b) p.editorState.advBackdrop = b; }   // 1.2.0；悬空的丢掉（同 exportCovers）
      if (st.exportCovers && typeof st.exportCovers === "object" && !Array.isArray(st.exportCovers)) {   // 两头都得是书里真有的页，悬空的丢掉
        const ec: Record<string, string> = {};
        for (const [k, v] of Object.entries(st.exportCovers as Record<string, unknown>)) { const a = refToPath(k), b = typeof v === "string" ? refToPath(v) : null; if (a && b) ec[a] = b; }
        if (Object.keys(ec).length) p.editorState.exportCovers = ec;
      }
    }
    catch { warnings.push("editor-state.json unreadable; ignored"); }
  }
  if (THUMBNAIL_ENTRY in unpacked && unpacked[THUMBNAIL_ENTRY]!.data.length) { p.thumbnail = unpacked[THUMBNAIL_ENTRY]!.data; p.rawCache.set(p.thumbnail, unpacked[THUMBNAIL_ENTRY]!.raw); }
  // 参考目录（ADR-0016）：整个目录原样带走（不解释；写回时原样写），已压缩字节留住 → 没改就 passThrough
  for (const path of names) {
    if (!path.startsWith(REFERENCES_DIR) || path.length === REFERENCES_DIR.length) continue;
    p.references.set(path, unpacked[path]!.data);
    p.rawCache.set(unpacked[path]!.data, unpacked[path]!.raw);
  }
  p.newerThanApp = newer;
  return { kind: "ok", project: p, warnings };
}

/** 文本页的解码（txt 走 doc-model 的编码链；写回永远 UTF-8）。 */
export const readNodeText = (p: Project, name: string): string | null => { const b = p.contents.get(name); return b ? decodeTextBytes(b).text : null; };
export const writeNodeText = (p: Project, name: string, text: string): void => { p.contents.set(name, encodeText(text)); };
