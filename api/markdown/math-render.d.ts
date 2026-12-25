/** KaTeX 用到的那一个口。 */
export interface MathEngine {
    render(tex: string, into: HTMLElement, options: Record<string, unknown>): void;
}
/** 画进 into。画得出 = null；画不出 = KaTeX 的说明（into 里剩下什么不作数）。 */
export declare function drawMath(math: MathEngine, tex: string, display: boolean, into: HTMLElement): string | null;
