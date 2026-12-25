// 锁着的 Markdown 页：什么时候换上成品、什么时候换回原文。成品怎么画在 view.ts（单独的包）。created 2026-12-24 by Claude Code（会话 wxhw-md5）
//   · 真相照旧只有正文框的字（editor.value）；成品是照它画出来的，不收输入、不往回写一个字。
//   · 两个包（画法 + CodeMirror；KaTeX）都是要用才取：纯文本页、开机、没锁的页一个都不取。它们随离线壳预缓存，断网也有。
//   · 成品显示时正文框还在，只是看不见、不占高度（宽度留着：稿纸的几何、小窗的宽都量它）。
//   · 收掉成品 = 连 DOM 带里面的字一起收掉（加密的书锁上之后，页上不许还留着明文）。
//   · 取不到包 → 照原文显示，说一句；换一页或重新锁一次再试。
import { loadClassicScript } from "../load-script.ts";
import type { FinishedPage, Layout, MathEngine, PageImage, renderFinished, ViewDeps } from "./view.ts";

type ViewModule = { renderFinished: typeof renderFinished };

export interface LockedMarkdownDeps {
  /** 成品画在这里（正文框的兄弟）。 */
  host: HTMLElement;
  editor: HTMLTextAreaElement;
  /** 现在该显示成品的那一页：id = 是不是同一页，version = 书重新读过（字没变、图可能变了）就换一个。这会儿不该显示成品 = null。 */
  page(): { id: string; version: unknown } | null;
  /** 原文里的图地址 → 图。地址是临时造的（blob:）就经 own 登记，成品收掉时一起回收。 */
  image(src: string, own: (url: string) => string): PageImage;
  brokenImage: ViewDeps["brokenImage"];
  mathError: ViewDeps["mathError"];
  /** 纸在哪滚；它上沿那条看得见的线（顶栏之下）在视口的哪里。 */
  scroller(): HTMLElement;
  /** 现在的行高、字号、对不对行。变了就重画（停在读到的那一行）。 */
  layout(): Layout;
  /** 正文框里第 offset 个字那一行的上沿，相对框上沿。 */
  rowTop(offset: number): number;
  /** 换了显示方式：纸面上的件重排。 */
  onSwitched(): void;
  onFailed(what: "view" | "math", error: unknown): void;
}
export interface LockedMarkdown {
  /** 照现在的状态对一遍：该换上换上，该收掉收掉，没变就什么都不做。随便多叫。 */
  sync(): void;
  shown(): boolean;
  focus(options?: FocusOptions): void;
}

const KATEX_DIR = "./vendor/katex/";
const katex = (): MathEngine | undefined => (globalThis as unknown as { katex?: MathEngine }).katex;
/** KaTeX：脚本 + 样式。样式没到公式会散架，两样都到才算到。 */
async function loadKatex(): Promise<MathEngine> {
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
function loadView(): Promise<ViewModule> {
  viewModule ??= (async (): Promise<ViewModule> => {
    const name = document.querySelector<HTMLMetaElement>('meta[name="markdown-view"]')?.content;
    if (!name) throw new Error("markdown-view meta missing");
    const url = new URL(name, document.baseURI);
    if (failures) url.searchParams.set("try", String(failures));   // 取失败过的模块地址，浏览器在这一次打开里不会再去取：换个查询串才是真的再试（离线壳认地址不看查询串）
    return await import(url.href) as ViewModule;
  })().catch((e: unknown) => { viewModule = null; failures++; throw e; });
  return viewModule;
}

export function createLockedMarkdown(d: LockedMarkdownDeps): LockedMarkdown {
  let finished: FinishedPage | null = null;
  /** 画着的 / 正在画的 / 画失败了的是哪一页的哪一版字，照什么尺寸排的。 */
  let target: { id: string; version: unknown; text: string; layout: string } | null = null;
  let turn = 0, urls: string[] = [];
  const mode = (name: "" | "pending" | "finished"): void => { document.body.classList.toggle("md-pending", name === "pending"); document.body.classList.toggle("md-finished", name === "finished"); d.host.hidden = name !== "finished"; };

  /** 顶栏之下第一条看得见的水平线。 */
  function topLine(): number { const s = d.scroller(); return s.getBoundingClientRect().top + (parseFloat(getComputedStyle(s).scrollPaddingTop) || 0); }
  /** 现在读到原文的第几个字；还在页的开头（正文的上沿就在看得见的地方）= null，不用对。 */
  function reading(): number | null {
    const y = topLine();
    if (finished) return finished.top() >= y ? null : finished.offsetAt(y + 1);
    const top = d.editor.getBoundingClientRect().top;
    if (top >= y) return null;
    let lo = 0, hi = d.editor.value.length;   // 最后一个「所在行的上沿不低于这条线」的字
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (top + d.rowTop(mid) <= y + 1) lo = mid; else hi = mid - 1; }
    // 收到的是那一行的末尾：退到那一行的开头
    const row = d.rowTop(lo); let a = 0, b = lo;
    while (a < b) { const mid = (a + b) >> 1; if (d.rowTop(mid) >= row) b = mid; else a = mid + 1; }
    return a;
  }
  function drop(): void { finished?.destroy(); finished = null; for (const u of urls.splice(0)) URL.revokeObjectURL(u); }

  function hide(): void {
    turn++; target = null;
    if (!finished) { mode(""); return; }
    const at = reading();
    drop(); mode(""); d.onSwitched();
    if (at != null) d.scroller().scrollTop += d.editor.getBoundingClientRect().top + d.rowTop(at) - topLine();
  }
  async function show(next: NonNullable<typeof target>): Promise<void> {
    const mine = ++turn, stale = (): boolean => mine !== turn;
    if (target?.id !== next.id) drop();   // 换了一页：上一页的字别留在新的章节名底下。同一页的字变了：旧的留到新的画好
    target = next;
    if (!finished) mode("pending");
    const own: string[] = [];
    try {
      const view = await loadView();
      if (stale()) return;
      const holder = document.createElement("div");   // 先画在自己的盒子里：旧的那一份这时还显示着
      const drawn = await view.renderFinished(holder, next.text, {
        loadMath: () => loadKatex().catch((e: unknown) => { d.onFailed("math", e); return null; }),
        image: (src) => d.image(src, (url) => { own.push(url); return url; }),
        brokenImage: d.brokenImage, mathError: d.mathError,
      }, d.layout(), stale);
      if (!drawn) { for (const u of own) URL.revokeObjectURL(u); return; }
      const at = reading();
      drop();
      finished = drawn; urls = own;
      d.host.replaceChildren(holder); mode("finished"); d.onSwitched();
      if (at != null) await drawn.reveal(at, topLine(), d.scroller());
    } catch (e) {
      for (const u of own) URL.revokeObjectURL(u);
      if (stale()) return;
      drop(); mode(""); d.onSwitched();
      d.onFailed("view", e);
    }
  }
  return {
    sync: () => {
      const page = d.page();
      if (page == null) { if (target || finished) hide(); return; }
      const text = d.editor.value, layout = JSON.stringify(d.layout());
      if (target?.id !== page.id || target.version !== page.version || target.text !== text || target.layout !== layout) void show({ ...page, text, layout });
    },
    shown: () => !!finished && !d.host.hidden,
    focus: (options) => finished?.focus(options),
  };
}
