import { type RawEntry } from "../zip.ts";
import { nameKey, isValidNodeName, nodeExt, isTextPage } from "./page-path.ts";
import { type BookComponent, type Component, type Stamp } from "./migrate/index.ts";
export declare const PROJECT_FORMAT = "webxiaoheiwu";
export declare const PROJECT_FORMAT_VERSION: number;
export declare const GRAPH_ENTRY = "graph.json";
export declare const CONTENTS_DIR = "pages/";
export declare const EDITOR_STATE_ENTRY = ".webxiaoheiwu/editor-state.json";
/** 参考窗目录（ADR-0016）：本模块只搬字节不解释，路径必须以此开头。 */
export declare const REFERENCES_DIR = ".webxiaoheiwu/references/";
/** 封面缩略图（ORA 同款路径；ADR-0012）。写时永远最后一个 entry（store getPeek 一次尾读命中）。 */
export declare const THUMBNAIL_ENTRY = "Thumbnails/thumbnail.png";
/** 图片页扩展名（2.1）：认这些就当图片页打开；GIF 动图原字节直通。 */
export declare const IMAGE_EXTS: readonly string[];
export type NodeKind = "txt" | "md" | "image" | "other";
/** entry 时间戳钉死 → 同内容同字节（ADR-0008 §4/§6）。 */
export declare const PINNED_MTIME: Date;
/** 三张 JSON 的已知键（格式版本纪律，见上）：不在表里的键 = 未知，原样直通。改表前读上面那段。 */
export declare const KNOWN_GRAPH_FIELDS: readonly string[];
export declare const KNOWN_PAGE_FIELDS: readonly string[];
export declare const KNOWN_EDITOR_STATE_FIELDS: readonly string[];
export interface NodeMeta {
    links: string[];
    created: number;
    modified: number; /** 这页自己的「不出门」旗子（Unity activeSelf；有效值看树上祖先，graph.ts isHiddenInTree）。缺 = 出门。 */
    hidden?: boolean; /** 本版不认识的键，原样带回（格式版本纪律）。 */
    extra?: Record<string, unknown>;
}
/** 树节点（只在内存里；文件里是文件夹 + trunk / order）：路径字符串（叶）或 { name: 路径, children }（有孩子的页）。`{ name, children: [] }` 与字符串同义。 */
export type TreeNode = string | {
    name: string;
    children: TreeNode[];
};
export interface ProjectGraphJson {
    format: typeof PROJECT_FORMAT;
    version: number;
    minor?: number;
    patch?: number;
    wroteWith: string;
    readOnly?: boolean;
    cover?: string; /** 主干上的根，按顺序（值 = pages/ 根下的文件名）。 */
    trunk: string[]; /** 每个文件夹里的手排顺序：键 = 文件夹路径，值 = 那一层的文件名。 */
    order: Record<string, string[]>;
    pages: Record<string, NodeMeta>;
}
/** 参考窗的窗口状态（ADR-0016）：开没开、在哪、多大。随 editor-state 走，不标脏（同 last / back）。 */
export interface RefPanelState {
    open: boolean;
    left: number;
    top: number;
    width: number;
    height: number;
}
/** 这本书的行宽（每行几个字；2026-09-30 user「editor state 里面的行宽是跟着书走的吧。这个语义上确实是书的属性」）。编辑器和导出都读它；没有 = 用账号默认。随 editor-state 走、不标脏（同 refPanel；手动保存顺手捞）。 */
export interface LineWidthState {
    charsPerLine: number;
}
/** `exportLineWidth`（2026-10-01）= 这本书导出（长图 / PDF）用的行宽；没有 = 跟 `lineWidth` 走。user「所以轻小说我写的时候用14来逼对话和节奏，20导出？」「好，同意。加」。同样随保存写、不标脏。 */
export interface EditorState {
    last: string | null;
    back: string[];
    refPanel?: RefPanelState;
    lineWidth?: LineWidthState;
    exportLineWidth?: LineWidthState; /** 这本书导出（长图 / PDF）用的字体；没有 = 黑体。目前只认 "pinyin"（萌神拼音，2026-10-01）。 */
    exportFont?: string; /** 这本书在编辑器里用的字体（2026-10-01 user「编辑器换字体 做，书的属性，导出默认跟随」）："sans" / "pinyin"；没有 = 账号默认。导出没另选（exportFont）时跟它走。 */
    font?: string; /** 「这一页 / 这一支」导出时用的封面：起点页名 → 图片页名（2026-10-01 user「导出非整本的时候可以指定封面图片（某一页），然后长图也有效」）。整本的封面是 graph.json 的 cover，不在这里。 */
    exportCovers?: Record<string, string>; /** 长图里要不要附上文字（藏在图片文件的元数据里）。缺省附；只有关掉才写 false（2026-10-01 user「也可以选择不嵌入」）。 */
    exportEmbedText?: false; /** TXT（markdown 树）导出时正文里自己写的 # 标题怎么办：缺省 = 加级（挪到页名底下）；"escape" = 转义成 \#；"raw" = 原样（2026-10-23 user「加一行段选」；editor-state 1.1.0）。 */
    exportBodyHeadings?: "escape" | "raw"; /** 对话框模式的框几行高（2026-10-25 user「行数可以配置。和宽度一样」；editor-state 1.2.0）；没有 = 账号默认。 */
    advLines?: number; /** 对话框模式的背景：书里一张图片页的名字，只当提示（2026-10-25 user「背景可以配置一张图片页引用」「做成视图层全书配置，只是用来cue」；1.2.0）。页改名跟着改、页没了跟着没。 */
    advBackdrop?: string;
}
export declare const BACK_STACK_MAX = 50;
export interface Project {
    nodes: Map<string, NodeMeta>;
    contents: Map<string, Uint8Array>;
    /** 主干（ADR-0014）：主干上的根连同它们的子树，节点名 = 路径。只经 graph.ts 的树操作改。不变量：孩子的路径 = childDir(父亲的路径) + "/" + 自己的文件名。 */
    tree: TreeNode[];
    /** 不在主干上、但有孩子的根（森林里别的树；契约 §1 第 5 / 6 条）。没孩子的散页不列在这里（有文件、在根下、不在 tree 里 = 散页）。 */
    loose: TreeNode[];
    /** 这一次是从旧的平铺书（graph 2.x）读进来的：paths = 旧页名 → 现在的路径；renamed = 同一层不带扩展名同名、读进来时改了名的页（宿主要问人，没同意 = 只读）。不是旧书 = null。 */
    upgrade: {
        paths: Map<string, string>;
        renamed: {
            from: string;
            to: string;
        }[];
    } | null;
    /** 树操作记下的「谁的路径变了」（改名 / 搬家 / 废弃，子树里每页一条）。宿主取走（回退栈、参考窗跟着改）后清空；不进文件。 */
    moved: {
        from: string;
        to: string;
    }[];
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
export interface PackStats {
    passThrough: number;
    encoded: number;
}
export type UnpackResult = {
    kind: "ok";
    project: Project;
    warnings: string[];
} | {
    kind: "not-project";
    reason: string;
} | {
    kind: "too-new";
    version: number;
    component: Component;
    stamp: Stamp;
} | {
    kind: "corrupt";
    reason: string;
};
export { nameKey, isValidNodeName, nodeExt, isTextPage };
/** 图片页扩展名 → MIME（页上显示 / 对话框背景做 blob URL 用）。 */
export declare const IMAGE_MIME: Readonly<Record<string, string>>;
/** 页的种类（只看扩展名）：txt 纯文本页 / md Markdown 页（两种都是正文页，见 page-path.ts isTextPage）/ image 图片页 / other（字节原样带着）。 */
export declare const nodeKind: (name: string) => NodeKind;
export declare function emptyProject(): Project;
export declare const treeNodeName: (n: TreeNode) => string;
export declare const treeNodeChildren: (n: TreeNode) => TreeNode[];
/** 打包（整包重写；ADR-0008 §4）。页写在 pages/ + 路径；graph.json 的 trunk / order 从内存里的树照抄（文件夹结构 = 树结构）。严格写：links / cover 只留有文件的目标。
 *  增量重打（ADR-0015 a）：字节对象在 rawCache 里的页 / 封面 → passThrough 原样塞回（字节 = 上次的确定性输出，同内容同字节不变量不动）；只有新 / 改过的对象才 deflate，打完收割进 rawCache。
 *  graph.json / editor-state 小且每次都变（时间戳 / 位置），永远重压。 */
export declare function packProject(p: Project, opts?: {
    stats?: PackStats;
}): Promise<Blob>;
/** 解包。文件夹是真相（契约 §1）：pages/ 下每个文件 = 一页，路径 = 身份，文件夹结构 = 树结构；graph.json 只补顺序、哪些根在主干上、每页的时间和旗子。
 *  宽容读：没进 graph.json 的文件也是页（一包 txt 的 zip 也是合法的书，根下的全是散页）；没记顺序的页排到那一层末尾（按名字自然排）；只有文件夹没有同名页 → 补一张空页（user 12-01「可以」）；
 *  graph.json 里指向不存在文件的条目 / 悬空 link / cover → 丢 + warning。同一层不带扩展名同名 → corrupt。
 *  旧的平铺书（graph 2.x）：先按它的 tree 把每页的路径算出来（migrate/graph-2-to-3.ts），再走同一条读法；project.upgrade 记下这件事。 */
export declare function unpackProject(blob: Blob): Promise<UnpackResult>;
/** 文本页的解码（txt 走 doc-model 的编码链；写回永远 UTF-8）。 */
export declare const readNodeText: (p: Project, name: string) => string | null;
export declare const writeNodeText: (p: Project, name: string, text: string) => void;
