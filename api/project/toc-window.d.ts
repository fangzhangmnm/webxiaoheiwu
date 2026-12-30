import type { ProjectMode } from "./mode.ts";
export interface TocWindowDeps {
    el: HTMLElement;
    /** 顶栏上开关它的那颗钮。 */
    button: HTMLButtonElement;
    mode: ProjectMode;
    setStatus: (text: string, opts?: {
        error?: boolean;
    }) => void;
    focusEditor: () => void;
    /** 「+」：和顶栏那颗同一份菜单。 */
    onAdd: (anchor: HTMLElement) => void;
    onMove: (name: string) => Promise<boolean>;
    onExportBranch: (name: string) => Promise<void>;
    onSendToReference: (name: string) => void;
    /** 无地的书：「下载一份」。 */
    onDownload: () => void;
    hideDatePrefix: () => boolean;
    /** 屏底被键盘占掉的高度。 */
    bottomFloor: () => number;
    /** 稿纸右边缘（默认位置贴着它外面放）。 */
    paperRight: () => number;
    topFloor: () => number;
}
export declare function createTocWindow(d: TocWindowDeps): {
    el: HTMLElement;
    render: () => void;
    open: () => void;
    close: () => void;
    isOpen: () => boolean;
    openDate: (anchor: HTMLElement, name: string) => void;
    relayout: () => void;
};
export type TocWindow = ReturnType<typeof createTocWindow>;
