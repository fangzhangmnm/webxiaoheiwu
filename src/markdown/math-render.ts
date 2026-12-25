// 公式怎么交给 KaTeX：成品（view.ts）和源码旁边的预览（math-preview.ts）用同一份，所以两边画出来的、判成写错的都一样。created 2026-12-24 by Claude Code（会话 wxhw-md6）
//   只在 dist/markdown-view-<hash>.mjs 那个包里；主包只准 import type。

/** KaTeX 用到的那一个口。 */
export interface MathEngine { render(tex: string, into: HTMLElement, options: Record<string, unknown>): void }

/** 画进 into。画得出 = null；画不出 = KaTeX 的说明（into 里剩下什么不作数）。 */
export function drawMath(math: MathEngine, tex: string, display: boolean, into: HTMLElement): string | null {
  try {
    // strict 关掉 = 公式里写中文不算错；trust 关掉 = \href、\includegraphics 这类不生效
    math.render(tex, into, { displayMode: display, throwOnError: true, strict: false, trust: false, maxSize: 40, maxExpand: 1000 });
    return null;
  } catch (e) {
    return (e instanceof Error ? e.message : String(e)).replace(/^KaTeX parse error:\s*/, "");
  }
}
