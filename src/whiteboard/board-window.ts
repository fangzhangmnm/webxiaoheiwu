// 白板的窗口：工具条、快捷键、把整块板画成图。画板本身是引擎 @internal/whiteboard（源在 ScratchPad 仓）。created 2026-12-26 by Claude Code（会话 wxhw-kb5）
//   只碰 index.html 的 #board 那一块；字节从哪来、存到哪去不归它管（desk.ts）。开一次建一个引擎，收掉连同里面的东西一起收掉。
//   画布无限，窗口只管看哪里：存出去的图是画过的范围，和窗口多大、看着哪儿没关系（仓主 2026-12-26 同意）。
//   窗口里跟着界面的明暗；存出去的图一律白底黑墨（.board-sheet 的颜色，styles.css）。
import { Whiteboard, WhiteboardFormatError, type Html2CanvasLike, type KatexLike, type ToolName } from "@internal/whiteboard";

export interface BoardWindowDeps {
  root: HTMLElement;
  /** 板上变了一样东西（一笔、一块字、撤销……）。 */
  changed(): void;
  /** 人说画完了（「完成」、Esc）。 */
  done(): void;
  katex(): Promise<KatexLike>;
  html2canvas(): Promise<Html2CanvasLike>;
  /** 公式、文字块要用的库没取到。 */
  failed(error: unknown): void;
  textPlaceholder: string;
  /** 键盘现在盖住窗口底下多高（px）。变了就叫 relayout。 */
  covered(): number;
  /** 这台设备记着的：手指写不写、笔多粗。 */
  settings: { finger: boolean; width: number };
  remember(settings: { finger: boolean; width: number }): void;
}
export interface BoardWindow {
  /** 换成这一份（null = 空白的）。读不了 = false，眼前的不动。 */
  load(deck: Uint8Array | null): boolean;
  take(): Uint8Array;
  empty(): boolean;
  /** 正在写的一笔、开着的文字框收完整。 */
  settle(): void;
  freeze(on: boolean): void;
  /** 照现在的样子画成一张图。skipped = 有几块文字没画上。 */
  picture(): Promise<{ png: Uint8Array; ratio: number; skipped: number }>;
  refreshTheme(): void;
  /** 键盘露了、收了：正在打字的框别被盖住。 */
  relayout(): void;
  close(): void;
}

const RATIO = 2, PADDING = 16, MAX_PIXELS = 4096, BLANK = { width: 320, height: 160 };
const KEYS: Record<string, ToolName> = { p: "pen", e: "eraser", s: "select", t: "text", h: "hand" };   // 同 ScratchPad

export function openBoardWindow(d: BoardWindowDeps): BoardWindow {
  const { root } = d, doc = root.ownerDocument, host = root.querySelector<HTMLElement>(".board-host")!, off = new AbortController(), { signal } = off;
  const all = (sel: string): HTMLButtonElement[] => [...root.querySelectorAll<HTMLButtonElement>(sel)];
  const act = (name: string): HTMLButtonElement => root.querySelector<HTMLButtonElement>(`[data-act="${name}"]`)!;
  const press = (list: HTMLButtonElement[], on: (b: HTMLButtonElement) => boolean): void => { for (const b of list) b.setAttribute("aria-pressed", String(on(b))); };
  let frozen = false, katex: KatexLike | null = null;
  const settings = { ...d.settings };

  const wb = new Whiteboard(host, {
    textPlaceholder: d.textPlaceholder,
    onChange: () => d.changed(), onHistoryChange: look, onSelectionChange: look,
    onToolChange: (tool) => { if (tool === "text") void formulas(); look(); },
  });
  /** 公式排好的样子要 KaTeX：有文字块、拿起文字工具时才取。取不到照原文显示。 */
  async function formulas(): Promise<void> {
    if (katex) return;
    try { katex = await d.katex(); if (!signal.aborted) wb.provide({ katex }); } catch (e) { d.failed(e); }
  }
  function look(): void {
    const s = wb.settings;
    press(all("[data-tool]"), (b) => b.dataset.tool === s.tool);
    press(all("[data-color]"), (b) => b.dataset.color === s.color);
    press(all("[data-width]"), (b) => Number(b.dataset.width) === s.width);
    act("finger").setAttribute("aria-pressed", String(s.singleFingerDraw));
    act("undo").disabled = !wb.canUndo(); act("redo").disabled = !wb.canRedo();
    act("copy").disabled = act("delete").disabled = !wb.selectionCount;
  }
  /** 换颜色、换粗细 = 接着要写：手上是橡皮、平移、套索时顺手换回笔；文字也有颜色，留着。 */
  const ink = (patch: { color?: string; width?: number }): void => { const { tool } = wb.settings; wb.configure({ ...patch, ...(tool === "pen" || (tool === "text" && patch.color) ? {} : { tool: "pen" }) }); look(); };
  const DO: Record<string, () => void> = {
    done: () => d.done(), undo: () => wb.undo(), redo: () => wb.redo(), copy: () => wb.duplicateSelection(), delete: () => wb.deleteSelection(), fit: () => wb.fitView(),
    finger: () => { settings.finger = !settings.finger; wb.configure({ singleFingerDraw: settings.finger }); d.remember({ ...settings }); look(); },
  };
  root.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>(".board-bar button");
    if (!b || (frozen && b.dataset.act !== "done")) return;
    if (b.dataset.act) DO[b.dataset.act]?.();
    else if (b.dataset.tool) wb.configure({ tool: b.dataset.tool as ToolName });
    else if (b.dataset.color) ink({ color: b.dataset.color });
    else if (b.dataset.width) { settings.width = Number(b.dataset.width); ink({ width: settings.width }); d.remember({ ...settings }); }
  }, { signal });
  // 板开着，底下的正文、翻页、侧栏一律不认键；存盘（Ctrl+S）照旧归 app。文字框里的键归文字框和输入法
  doc.addEventListener("keydown", (e) => {
    const at = e.target as Element, writing = at.matches("textarea, input");
    if (!root.contains(at) && at !== doc.body && at !== doc.documentElement) return;   // 上面还开着别的窗
    const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    if (writing || (mod && key === "s")) return;
    e.stopPropagation();
    const run = (what: () => void): void => { e.preventDefault(); if (!frozen) what(); };
    if (key === "escape") { e.preventDefault(); if (wb.selectionCount) wb.clearSelection(); else d.done(); }
    else if (mod && key === "z") run(() => (e.shiftKey ? wb.redo() : wb.undo()));
    else if (mod && key === "y") run(() => wb.redo());
    else if (mod && key === "d") run(() => wb.duplicateSelection());
    else if (mod || e.altKey) return;
    else if (e.code === "Space") run(() => wb.configure({ temporaryPan: true }));
    else if (key === "delete" || key === "backspace") run(() => wb.deleteSelection());
    else if (KEYS[key]) run(() => wb.configure({ tool: KEYS[key]! }));
    else if (key === "0") run(() => wb.fitView());
    else if (key === "=" || key === "+") run(() => wb.zoomBy(1.2));
    else if (key === "-" || key === "_") run(() => wb.zoomBy(1 / 1.2));
  }, { signal, capture: true });
  const free = (): void => { wb.configure({ temporaryPan: false }); };
  doc.addEventListener("keyup", (e) => { if (e.code === "Space") free(); }, { signal, capture: true });
  const win = doc.defaultView!;
  win.addEventListener("resize", () => { wb.resize(); relayout(); }, { signal });
  win.visualViewport?.addEventListener("resize", () => { wb.resize(); relayout(); }, { signal });
  /** 打字的框落在键盘底下：整块画板往上让，框收了就放回来。 */
  function relayout(): void {
    host.style.transform = "";
    const box = (doc.activeElement as HTMLElement | null)?.closest(".board-host textarea")?.getBoundingClientRect();
    if (!box) return;
    const over = Math.min(box.bottom + 16 - (win.innerHeight - d.covered()), box.top - host.getBoundingClientRect().top - 8);   // 框比剩下的地方还高：露开头
    if (over > 0) host.style.transform = `translateY(${-Math.round(over)}px)`;
  }
  host.addEventListener("focusin", relayout, { signal }); host.addEventListener("focusout", () => setTimeout(relayout, 0), { signal });
  win.addEventListener("blur", () => { free(); wb.cancelAllPointers(); }, { signal });

  wb.configure({ tool: "pen", color: "ink", width: settings.width, singleFingerDraw: settings.finger });
  root.classList.remove("hidden"); wb.resize(); look();
  root.focus({ preventScroll: true });

  return {
    load(deck) {
      try { wb.load(deck); } catch (e) { if (e instanceof WhiteboardFormatError) return false; throw e; }
      wb.fitView(); look();
      if (wb.itemCounts.texts) void formulas();
      return true;
    },
    take: () => wb.save(),
    empty: () => { const { strokes, texts } = wb.itemCounts; return !strokes && !texts; },
    settle() { wb.cancelAllPointers(); (doc.activeElement as HTMLElement | null)?.closest(".board-host textarea")?.dispatchEvent(new FocusEvent("blur")); },
    freeze(on) { frozen = on; host.inert = on; if (on) wb.cancelAllPointers(); },
    async picture() {
      const deck = wb.save(), { texts } = wb.itemCounts, sheet = doc.createElement("div");
      sheet.className = "board-sheet"; doc.body.append(sheet);   // 另开一张看不见的纸来画：颜色固定，不看界面的明暗
      const paper = new Whiteboard(sheet);
      try {
        if (texts) {
          await formulas();
          const html2canvas = await d.html2canvas().catch((e: unknown) => { d.failed(e); return null; });
          paper.provide({ katex, html2canvas });
          paper.load(deck); await doc.fonts.ready;   // 公式的字体到了，框才量得准
        }
        paper.load(deck);
        const drawn = await paper.renderImage({ region: "all", pixelRatio: RATIO, padding: PADDING, maxSize: MAX_PIXELS }), canvas = drawn?.canvas ?? blank(doc);
        const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
        if (!blob) throw new Error(`canvas ${canvas.width}x${canvas.height} gave no PNG`);
        return { png: new Uint8Array(await blob.arrayBuffer()), ratio: drawn ? canvas.width / drawn.width : RATIO, skipped: drawn?.textsSkipped ?? 0 };
      } finally { paper.dispose(); sheet.remove(); }
    },
    refreshTheme: () => wb.refreshTheme(), relayout,
    close() { off.abort(); wb.dispose(); host.inert = false; host.style.transform = ""; root.classList.add("hidden"); },
  };
}
/** 擦空了的白板也留一张看得见、点得到的白纸。 */
function blank(doc: Document): HTMLCanvasElement {
  const canvas = doc.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.width = BLANK.width * RATIO; canvas.height = BLANK.height * RATIO; c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}
