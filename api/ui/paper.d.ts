/** 稿纸的样子：无 / 横线 / 点阵 / 方格（和 ScratchPad 同四种）。方格和点阵的格子 = 一行高见方。 */
export declare const PAPER_STYLES: readonly ["none", "lines", "dots", "squares"];
export type PaperStyle = (typeof PAPER_STYLES)[number];
export declare const asPaperStyle: (v: unknown) => PaperStyle;
export interface PaperDeps {
    page: HTMLElement;
    editor: HTMLTextAreaElement;
    /** 屏幕底部被输入法那一块占掉的高度（px）。 */
    dockHeight(): number;
    /** 量之前先调一次（像素字体在这里把字号、每行几格落到格子上；别的字体不用给）。 */
    beforeMeasure?(): void;
    /** 行高由外面定（像素字体：整数个字像素，不一定是整数 CSS 像素）→ 返回那个数；照常自己算 → null。 */
    lineHeightOverride?(): number | null;
    /** 几何变了（行高 / 线位 / 矮屏档）：纸面上的件要重排。 */
    onChanged(): void;
}
export interface Paper {
    /** 重算（视口 / 缩放 / 字号档位 / 阅读节奏 / 软键盘露收 之后调）。 */
    refresh(): void;
    /** 一行的高度（CSS px，已对齐设备像素）。 */
    lineHeight(): number;
    /** 字的基线、写字线在一行里的位置（从这一行的上沿往下，CSS px）。 */
    baseline(): number;
    ruleTop(): number;
    /** 一行放得下几个正文的字；一个空格本来多宽（CSS px）。Markdown 的缩进照它们画（src/markdown/view.ts leadOf）。 */
    columns(): number;
    blank(): number;
    /** 正文内容的高度（不碰正文框本身：量一个看不见的孪生框）。 */
    contentHeight(): number;
    /** 光标（selectionEnd）所在那一行的底边，相对正文框上沿（px）。光标在末尾时 = contentHeight，不用再量一次。 */
    caretBottom(): number;
    /** 第 offset 个字所在那一行的上沿，相对正文框上沿（px）。锁上 / 解锁换显示方式时对位置用（src/markdown/view-host.ts）。 */
    rowTop(offset: number): number;
    /** 把一个件的上沿补到整像素（用 margin-top 补零点几像素）。纸面上方的章节名行高度带小数（字号 × 1.25 × 1.4），正文容器的上沿就落在零点几像素上；
     *  浏览器画字时各自取整，正文框和目录行会差出 1 像素（2026-09-29 量到：同一套线，目录的字比正文的字低 1–2 个像素）。上沿是整数就没有这回事。 */
    alignTop(el: HTMLElement): void;
}
export declare function createPaper(d: PaperDeps): Paper;
