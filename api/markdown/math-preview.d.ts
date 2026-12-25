import { type Compiled } from "./compile.ts";
import { type MathHere } from "./math-at.ts";
import { type MathEngine } from "./math-render.ts";
export interface MathPreviewDeps {
    math: MathEngine;
    /** 公式写错了：KaTeX 的说明 → 给人看的一句。 */
    mathError(why: string): string;
    /** 这一块最高能到多少（px）。放不下 = 0，不画。 */
    room(): number;
    /** 露出来了、长高了：现在多高（px）。别让它盖住光标那一行。 */
    onGrown(height: number): void;
}
export interface MathPreview {
    /** 照现在的字和选区对一遍：在公式里就画，不在就收。返回在哪条公式里。编译好的有就给，没有就自己编。 */
    update(text: string, start: number, end: number, ready?: Compiled): MathHere | null;
    /** 收起来，连 DOM 一起。编译过的结果留着：光标只是走出了公式。 */
    hide(): void;
    /** 收起来，记着的原文也忘掉：换页、锁上、离开正文。 */
    forget(): void;
}
export declare function createMathPreview(root: HTMLElement, d: MathPreviewDeps): MathPreview;
