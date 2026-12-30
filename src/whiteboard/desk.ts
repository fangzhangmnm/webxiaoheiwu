// 正文里的白板（工单 pictures-2）：开一块、随画随存、画完换图。画板在 board-window.ts（用到才取的包），存成什么样在 board-file.ts。created 2026-12-26 by Claude Code（会话 wxhw-kb5）
//   仓主 2026-12-26 同意的：笔迹随画随存；图在退出时画一次；原稿和图在同一个文件里。白板 = 这一页文件夹里的一张图（白板1.png），目录、改名、搬家、导出都照图来。
//   · 落第一笔的时候才进书：存一张空图带着原稿，地址写在光标处。之后每改一下只标脏，书落盘之前（ProjectMode 的 pendingPages）把原稿换进去；图不动，文件里记着「图还没画」。
//   · 点「完成」、切到后台、闲下来：照原稿重画图。
//   · 板开着的时候书被换成云端的新版：板上没有没存的 = 跟着换；有 = 先看书里那一份是不是还是我们上次存的，不是就另存成新的一块，两边都留着。
import type { Field } from "../input/field.ts";
import { deviceKvGet, deviceKvSet } from "../device-kv.ts";
import { reportError } from "../error-badge.ts";
import type { FigureDesk } from "../figure-desk.ts";
import { t } from "../i18n/index.ts";
import { lazyModule, loadClassicScript } from "../load-script.ts";
import { loadKatex } from "../markdown/packages.ts";
import type { ProjectMode } from "../project/mode.ts";
import { nodeDisplayName } from "../project/naming.ts";
import { openConfirmSheet } from "../sheets.ts";
import type { Html2CanvasLike, KatexLike } from "@internal/whiteboard";
import { BLANK_PNG, readBoard, writeBoard } from "./board-file.ts";
import type { BoardWindow } from "./board-window.ts";

export interface BoardDeskDeps {
  root: HTMLElement;
  project: ProjectMode;
  figures: FigureDesk;
  body(): Field | null;
  focusBody(): void;
  setStatus(text: string, opts?: { error?: boolean }): void;
  /** 键盘盖住窗口底下多高（px）。 */
  covered(): number;
  /** 画好了一张图：它要是封面，封面跟着换。 */
  redrawn(path: string): void;
}
interface Open {
  book: string | null;
  /** 书里哪一页；还没落第一笔 = null。 */
  path: string | null;
  /** 书里现在存着的原稿 = 我们上次读到、写进去的那一份。 */
  deck: Uint8Array | null;
  dirty: boolean;
  /** 书里那张图是照 deck 画的。 */
  drawn: boolean;
  /** 这一次打开才进书的。 */
  born: boolean;
}
const KV_FINGER = "boardFinger", KV_WIDTH = "boardWidth", WIDTH = 2.5;
const same = (a: Uint8Array, b: Uint8Array): boolean => a === b || (a.length === b.length && a.every((x, i) => x === b[i]));
const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** 画板那个包：<meta name="whiteboard">。 */
const loadWindow = lazyModule<typeof import("./bundle.ts")>("whiteboard");
const html2canvasNow = (): Html2CanvasLike | undefined => (globalThis as unknown as { html2canvas?: Html2CanvasLike }).html2canvas;
async function loadHtml2Canvas(): Promise<Html2CanvasLike> { await loadClassicScript("./vendor/html2canvas/html2canvas.min.js", () => !!html2canvasNow()); return html2canvasNow()!; }

export function createBoardDesk(d: BoardDeskDeps) {
  const { project } = d;
  let open: Open | null = null, win: BoardWindow | null = null, opening = false, closing = false;
  const book = (): string | null => (project.active() && !project.locked() ? project.name() ?? project.displayName() : null);
  const stored = (path: string): Uint8Array | null => project.session()?.bytesOf(path) ?? null;

  /** path = null：在光标处开一块新的。 */
  async function show(path: string | null): Promise<void> {
    if (open || opening) return;
    if (!project.canEdit()) { d.setStatus(t("edge.lockedHint"), { error: true }); return; }
    if (!path && !(d.figures.takes() && d.body())) { d.setStatus(t("fig.notHere"), { error: true }); return; }
    const from = book(), page = project.current();
    opening = true;
    try {
      const { openBoardWindow } = await loadWindow(), png = path ? stored(path) : null, board = png && readBoard(png);
      if (book() !== from || project.current() !== page || !project.canEdit() || (path && !board)) return;   // 取包的这一会儿里换了页、锁上了
      const w = openBoardWindow({
        root: d.root, changed, done: () => { void done(); }, katex: async () => await loadKatex() as unknown as KatexLike, html2canvas: loadHtml2Canvas,
        failed: (e) => { reportError(e, "log"); d.setStatus(t("board.libFailed", { e: errText(e) }), { error: true }); }, textPlaceholder: t("board.textPlaceholder"), covered: d.covered,
        settings: { finger: deviceKvGet(KV_FINGER) === "1", width: Number(deviceKvGet(KV_WIDTH)) || WIDTH },
        remember: ({ finger, width }) => { deviceKvSet(KV_FINGER, finger ? "1" : null); deviceKvSet(KV_WIDTH, String(width)); },
      });
      if (!w.load(board?.deck ?? null)) { w.close(); d.setStatus(t("board.unreadable"), { error: true }); return; }
      win = w; open = { book: from, path, deck: board?.deck ?? null, dirty: false, drawn: board?.drawn ?? false, born: false };
    } catch (e) { reportError(e, "log"); d.setStatus(t("board.failed", { e: errText(e) }), { error: true }); }
    finally { opening = false; }
  }
  function changed(): void {
    if (!open || !win) return;
    open.dirty = true;
    if (open.path) project.noteExternalEdit(); else enter();
  }
  /** 进书：存进这一页的文件夹，地址写在光标处。站的地方放不进正文（从图片页开的）→ 加在它旁边。 */
  function enter(): void {
    const o = open!, deck = win!.take(), bytes = writeBoard(BLANK_PNG, { deck, drawn: false }), item = { name: null, ext: "png", bytes, auto: "board.autoName" as const };
    o.dirty = false;   // 下面会让书先落一次框里的字，别又绕回来
    const path = d.figures.takes() && d.body() ? d.figures.place([item])?.[0]?.path : project.addImagePages([{ name: `${t("board.autoName", { n: 1 })}.png`, bytes }], { as: "sibling" }) ? project.lastAdded()[0] : undefined;
    if (!path) { o.dirty = true; return; }
    o.path = path; o.deck = deck; o.drawn = false; o.born = true;
  }
  /** 板上没存的原稿换进书里。书落盘之前叫（同步）。 */
  function flush(): void {
    const o = open;
    if (!o?.dirty || !win || !project.canEdit() || book() !== o.book) return;
    if (!o.path) { enter(); return; }
    const png = stored(o.path), there = png && readBoard(png);
    if (!png || !there || !same(there.deck, o.deck!)) {   // 书里已经不是我们上次存的那一份：不盖，另存一块
      o.path = null; enter();
      if (o.path) d.setStatus(t("board.diverged", { name: nodeDisplayName(o.path) }), { error: true });
      return;
    }
    const deck = win.take();
    if (project.putImage(o.path, writeBoard(png, { deck, drawn: false }), { quiet: true })) { o.dirty = false; o.deck = deck; o.drawn = false; }
  }
  /** 照原稿重画图，换进书里。画的这一会儿里又改了 = 这一次不算，下次再画。 */
  async function draw(): Promise<void> {
    const o = open;
    if (!o?.path || o.drawn || !win) return;
    const deck = o.deck!, { png, ratio, skipped } = await win.picture(), path = o.path;
    if (open !== o || o.dirty || o.deck !== deck || !project.canEdit()) return;
    if (!project.putImage(path, writeBoard(png, { deck, drawn: true, ratio }))) return;
    o.drawn = true; d.redrawn(path);
    if (skipped) d.setStatus(t("board.skipped", { n: skipped }), { error: true });
  }
  const redraw = (): Promise<void> => draw().catch((e: unknown) => { reportError(e, "log"); d.setStatus(t("board.drawFailed", { e: errText(e) }), { error: true }); });

  async function done(): Promise<void> {
    if (closing || !open || !win) return;
    closing = true;
    try {
      win.settle(); win.freeze(true); flush();   // 图要画一会儿：这时候不再收笔
      if (open?.dirty && !(await openConfirmSheet(t("board.stuckTitle"), t("board.stuckMsg"), { okLabel: t("board.stuckOk") }))) return;   // 书现在写不进去（云端的新版正在换进来、锁上了）
      if (open?.born && open.path && win.empty()) forget(open.path); else await redraw();
      shut(); d.focusBody();
    } finally { closing = false; sync(); }
  }
  /** 刚开的一块，最后什么都没留下：正文里那一截和这张图都拿掉。 */
  function forget(path: string): void {
    const field = d.body(), link = d.figures.link(path), text = field?.slice(0, Number.MAX_SAFE_INTEGER) ?? "", at = text.lastIndexOf(link);
    if (field && at >= 0) field.replace(at, at + link.length, "");
    if (project.discardPage(path)) { const { to } = project.lastDiscarded()[0] ?? {}; if (to) project.purgePage(to); }
  }
  function shut(): void { win?.close(); win = null; open = null; }

  /** 书、页、锁变了：对一遍。 */
  function sync(): void {
    const o = open;
    if (!o || !win || closing) return;
    if (book() !== o.book) { shut(); return; }   // 换了书、锁上了：里面的字和笔迹不许还留在屏上
    win.freeze(!project.canEdit());
    if (!o.path || o.dirty) return;
    const png = stored(o.path), there = png && readBoard(png);
    if (!there) { d.setStatus(t("board.gone"), { error: true }); shut(); d.focusBody(); return; }
    if (same(there.deck, o.deck!)) return;
    if (!win.load(there.deck)) { d.setStatus(t("board.unreadable"), { error: true }); shut(); return; }
    o.deck = there.deck; o.drawn = there.drawn;
  }

  return {
    show, flush, sync,
    /** 切到后台、闲下来：别等「完成」，先把图画了。 */
    rest(): void { if (open && !closing) { flush(); void redraw(); } },
    refreshTheme: () => win?.refreshTheme(), relayout: () => win?.relayout(),
  };
}
export type BoardDesk = ReturnType<typeof createBoardDesk>;
