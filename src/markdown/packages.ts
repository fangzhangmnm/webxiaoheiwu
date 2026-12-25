// Markdown 用到才取的两个包：画法（dist/markdown-view-<hash>.mjs）和 KaTeX。成品（view-host.ts）和源码旁边的预览（preview-host.ts）共用。created 2026-12-24 by Claude Code（会话 wxhw-md6，从 view-host.ts 搬出来）
//   两个包都随离线壳预缓存，断网也有。取不到就抛，说什么由调用方定；下一次叫会真的再取。
import { loadClassicScript } from "../load-script.ts";
import type { MathEngine } from "./math-render.ts";
import type { createMathPreview, renderFinished } from "./view.ts";

export interface ViewModule { renderFinished: typeof renderFinished; createMathPreview: typeof createMathPreview }

const KATEX_DIR = "./vendor/katex/";
const katex = (): MathEngine | undefined => (globalThis as unknown as { katex?: MathEngine }).katex;
/** KaTeX：脚本 + 样式。样式没到公式会散架，两样都到才算到。 */
export async function loadKatex(): Promise<MathEngine> {
  const id = "katexStyle";
  const style = document.getElementById(id) ? Promise.resolve() : new Promise<void>((done, fail) => {
    const link = document.createElement("link");
    link.id = id; link.rel = "stylesheet"; link.href = `${KATEX_DIR}katex.min.css`;
    link.onload = () => done();
    link.onerror = () => { link.remove(); fail(new Error("stylesheet failed to load: katex.min.css")); };
    document.head.append(link);
  });
  await Promise.all([style, loadClassicScript(`${KATEX_DIR}katex.min.js`, () => !!katex())]);
  return katex()!;
}
let viewModule: Promise<ViewModule> | null = null, failures = 0;
/** 画法那个包：文件名带内容 hash，由 build.sh 写进 index.html 的 <meta name="markdown-view">。 */
export function loadView(): Promise<ViewModule> {
  viewModule ??= (async (): Promise<ViewModule> => {
    const name = document.querySelector<HTMLMetaElement>('meta[name="markdown-view"]')?.content;
    if (!name) throw new Error("markdown-view meta missing");
    const url = new URL(name, document.baseURI);
    if (failures) url.searchParams.set("try", String(failures));   // 取失败过的模块地址，浏览器在这一次打开里不会再去取：换个查询串才是真的再试（离线壳认地址不看查询串）
    return await import(url.href) as ViewModule;
  })().catch((e: unknown) => { viewModule = null; failures++; throw e; });
  return viewModule;
}
