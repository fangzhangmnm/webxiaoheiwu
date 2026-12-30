import { type OpenResult, type ReferenceHooks, type EditorPrefsPatch } from "./session.ts";
import { type LocalHome } from "./local-home.ts";
import { type NodeKind } from "./format.ts";
import { type TextExt } from "./page-path.ts";
import type { SyncKind } from "../editor.ts";
export type ProjectHome = {
    kind: "store";
    name: string;
} | {
    kind: "local";
    home: LocalHome;
};
/** 参考窗（ADR-0016）：mode 只认「路径 → 字节」的目录表和几个通知；清单是库的事，宿主适配层（reference-host.ts）接。 */
export interface ReferenceModeHooks extends ReferenceHooks {
    /** 换了书 / 关了书：把读到的参考目录交给参考窗（空表 = 清空）。 */
    apply(files: Map<string, Uint8Array>): void;
    /** 某一页的正文 / 字节变了（链接卡要重取）。 */
    pageChanged(name: string): void;
    /** 某一页改了名（链接卡的 target 跟着改）。 */
    pageRenamed(from: string, to: string): void;
}
export interface ProjectModeDeps {
    /** 参考窗（ADR-0016）；不给 = 参考目录原样进出、无通知。 */
    references?: ReferenceModeHooks;
    /** 云端新版正在换掉本地这一本（干净快进）：true = 开始，false = 新版已载入 / 没换成。app 据此升 / 收整屏等待（user 2026-09-29「快进的时候就 waiting，这样稳一点」）。 */
    onReplacing?: (on: boolean) => void;
    editorEl: HTMLTextAreaElement;
    /** 编辑框里的字被整个换过了（换页、重载、锁上）。所见即所得靠它知道要整篇重取。 */
    onTextLoaded?: () => void;
    /** 焦点还给正在写的地方（章节名框按回车 / Esc）。不给 = 编辑框自己。 */
    focusText?: () => void;
    /** 纸的滚动容器（main.surface；v2.1.26 一张纸模型：正文框自己不滚）。换页滚回顶；重载后放回原位。 */
    /** 纸在哪滚：只用 scrollTop（换页回到开头 / 重载放回原位）。平时 = main.surface，小窗开着 = 小窗的 body（v2.3.60，app.ts paperScroll）。 */
    sheet: {
        scrollTop: number;
    };
    /** 章节名框（纸面顶部；工程模式才显示）：显示当前节点名（不带 .txt），改了 = 改名。图片页显示 stem，扩展名锁死。 */
    titleEl: HTMLInputElement | HTMLTextAreaElement;
    /** 章节名框不在编辑时显示什么（v3.1.2，user 2026-12-01「现在折叠日期的话，章节名是不是也可以换个地方显示，只是编辑的时候回到原来的格式」）：
     *  传进来的是完整页名（不带 .txt；图片页 = stem），返回框里平时显示的字（app 给「收起页名开头的日期」那条规则）。点进框 = 换回完整页名再改。不给 = 照原样。 */
    foldTitle?: (full: string) => string;
    /** 章节名框内容变了（打字 / 程序回写）→ 宿主让框随内容长高并重算纸面（v2.1.30 自动加行，user 2026-09-30「也自动加行？」「自动加行同意」）。 */
    onTitleResize?: () => void;
    /** 图片页视图（2.1）：#pageImage 容器 / <img> / 元信息行。当前页是图片时 textarea 让位。 */
    imageBox: HTMLElement;
    imageEl: HTMLImageElement;
    imageMeta: HTMLElement;
    /** 图片元信息行文案（宿主 i18n）。 */
    imageMetaText: (o: {
        name: string;
        w: number;
        h: number;
        bytes: number;
    }) => string;
    setStatus: (text: string, opts?: {
        error?: boolean;
        unsynced?: boolean;
    }) => void;
    setState: (text: string, opts?: {
        error?: boolean;
        unsynced?: boolean;
    }) => void;
    isSignedIn: () => boolean;
    /** 身份/节点/脏态变了 → 顶栏 + 目录重画。 */
    onChanged: () => void;
    onBeforeLoad?: () => void;
    /** 新节点 / 分裂的名字框（app 注入 in-app sheet）。返回 null = 取消。 */
    askName: (title: string, def: string, hint: string) => Promise<string | null>;
    /** 旧的平铺书读进来时，同一层有不带扩展名同名的页、要改名才能按新格式存（家规：改人写的名字必须弹框说明白）。列出 旧页名 → 新名字，问人：true = 改名并照常打开；false = 这一次只读打开、文件不动。不给 = 当没同意。 */
    confirmUpgradeRenames?: (renamed: {
        from: string;
        to: string;
    }[]) => Promise<boolean>;
    /** 加密：解锁循环（手势里才调）；锁态查询；锁态变化订阅（crypto-state）。 */
    isUnlocked: () => boolean;
    ensureUnlocked: () => Promise<boolean>;
    onLockChange: (cb: (unlocked: boolean) => void) => void;
    /** 编辑框现在归不归书管（v3.0.19 第三层：app 注入 `() => editor.isParked()`）。为假时不把编辑框里的字收进书、报错——文本稿编辑器没放下时，它的字一个也不进书。 */
    ownsTextarea?: () => boolean;
    /** 书落盘、切页之前：还拿在手上、没进书的页（开着的白板）先写进来（putImage、addFigures）。同步。 */
    pendingPages?: () => void;
}
export declare function createProjectMode(d: ProjectModeDeps): {
    active: () => boolean;
    canEdit: () => boolean;
    name: () => string | null;
    displayName: () => string | null;
    syncKind: () => SyncKind;
    stateText: () => string;
    home: () => ProjectHome | null;
    session: () => {
        open: (projectName: string) => Promise<OpenResult>;
        create: (projectName: string, firstNode: string) => void;
        close: () => void;
        flush: (push: boolean, opts?: {
            force?: boolean;
        }) => Promise<{
            wrote: boolean;
            pushed?: boolean;
            reason?: string;
            resolution?: "keepMine" | "takeCloud";
        }>;
        toBlob: () => Promise<Blob>;
        adoptName: (newName: string) => void;
        setBack: (list: readonly string[]) => void;
        touchReferences: () => void;
        setEditorPrefs: (patch: EditorPrefsPatch) => void;
        readonly name: string | null;
        readonly dirty: boolean;
        readonly readOnly: boolean;
        readonly project: import("./format.ts").Project;
        current: () => string | null;
        currentText: () => string;
        setCurrentText: (text: string) => boolean;
        jump: (target: string) => string;
        spawn: (newName: string, selectedText: string) => string;
        addLink: (to: string, at?: "top" | "bottom" | undefined) => boolean;
        removeLink: (to: string) => boolean;
        setLinksOrder: (list: string[]) => void;
        rename: (from: string, to: string) => string;
        remove: (target: string) => boolean;
        discard: (target: string, prefix: string, prefixes?: readonly string[] | undefined) => {
            renamed: {
                from: string;
                to: string;
            }[];
            detached: number;
        };
        purge: (target: string, prefixes: readonly string[]) => string[];
        setReadOnly: (v: boolean) => void;
        cutIncoming: (from: string) => boolean;
        addBytesPage: (pageName: string, bytes: Uint8Array<ArrayBufferLike>, place?: import("./graph.ts").BytesPlace | undefined) => string;
        replaceBytes: (target: string, bytes: Uint8Array<ArrayBufferLike>) => void;
        currentBytes: () => Uint8Array | null;
        bytesOf: (target: string) => Uint8Array | null;
        setThumbnail: (png: Uint8Array<ArrayBufferLike> | null, source?: string | null | undefined) => void;
        thumbnail: () => Uint8Array | null;
        coverPage: () => string | null;
        treeUp: (target: string) => boolean;
        treeDown: (target: string) => boolean;
        treeReorder: (parent: string | null, order: readonly string[]) => boolean;
        treeOutdent: (target: string) => boolean;
        treeIndent: (target: string) => boolean;
        treeDetach: (target: string) => number | null;
        archiveAfter: (target: string, anchor: string) => void;
        archiveUnder: (target: string, parent: string) => void;
        archiveAtEnd: (target: string) => void;
        newSibling: (newName: string) => import("./graph.ts").InsertResult;
        newChild: (newName: string) => import("./graph.ts").InsertResult;
        neighborhood: () => {
            current: null;
            inTree: boolean;
            parent: null;
            siblings: string[];
            children: string[];
            figures: string[];
            links: string[];
            incoming: string[];
            prev: null;
            next: null;
        } | {
            current: string;
            inTree: boolean;
            parent: string | null;
            siblings: string[];
            children: string[];
            figures: string[];
            links: string[];
            incoming: string[];
            prev: string | null;
            next: string | null;
        };
        figures: () => Set<string>;
        sidebar: () => string[];
        backlinksOf: (target: string) => string[];
        find: (q: string, limit?: number) => string[];
        exists: (target: string) => boolean;
        siblingTaken: (target: string, newName: string) => boolean;
        childTaken: (parent: string, newName: string) => boolean;
        isDiscarded: (target: string, prefixes: readonly string[]) => boolean;
        drainMoved: () => {
            from: string;
            to: string;
        }[];
        followMoves: (moves: readonly {
            from: string;
            to: string;
        }[]) => {
            pages: Map<string, (offset: number) => number>;
            count: number;
        };
        upgrade: () => {
            paths: Map<string, string>;
            renamed: {
                from: string;
                to: string;
            }[];
        } | null;
        refuseUpgrade: () => void;
        acceptUpgrade: () => void;
        pathOf: (target: string) => string[];
        isInTree: (target: string) => boolean;
        treeChildrenOf: (parent: string | null) => string[];
        order: () => string[];
        branchOrder: (target: string) => string[];
        exportOrder: (target: string | null) => string[];
        exportBranch: (target: string) => string;
        canMutate: () => boolean;
        setHidden: (target: string, v: boolean) => void;
        isHidden: (target: string) => boolean;
        isHiddenInTree: (target: string) => boolean;
        hiddenAncestor: (target: string) => string | null;
    } | null;
    encrypted: () => boolean;
    locked: () => boolean;
    unlock: () => Promise<boolean>;
    toggleEncryption: (confirmDecrypt: () => Promise<boolean>, busy: <T>(label: string, fn: () => Promise<T>) => Promise<T>) => Promise<void>;
    readOnly: () => boolean;
    toggleReadOnly: () => Promise<void>;
    openStore: (projectName: string, opts?: {
        promptUnlock?: boolean;
    }) => Promise<boolean>;
    openLocal: (lh: LocalHome) => Promise<boolean>;
    createInStore: (projectName: string, firstNode: string, opts?: {
        encrypted?: boolean;
    }) => Promise<void>;
    abandonOpen: () => void;
    adoptName: (newName: string) => void;
    close: () => Promise<void>;
    flushLocal: () => Promise<void>;
    pushNow: (opts?: {
        force?: boolean;
    }) => Promise<void>;
    refreshIfClean: () => Promise<string | undefined>;
    noteExternalEdit: () => void;
    pendingLocalSave: () => boolean;
    lastPersistMs: () => number;
    forceWouldWrite: () => boolean;
    jump: (target: string) => void;
    goBack: () => boolean;
    goForward: () => boolean;
    canGoBack: () => boolean;
    canGoForward: () => boolean;
    prevPage: () => boolean;
    nextPage: () => boolean;
    neighborhood: () => {
        current: null;
        inTree: boolean;
        parent: null;
        siblings: string[];
        children: string[];
        figures: string[];
        links: string[];
        incoming: string[];
        prev: null;
        next: null;
    } | {
        current: string;
        inTree: boolean;
        parent: string | null;
        siblings: string[];
        children: string[];
        figures: string[];
        links: string[];
        incoming: string[];
        prev: string | null;
        next: string | null;
    } | null;
    spawnFromSelection: () => Promise<boolean>;
    newNode: (rawName: string, text?: string) => boolean;
    newSibling: (rawName: string, ext?: TextExt) => boolean;
    newChild: (rawName: string, ext?: TextExt) => boolean;
    treeMove: (target: string, op: "up" | "down" | "outdent" | "indent") => boolean;
    reorderChildren: (parent: string | null, order: readonly string[]) => boolean;
    sortChildrenNatural: (parent: string | null) => boolean;
    sortChildrenByDate: (parent: string | null) => boolean;
    detachFromTree: (target: string) => boolean;
    archiveAfterCurrent: (target: string) => boolean;
    archiveUnderCurrent: (target: string) => boolean;
    movePage: (target: string, to: MoveTo) => boolean;
    moveTargets: (target: string, q: string, limit?: number) => string[];
    exportBranchText: (target: string) => string;
    commitEditor: (force?: boolean) => void;
    addLink: (to: string) => boolean;
    removeLink: (to: string) => boolean;
    moveLink: (to: string, dir: 1 | -1) => boolean;
    lastDetached: () => number;
    setPageDate: (target: string, date: string | null) => boolean;
    renamePage: (target: string, raw: string) => boolean;
    convertTextPage: (target: string, ext: TextExt) => boolean;
    currentTextExt: () => TextExt;
    discardPage: (target: string) => boolean;
    lastDiscarded: () => {
        from: string;
        to: string;
    }[];
    subtreeCount: (target: string) => number;
    isDiscarded: (target: string) => boolean;
    purgePage: (target: string) => boolean;
    isInTree: (n: string) => boolean;
    commitTitle: () => boolean;
    focusTitle: () => void;
    syncTitle: () => void;
    nodeNames: () => string[];
    current: () => string | null;
    currentKind: () => NodeKind | null;
    cutIncoming: (from: string) => boolean;
    backlinksOfCurrent: () => string[];
    backlinksOfPage: (target: string) => string[];
    addImagePages: (items: {
        name: string;
        bytes: Uint8Array;
    }[], opts?: {
        as?: "sibling" | "child" | "link";
    } | undefined) => boolean;
    addFigures: (items: readonly {
        name: string | null;
        ext: string;
        bytes: Uint8Array;
        auto?: "fig.autoName" | "board.autoName";
    }[]) => {
        path: string;
        twin: boolean;
    }[] | null;
    lastAdded: () => string[];
    lastPlaced: () => "link" | "sibling" | "child";
    pageBytes: () => Uint8Array | null;
    replaceImage: (bytes: Uint8Array<ArrayBufferLike>, ext: string) => boolean;
    putImage: (target: string, bytes: Uint8Array, { quiet }?: {
        quiet?: boolean | undefined;
    }) => boolean;
    setThumbnail: (png: Uint8Array<ArrayBufferLike> | null, source?: string | null | undefined) => boolean;
    thumbnail: () => Uint8Array | null;
    coverPage: () => string | null;
    setHidden: (target: string, v: boolean) => boolean;
    isHidden: (target: string) => boolean;
    isHiddenInTree: (target: string) => boolean;
    hiddenAncestor: (target: string) => string | null;
    noteReferencesChanged: () => void;
    setBookPrefs: (patch: EditorPrefsPatch) => void;
};
export type ProjectMode = ReturnType<typeof createProjectMode>;
/** 挪到… 的落点：某页之下（孩子末尾）/ 之后（同层）/ 书的末尾（顶层）。 */
export type MoveTo = {
    kind: "under" | "after";
    anchor: string;
} | {
    kind: "end";
};
/** spawn 默认名：选中文字首行前 12 个字（去路径字符）。空 → ""（调用方退到章节名）。 */
export declare function defaultNodeName(sel: string): string;
