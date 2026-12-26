import { type Project, type UnpackResult, type EditorState } from "./format.ts";
import type { Component } from "./migrate/index.ts";
/** 书级偏好（editor-state 里跟着书走、算正经改动的那几个键）；值 undefined = 删掉这个键（回到「跟默认走」）。 */
export type EditorPrefsPatch = Partial<Pick<EditorState, "lineWidth" | "exportLineWidth" | "exportFont" | "font" | "exportCovers" | "exportEmbedText" | "exportBodyHeadings" | "advLines" | "advBackdrop">>;
import { type NowFn, type BytesPlace } from "./graph.ts";
/** 参考窗目录的进出口（ADR-0016）：session 对目录零知识——保存前向宿主要一份，读到的整份由 mode 交出去。 */
export interface ReferenceHooks {
    /** 保存前：交出参考目录（路径 → 字节，路径在 REFERENCES_DIR 下）。 */
    collect(): Promise<Map<string, Uint8Array>>;
}
export interface ProjectSessionDeps {
    /** 参考窗目录（ADR-0016）。不给 = 目录原样带着（读到什么写回什么）。 */
    references?: ReferenceHooks;
    read(name: string): Promise<Blob | null>;
    write(name: string, blob: Blob, opts: {
        push: boolean;
    }): Promise<{
        pushed?: boolean;
        reason?: string;
        resolution?: "keepMine" | "takeCloud";
    }>;
    now?: NowFn;
}
export type OpenResult = {
    kind: "ok";
    warnings: string[]; /** minor 比本版新的子结构（宿主告诉用户一次；能开能存） */
    newerThanApp: Component[];
} | {
    kind: "unavailable";
} | Exclude<UnpackResult, {
    kind: "ok";
}>;
export declare function createProjectSession(d: ProjectSessionDeps): {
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
    readonly project: Project;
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
    addBytesPage: (pageName: string, bytes: Uint8Array<ArrayBufferLike>, place?: BytesPlace | undefined) => string;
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
};
export type ProjectSession = ReturnType<typeof createProjectSession>;
/** 作品上了修改锁（graph.json readOnly）。UI 捕获后提示「先解除只读」。 */
export declare class LockedBookError extends Error {
    name: string;
    constructor();
}
