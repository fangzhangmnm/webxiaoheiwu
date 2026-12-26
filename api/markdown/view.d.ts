import { type Range as Placed } from "@codemirror/state";
import { Decoration, EditorView, WidgetType } from "@codemirror/view";
import { type Compiled, type Range, type Span } from "./compile.ts";
import { type Lead } from "./lead.ts";
import { type MathEngine } from "./math-render.ts";
import { Fitter } from "./fit.ts";
/** 图从哪来：url = 直接给 <img> 用的地址；note = 画不出来，照这句话说（external = 外站的图，不取，地址留着让人自己点）。
 *  ink = 白底上的笔迹：底色融进纸，夜间反过来。size = 排多大（CSS px，照旧不超过纸宽）；不给 = 一个像素一个 px。open = 点了要打开的那一页（白板），tip = 悬停时说的；note = 图下面补一句。 */
export type PageImage = {
    kind: "image";
    url: string;
    ink?: boolean;
    size?: {
        w: number;
        h: number;
    };
    open?: string;
    tip?: string;
    note?: string;
} | {
    kind: "note";
    text: string;
    external?: string;
};
export interface ViewDeps {
    /** 页里真有公式才叫一次；取不到 = null，公式露原文。 */
    loadMath(): Promise<MathEngine | null>;
    image(src: string): PageImage;
    /** 图片页的字节在，但浏览器解不出来。 */
    brokenImage(src: string): string;
    /** 公式写错了：KaTeX 的说明 → 给人看的一句。 */
    mathError(why: string): string;
}
/** 排版照着的尺寸（CSS px）。columns = 一行放得下几个正文的字；blank = 正文字体里一个空格本来多宽；rows = 上下对行开着：字的基线和写字线在一行里的位置；null = 各块按自己的高度排。 */
export interface Layout {
    lineHeight: number;
    font: number;
    columns: number;
    blank: number;
    rows: {
        base: number;
        rule: number;
    } | null;
}
export interface FinishedPage {
    /** 视口里这条水平线上是原文的第几个字。 */
    offsetAt(clientY: number): number;
    /** 把第 offset 个字那一行的上沿滚到视口里这条水平线上。没画过的部分高度是估的，所以一边滚一边量，几帧之内到位。 */
    reveal(offset: number, clientY: number, scroller: {
        scrollTop: number;
    }): Promise<void>;
    /** 成品的上沿（视口坐标）。 */
    top(): number;
    focus(options?: FocusOptions): void;
    /** 连 DOM 带内存里的原文一起收掉。 */
    destroy(): void;
}
/** 把一块装进整数行高的外框里。量和写都排进 CodeMirror 自己的量尺周期（同一帧、上屏之前，先全量完再写）；ResizeObserver 只报信（图到了、字体到了、纸宽变了），不在通知里改版面。 */
export declare class Rows {
    readonly line: number;
    private readonly base;
    private readonly rule;
    private readonly font;
    private readonly places;
    private readonly due;
    private readonly watch;
    private view;
    constructor({ lineHeight, font }: Layout, { base, rule }: NonNullable<Layout["rows"]>);
    /** 成品建好了（在这之前画出来的几块先记着）。 */
    attach(view: EditorView): void;
    private ask;
    private readonly request;
    private hold;
    private fit;
    /** 图：放在正中间。 */
    picture(frame: HTMLElement, inner: HTMLElement): void;
    /** 表格：横的框线正好落在写字线的位置上，所以整张从上一行的写字线开始；里面的行高、字往下让的那一截由样式管。 */
    table(frame: HTMLElement, inner: HTMLElement, lines: number): void;
    /** 公式块：高出一行的，在补出来的余量里上下挪，让分数线、等号离写字线远一点；一行放得下的，基线和正文的字对齐。 */
    math(frame: HTMLElement, inner: HTMLElement): void;
    destroy(): void;
}
/** 画的时候用的东西。换了一套（公式引擎到了、行高变了、图换了）= 已经画好的都不作数。 */
export interface Tools {
    math: MathEngine | null;
    deps: ViewDeps;
    rows: Rows | null;
    fitter: Fitter;
    editing: boolean;
    settled(): void;
}
export interface Ink {
    source: string;
    tools: Tools;
}
/** 行内公式排好之后还要做的：撑行的占位、头尾粘住标点。 */
export declare function dressInline(node: HTMLElement, rows: Rows | null): void;
/** 正在排好的样子上改的那一条公式。from = 它在原文里的起点；empty = 稿子里现在没有它（还没写、删空了），画在 from 那里。 */
export interface Seat {
    from: number;
    empty: boolean;
    block: boolean;
    widget: SeatWidget;
}
/** 编辑面坐的地方。一直是同一块 DOM：CodeMirror 重画多少次都不换，焦点和光标才留得住。里面的事件都归编辑面。 */
export declare class SeatWidget extends WidgetType {
    readonly root: HTMLElement;
    /** lead = 独占一行的公式那一行的行首；夹在字里的 = null。 */
    constructor(lead: Lead | null, field: HTMLElement);
    eq(other: SeatWidget): boolean;
    toDOM(): HTMLElement;
    ignoreEvent(): boolean;
}
/** 编辑时哪些东西露原文：看光标（选区的两头）在不在里面。成品里没有这一项，什么都不露。 */
export interface Reveal {
    /** 挨着边也算（写完 **字** 停在后面，还露着）。 */
    touches(r: Range): boolean;
    /** 光标停在它后面不算：行首的 > 、任务的方框用。一般写字、按 Home 都停在那里。 */
    enters(r: Range): boolean;
    /** 这条公式在排好的样子上改，光标碰到也不露。 */
    sealed(s: Span): boolean;
}
/** 画的时候顺手记下的位置，编辑时挪光标要用：整块换掉的（公式块、表格）。 */
export interface Places {
    blocks: Range[];
}
/** 去向 → 装饰。 */
export declare function decorate(ink: Ink, compiled: Compiled, layout: Layout, reveal?: Reveal | null, places?: Places | null, seat?: Seat | null): Placed<Decoration>[];
export declare const hasMath: (spans: readonly Span[]) => boolean;
/** 屏上的位置 ↔ 原文第几个字：成品和编辑面共用。layout = 现在照什么尺寸排的。 */
export declare function geometry(view: EditorView, layout: () => Layout): Pick<FinishedPage, "top" | "offsetAt" | "reveal"> & {
    lineTop(offset: number): number;
};
/** 把一页画进 host。等公式引擎的这一下里要是用不着了（stale），什么都不画，返回 null。 */
export declare function renderFinished(host: HTMLElement, source: string, deps: ViewDeps, layout: Layout, stale: () => boolean): Promise<FinishedPage | null>;
