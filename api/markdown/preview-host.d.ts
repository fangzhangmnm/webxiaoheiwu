export interface SourcePreviewDeps {
    /** 预览画在这里（住 body 层，不在纸里）。 */
    root: HTMLElement;
    editor: HTMLTextAreaElement;
    /** 正在写哪一页的 Markdown 原文（换一页就换一个字符串）；没在写、看的不是原文 = null。 */
    writing(): string | null;
    /** 预览的上沿最高到视口的哪条水平线。 */
    ceiling(): number;
    mathError(why: string): string;
    /** 露出来了、长高了：现在多高（px）。 */
    onGrown(height: number): void;
    onFailed(error: unknown): void;
}
export interface SourcePreview {
    /** 会改变「在不在写原文」的地方叫一次。随便多叫。 */
    sync(): void;
    /** 露着的预览的上沿（视口坐标）；没露 = null。 */
    top(): number | null;
}
export declare function createSourcePreview(d: SourcePreviewDeps): SourcePreview;
