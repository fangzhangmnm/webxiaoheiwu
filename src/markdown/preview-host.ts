// 在 Markdown 的原文里写公式：光标落在哪条公式里，就在候选条那一带把它画出来；离开就收。created 2026-12-24 by Claude Code（会话 wxhw-md6；工单 ai-docs/workorders/markdown-epoch.md 第 6 刀）
//   这里（主包）只管什么时候看一眼、什么时候取包、什么时候收。哪条公式、怎么画在 math-preview.ts（用到才取的那个包）。
//   · 只看不碰：正文框的字、选区、排版都不动。
//   · 不进打字的那一路：改字、挪光标都只是重新计时，停下 SETTLE_MS 才看。
//   · 光标附近没有 $ \( \[ 就不取包；纯文本页、锁着的成品、小窗里根本不看。
//   · 不在写了（换页、锁上、焦点走了）= 当场收，连 DOM 和记着的原文一起。
import { loadKatex, loadView } from "./packages.ts";
import type { MathPreview } from "./math-preview.ts";

export interface SourcePreviewDeps {
  /** 预览画在这里（住 body 层，不在纸里）。 */
  root: HTMLElement;
  editor: HTMLTextAreaElement;
  /** 正在写哪一页的 Markdown 原文（换一页就换一个字符串）；没在写、看的不是原文 = null。 */
  writing(): string | null;
  /** 预览的上沿最高到视口的哪条水平线。 */
  ceiling(): number;
  mathError(why: string): string;
  /** 露出来了、长高了：现在多高（px）。 */
  onGrown(height: number): void;
  onFailed(error: unknown): void;
}
export interface SourcePreview {
  /** 会改变「在不在写原文」的地方叫一次。随便多叫。 */
  sync(): void;
  /** 露着的预览的上沿（视口坐标）；没露 = null。 */
  top(): number | null;
}

const SETTLE_MS = 60;
/** 矮过这个就不如不露。 */
const MIN_ROOM = 34;

export function createSourcePreview(d: SourcePreviewDeps): SourcePreview {
  const doc = d.root.ownerDocument;
  let preview: MathPreview | null = null, loading = false, failed = false;
  let page: string | null = null, timer: ReturnType<typeof setTimeout> | null = null;

  /** 底边由样式定（避开候选条、话筒、软键盘、逐段的框），高度是剩下的：最多占一半，地方小就用满。 */
  function room(): number {
    const free = window.innerHeight - parseFloat(getComputedStyle(d.root).bottom) - d.ceiling();
    const most = Math.min(free, Math.max(72, free / 2));
    return most < MIN_ROOM ? 0 : most;
  }
  async function load(): Promise<void> {
    loading = true;
    try {
      const [view, math] = await Promise.all([loadView(), loadKatex()]);
      preview = view.createMathPreview(d.root, { math, mathError: d.mathError, room, onGrown: d.onGrown });
      later();
    } catch (e) { failed = true; d.onFailed(e); }   // 这一次写作里不再试；离开正文再回来才试
    finally { loading = false; }
  }
  function look(): void {
    timer = null;
    if (page == null) return;
    const text = d.editor.value, start = d.editor.selectionStart ?? 0, end = d.editor.selectionEnd ?? start;
    // 公式里没有空行：从上一个空行看到光标就够了
    if (!/\$|\\[([]/.test(text.slice(Math.max(0, text.lastIndexOf("\n\n", start - 1)), end))) { preview?.hide(); return; }
    if (preview) preview.update(text, start, end);
    else if (!loading && !failed) void load();
  }
  function later(): void {
    if (page == null) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(look, SETTLE_MS);
  }
  function sync(): void {
    const now = d.writing();
    if (now !== page) {
      page = now;
      if (timer) { clearTimeout(timer); timer = null; }
      preview?.forget();
      if (now == null) failed = false;
    }
    later();
  }
  d.editor.addEventListener("input", later);
  // 逐段的框把光标写回正文是在抬键、点完的时候，所以这两下也看
  for (const type of ["selectionchange", "keyup", "pointerup"]) doc.addEventListener(type, later);
  doc.addEventListener("focusin", sync);
  doc.addEventListener("focusout", () => { setTimeout(sync, 0); });   // 这时 activeElement 还没换，下一拍再看
  window.addEventListener("resize", later);
  return { sync, top: () => (d.root.hidden ? null : d.root.getBoundingClientRect().top) };
}
