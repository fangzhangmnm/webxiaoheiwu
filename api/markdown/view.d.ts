/** KaTeX 用到的那一个口。 */
export interface MathEngine {
    render(tex: string, into: HTMLElement, options: Record<string, unknown>): void;
}
/** 图从哪来：url = 直接给 <img> 用的地址；note = 画不出来，照这句话说（external = 外站的图，不取，地址留着让人自己点）。 */
export type PageImage = {
    kind: "image";
    url: string;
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
/** 排版照着的尺寸（CSS px）。rows = 上下对行开着：字的基线和写字线在一行里的位置；null = 各块按自己的高度排。 */
export interface Layout {
    lineHeight: number;
    font: number;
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
/** 把一页画进 host。等公式引擎的这一下里要是用不着了（stale），什么都不画，返回 null。 */
export declare function renderFinished(host: HTMLElement, source: string, deps: ViewDeps, layout: Layout, stale: () => boolean): Promise<FinishedPage | null>;
