import type { MathEngine } from "./math-render.ts";
import type { createMathPreview, renderFinished } from "./view.ts";
export interface ViewModule {
    renderFinished: typeof renderFinished;
    createMathPreview: typeof createMathPreview;
}
/** KaTeX：脚本 + 样式。样式没到公式会散架，两样都到才算到。 */
export declare function loadKatex(): Promise<MathEngine>;
/** 画法那个包：文件名带内容 hash，由 build.sh 写进 index.html 的 <meta name="markdown-view">。 */
export declare function loadView(): Promise<ViewModule>;
