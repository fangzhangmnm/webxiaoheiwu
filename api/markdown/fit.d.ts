/** CodeMirror 的 EditorView 里用到的两样。 */
interface Page {
    readonly contentDOM: HTMLElement;
    requestMeasure(request?: {
        key?: unknown;
        read(view: Page): void;
        write?(measured: void, view: Page): void;
    }): void;
}
/** node = 装着 KaTeX 的那一层（.md-math-block、.md-math、.formula-field）。返回缩到几成；放得下、不是排好的公式 = 1。要在页面里才量得准。
 *  每次从原来的大小算起，同一条公式在成品里和正在改的时候才一样大。字小了宽度有零头，不严格按比例：缩一次再量一次。 */
export declare function fitMath(node: HTMLElement): number;
/** 一页里所有画好的公式：刚画上、纸变宽变窄、字体到了，各对一遍。排在 CodeMirror 的量尺周期里，上屏之前就缩好。 */
export declare class Fitter {
    private readonly held;
    private readonly due;
    private readonly watch;
    private view;
    attach(view: Page): void;
    add(node: HTMLElement): void;
    private readonly all;
    private ask;
    private readonly request;
    destroy(): void;
}
export {};
