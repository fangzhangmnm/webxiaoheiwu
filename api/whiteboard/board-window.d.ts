import { type Html2CanvasLike, type KatexLike } from "@internal/whiteboard";
export interface BoardWindowDeps {
    root: HTMLElement;
    /** 板上变了一样东西（一笔、一块字、撤销……）。 */
    changed(): void;
    /** 人说画完了（「完成」、Esc）。 */
    done(): void;
    katex(): Promise<KatexLike>;
    html2canvas(): Promise<Html2CanvasLike>;
    /** 公式、文字块要用的库没取到。 */
    failed(error: unknown): void;
    textPlaceholder: string;
    /** 键盘现在盖住窗口底下多高（px）。变了就叫 relayout。 */
    covered(): number;
    /** 这台设备记着的：手指写不写、笔多粗。 */
    settings: {
        finger: boolean;
        width: number;
    };
    remember(settings: {
        finger: boolean;
        width: number;
    }): void;
}
export interface BoardWindow {
    /** 换成这一份（null = 空白的）。读不了 = false，眼前的不动。 */
    load(deck: Uint8Array | null): boolean;
    take(): Uint8Array;
    empty(): boolean;
    /** 正在写的一笔、开着的文字框收完整。 */
    settle(): void;
    freeze(on: boolean): void;
    /** 照现在的样子画成一张图。skipped = 有几块文字没画上。 */
    picture(): Promise<{
        png: Uint8Array;
        ratio: number;
        skipped: number;
    }>;
    refreshTheme(): void;
    /** 键盘露了、收了：正在打字的框别被盖住。 */
    relayout(): void;
    close(): void;
}
export declare function openBoardWindow(d: BoardWindowDeps): BoardWindow;
