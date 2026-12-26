import type { MathEngine } from "./math-render.ts";
export type ViewModule = typeof import("./bundle.ts");
/** KaTeX：脚本 + 样式。样式没到公式会散架，两样都到才算到。 */
export declare function loadKatex(): Promise<MathEngine>;
/** 画法那个包：<meta name="markdown-view">。 */
export declare const loadView: () => Promise<typeof import("./bundle.ts")>;
