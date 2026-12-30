// 目录浮窗：检索 + 整本书的树。created 2026-12-29 by Claude Code，工单 ai-docs/workorders/toc-window.md 第 2 刀
//   用户 2026-12-29：「右栏非常反人类」「1挡写字2关起来别扭」「catsup是可以显示树」。窗能拖、能改大小、能收成小圆钮，都归零件库（registerFloatingWindow）；树的画法和拖拽也归零件库（mountTreeList）。
//   这里只管：书的树变成行（toc-rows.ts）、行上的动作接到 mode 的动词、窗摆在哪记在设备上。
//   整棵树是试行的，取代 ADR-0014 第 7 条「不铺整棵树」。手机上点了一页窗就收起，电脑和平板不收。
import { mountTreeList, registerFloatingWindow, togglePopupMenu, currentPopupMenu, showNotice, iconHtml, type PopupMenuItem, type TreeListRow } from "@internal/workbench-elements";
import type { ProjectMode } from "./mode.ts";
import type { NodeMeta } from "./format.ts";
import { nodeKind, isTextPage } from "./format.ts";
import { nodeDisplayName } from "./naming.ts";
import { pageDate, fmtPageDate, dayOf } from "./page-date.ts";
import { fmtTime, unfoldTyped } from "./page-label.ts";
import { BOOK, OUTSIDE, isPageRow, tocRows, pageRow, rowsAbove, foldableRows, placeBefore, type TocSource, type TocView } from "./toc-rows.ts";
import { toggleDatePanel, closeDatePanel } from "../ui/date-panel.ts";
import { isCompositionKey } from "../ui/text-field.ts";
import { openConfirmSheet } from "../sheets.ts";
import { deviceKvGet, deviceKvSet } from "../device-kv.ts";
import { t } from "../i18n/index.ts";

export interface TocWindowDeps {
  el: HTMLElement;
  /** 顶栏上开关它的那颗钮。 */
  button: HTMLButtonElement;
  mode: ProjectMode;
  setStatus: (text: string, opts?: { error?: boolean }) => void;
  focusEditor: () => void;
  /** 「+」：和顶栏那颗同一份菜单。 */
  onAdd: (anchor: HTMLElement) => void;
  onMove: (name: string) => Promise<boolean>;
  onExportBranch: (name: string) => Promise<void>;
  onSendToReference: (name: string) => void;
  /** 无地的书：「下载一份」。 */
  onDownload: () => void;
  hideDatePrefix: () => boolean;
  /** 屏底被键盘占掉的高度。 */
  bottomFloor: () => number;
  /** 稿纸右边缘（默认位置贴着它外面放）。 */
  paperRight: () => number;
  topFloor: () => number;
}
const KV = "tocWindow";
const MIN = { w: 200, h: 180 };
/** 手机：屏的短边装不下「稿纸 + 窗」。 */
const PHONE = matchMedia("(max-width: 600px), (max-height: 500px)");
interface Place { open?: boolean; collapsed?: boolean; left?: number; top?: number; width?: number; height?: number }
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export function createTocWindow(d: TocWindowDeps) {
  const m = d.mode, el = d.el;
  const btn = (id: string, icon: string, label: string) => `<button type="button" class="row-icon-button" id="${id}" title="${esc(label)}" aria-label="${esc(label)}">${iconHtml(icon, { cls: "ico" })}</button>`;
  el.innerHTML = `
    <div class="toc-head"><span class="toc-title">${esc(t("toc.title"))}</span>${btn("tocBack", "back", t("edge.back"))}${btn("tocForward", "forward", t("edge.forward"))}${btn("tocClose", "x", t("toc.close"))}</div>
    <div class="toc-tools"><input type="search" class="toc-search" id="tocSearch" placeholder="${esc(t("edge.searchPh"))}" aria-label="${esc(t("edge.search"))}" autocomplete="off" />${btn("tocAdd", "new", t("top.addPage"))}</div>
    <div class="toc-scroll" id="tocScroll"><div id="tocTree"></div><div class="toc-empty" id="tocEmpty" hidden></div></div>
    <button type="button" class="auth-action toc-download" id="tocDownload" hidden>${esc(t("edge.download"))}</button>`;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => el.querySelector<T>("#" + id)!;
  const search = $<HTMLInputElement>("tocSearch"), scroll = $("tocScroll"), treeEl = $("tocTree"), empty = $("tocEmpty");

  // ── 窗摆在哪：记在设备上（位置、大小、开没开、收没收起）──
  let place: Place = {};
  try { place = JSON.parse(deviceKvGet(KV) ?? "{}") as Place; } catch { /* 读不懂 = 当没记过 */ }
  const remember = (p: Place) => { place = { ...place, ...p }; if (!PHONE.matches) deviceKvSet(KV, JSON.stringify(place)); };
  const win = registerFloatingWindow(el, {
    id: "toc", head: el.querySelector<HTMLElement>(".toc-head"), ignoreDragOn: (x) => !!x.closest("button"),
    resize: { grip: null, min: MIN, onResize: ({ w, h }) => remember({ width: Math.round(w), height: Math.round(h) }) },
    onMove: ({ left, top }) => remember({ left: Math.round(left), top: Math.round(top) }),
    onOpenChange: () => syncButton(), bottomFloor: d.bottomFloor,
    shell: { knob: { icon: "hierarchy-tree", label: t("toc.knob"), hint: t("toc.knob") }, corner: true, fade: false,
      collapsible: { restoreLabel: t("toc.restore"), onCollapse: (collapsed) => { remember({ collapsed }); syncButton(); if (!collapsed) render(); } } },
  });
  function defaultPlace() {
    const vw = window.innerWidth, vh = window.innerHeight, top = d.topFloor() + 8, room = vh - top - d.bottomFloor() - 16;
    if (PHONE.matches) return { left: 8, top, width: vw - 16, height: Math.max(MIN.h, Math.min(room, Math.round(vh * 0.6))) };
    const width = Math.min(300, Math.max(230, vw - d.paperRight() - 28));   // 稿纸右边放得下就不压稿纸
    return { left: vw - width - 12, top, width, height: Math.max(MIN.h, Math.min(620, room)) };
  }
  function putInPlace(): void {
    const def = defaultPlace();
    win.restore(PHONE.matches ? def : { left: place.left ?? def.left, top: place.top ?? def.top, width: place.width ?? def.width, height: place.height ?? def.height });
  }
  const available = () => m.active() && !m.locked();
  const shown = () => win.isOpen() && !win.collapsed();
  function syncButton(): void { d.button.hidden = !available(); d.button.setAttribute("aria-pressed", String(shown())); }
  function open(): void { if (!available()) return; if (!win.isOpen()) { win.open(); putInPlace(); } win.setCollapsed(false); win.raise(); remember({ open: true, collapsed: false }); reveal = true; render(); }
  function close(): void { if (win.isOpen()) win.close(); remember({ open: false }); closeDatePanel(); }

  // ── 展开着哪几行：只在内存里。页改名、搬家后路径会变，靠页的登记对象认回来 ──
  const opened = new Set<string>();
  let metas = new Map<string, NodeMeta>(), book: { project: object; name: string } | null = null, lastCurrent: string | null = null, reveal = false, query = "";
  function followRenames(nodes: ReadonlyMap<string, NodeMeta>): void {
    const lost = [...opened].filter((id) => isPageRow(id) && !nodes.has(id));
    if (lost.length) { const now = new Map([...nodes].map(([k, v]) => [v, k] as const)); for (const id of lost) { opened.delete(id); const to = metas.get(id) && now.get(metas.get(id)!); if (to) opened.add(to); } }
    metas = new Map([...opened].flatMap((id) => { const x = nodes.get(id); return x ? [[id, x] as const] : []; }));
  }
  function source(): TocSource {
    const s = m.session()!, p = s.project;
    return { title: m.displayName() ?? t("edge.root"), tree: p.tree, loose: p.loose, names: p.contents.keys(), figures: s.figures(), current: m.current() };
  }
  const tip = (name: string): string => {
    const meta = m.session()?.project.nodes.get(name);
    const self = m.isHidden(name), by = !self && m.isHiddenInTree(name) ? m.hiddenAncestor(name) : null;
    return [t("edge.dateTitle", { name: nodeDisplayName(name) }), meta ? t("edge.times", { created: fmtTime(meta.created), modified: fmtTime(meta.modified) }) : "", self ? t("edge.hiddenTip") : by ? t("edge.hiddenBy", { name: nodeDisplayName(by) }) : ""].filter(Boolean).join(" · ");
  };
  const view = (): TocView => ({ open: opened, hideDate: d.hideDatePrefix(), canEdit: m.canEdit(), hidden: (n) => m.isHiddenInTree(n) || m.isHidden(n), discarded: (n) => m.isDiscarded(n), tip,
    text: { outside: (n) => t("toc.outside", { n }), used: (n) => t("fig.row", { n }), unused: (n) => t("toc.unused", { n }) } });

  function render(): void {
    syncButton();
    if (!available()) { if (win.isOpen()) win.close(); book = null; return; }
    const s = m.session()!;
    const name = m.displayName() ?? "", fresh = !book || (book.project !== s.project && book.name !== name);   // 从云端重读会换掉书的对象，改书名会换名字；两样都换了才是另一本
    book = { project: s.project, name };
    if (fresh) {   // 刚打开一本书：树从当前页那一支开始；上次开着窗就接着开
      opened.clear(); metas.clear(); lastCurrent = null; query = ""; search.value = "";
      if (place.open && !PHONE.matches) { win.open(); putInPlace(); win.setCollapsed(!!place.collapsed); }
    }
    if (!shown()) return;
    const src = source(), cur = src.current;
    followRenames(s.project.nodes);
    if (cur && cur !== lastCurrent) {
      for (const id of rowsAbove(src, cur)) opened.add(id);
      if (lastCurrent === null) opened.add(cur);   // 刚打开时连当前页的子节一起露出来；之后翻页不自动展开它，别的行不跟着挪
      reveal = true;
    }
    lastCurrent = cur;
    $("tocBack").toggleAttribute("disabled", !m.canGoBack()); $("tocForward").toggleAttribute("disabled", !m.canGoForward());
    $("tocAdd").toggleAttribute("disabled", !m.canEdit());
    $("tocDownload").hidden = m.home()?.kind !== "local";
    const v = view();
    let rows: TreeListRow[];
    if (query) { rows = s.find(query).map((n) => ({ ...pageRow(n, 0, v, cur, null, false), rename: false, ...(n.includes("/") ? { tag: { text: n.slice(0, n.lastIndexOf("/")), label: n } } : {}) })); }   // 一个字就搜；后面写它住在哪
    else rows = tocRows(src, v);
    empty.hidden = !query || rows.length > 0; empty.textContent = t("edge.noResults");
    tree.set({ rows, minDragDepth: 1 });
    treeEl.classList.toggle("is-search", !!query);
    if (reveal && cur) { reveal = false; const i = rows.findIndex((r) => r.id === cur), top = i * ROW; if (i >= 0 && (top < scroll.scrollTop || top + ROW > scroll.scrollTop + scroll.clientHeight)) scroll.scrollTop = Math.max(0, top - Math.round(scroll.clientHeight / 3)); }
    const menu = currentPopupMenu(); if (menu && !menu.anchor.isConnected) menu.close();   // 行重画了，贴着旧行的菜单收掉
  }

  // ── 行上的动作 ──
  const ROW = 32;
  function go(name: string): void { m.jump(name); if (query) { query = ""; search.value = ""; reveal = true; } if (PHONE.matches) close(); else render(); d.focusEditor(); }
  function sort(parent: string | null, by: "name" | "date"): void {
    const s = m.session(); if (!s) return;
    const before = s.treeChildrenOf(parent);
    if (!(by === "name" ? m.sortChildrenNatural(parent) : m.sortChildrenByDate(parent))) return;
    showNotice({ id: "toc-sorted", dismissLabel: t("ui.updateDismiss"), text: t(by === "name" ? "edge.sorted" : "edge.sortedDate", { n: before.length }), autoHideMs: 8000, actions: [{ label: t("toc.undo"), primary: true, onClick: () => {
      const now = m.session()?.treeChildrenOf(parent) ?? [];
      if (now.length === before.length && now.every((n) => before.includes(n))) m.reorderChildren(parent, before); else d.setStatus(t("toc.undoGone"), { error: true });
    } }] });
  }
  function drop(row: string, parent: string, before: string | null, onto: boolean): void {
    const s = m.session(); if (!s || !isPageRow(row)) return;
    if (parent === OUTSIDE) { if (m.isInTree(row)) detach(row); return; }
    if (parent !== BOOK && !isPageRow(parent)) return;   // 拖到「配图」那一行上：不收
    const p = parent === BOOK ? null : parent;
    if (s.treeChildrenOf(p).includes(row)) { m.reorderChildren(p, placeBefore(s.treeChildrenOf(p), row, onto ? null : before)); return; }
    const meta = s.project.nodes.get(row);
    if (!m.movePage(row, p === null ? { kind: "end" } : { kind: "under", anchor: p })) return;
    if (p !== null) { opened.add(p); render(); }
    if (onto || before === null) return;
    const to = [...s.project.nodes].find(([, x]) => x === meta)?.[0];   // 搬了家路径就变了
    if (to) m.reorderChildren(p, placeBefore(s.treeChildrenOf(p), to, before));
  }
  function detach(name: string): void {
    if (!m.detachFromTree(name)) return;
    const n = m.lastDetached(); d.setStatus(n ? t("edge.detached", { name: nodeDisplayName(name), n }) : t("edge.detachedLeaf", { name: nodeDisplayName(name) }));
  }
  function menuItems(id: string): PopupMenuItem[] {
    const ro = !m.canEdit();
    if (id === BOOK) return [
      { id: "sortName", label: t("toc.sortTopName"), disabled: ro }, { id: "sortDate", label: t("toc.sortTopDate"), disabled: ro },
      { id: "openAll", label: t("toc.openAll"), separatorBefore: true }, { id: "closeAll", label: t("toc.closeAll") }];
    const s = m.session()!, inTree = m.isInTree(id), figure = s.figures().has(id), kids = s.treeChildrenOf(id).length;
    const rename: PopupMenuItem = { id: "rename", label: t("toc.rename"), icon: "edit-enabled", disabled: ro, hidden: !!query };
    if (m.isDiscarded(id)) return [rename, { id: "purge", label: t("edge.purge"), icon: "trash-can", danger: true, disabled: ro }];
    const more: PopupMenuItem[] = [
      { id: "sortName", label: t("toc.sortKidsName"), hidden: kids < 2 }, { id: "sortDate", label: t("toc.sortKidsDate"), hidden: kids < 2 },
      ...(["up", "down", "outdent", "indent"] as const).map((op) => ({ id: op, label: t(`edge.${op}`), hidden: !inTree || figure })),
      { id: "detach", label: t("edge.detach"), hidden: !inTree || figure },
      { id: nodeKind(id) === "md" ? "toPlain" : "toMarkdown", label: t(nodeKind(id) === "md" ? "edge.toPlain" : "edge.toMarkdown"), hidden: !isTextPage(id) },
      { id: "toRef", label: t("ref.sendToRef") },
    ].map((it) => ({ ...it, disabled: ro }));
    return [
      rename, { id: "date", label: t("toc.date"), disabled: ro },
      { id: "move", label: t("edge.moveTo"), icon: "move-to-file", separatorBefore: true, disabled: ro },
      { id: "export", label: t("edge.exportBranch"), icon: "download", hidden: figure },
      m.isHidden(id) ? { id: "unhide", label: t("edge.unhide"), icon: "visibility-show", disabled: ro } : { id: "hide", label: t("edge.hide"), icon: "visibility-hide", disabled: ro },
      { id: "discard", label: t("edge.discard"), icon: "trash-can", danger: true, disabled: ro },
      { id: "more", label: t("edge.more"), icon: "more", separatorBefore: true, children: more.filter((x) => !x.hidden) }];
  }
  async function act(action: string, id: string): Promise<void> {
    const name = nodeDisplayName(id);
    if (id === BOOK) {
      if (action === "openAll") for (const x of foldableRows(source())) opened.add(x);
      else if (action === "closeAll") opened.clear();
      else sort(null, action === "sortName" ? "name" : "date");
    }
    else if (action === "rename") { tree.startRename(id); return; }
    else if (action === "date") { openDate(tree.anchor(id), id); return; }
    else if (action === "sortName" || action === "sortDate") sort(id, action === "sortName" ? "name" : "date");
    else if (action === "hide" || action === "unhide") { if (m.setHidden(id, action === "hide")) d.setStatus(t(action === "hide" ? "edge.hiddenDone" : "edge.unhiddenDone", { name })); }
    else if (action === "toMarkdown" || action === "toPlain") { if (m.convertTextPage(id, action === "toMarkdown" ? "md" : "txt")) d.setStatus(t(action === "toMarkdown" ? "edge.toMarkdownDone" : "edge.toPlainDone", { name })); }
    else if (action === "up" || action === "down" || action === "outdent" || action === "indent") m.treeMove(id, action);
    else if (action === "detach") detach(id);
    else if (action === "export") await d.onExportBranch(id);
    else if (action === "move") await d.onMove(id);
    else if (action === "toRef") d.onSendToReference(id);
    else if (action === "discard") {
      const n = m.subtreeCount(id), prefix = t("edge.discardPrefix");
      if (await openConfirmSheet(n ? t("edge.discardTitleTree", { name, n }) : t("edge.discardTitle", { name }), n ? t("edge.discardMsgTree", { prefix, n }) : t("edge.discardMsg", { prefix }), { danger: true, okLabel: t("edge.discard") }) && m.discardPage(id)) {
        const first = m.lastDiscarded()[0];
        d.setStatus(n ? t("edge.discardedTree", { name, n, prefix }) : t("edge.discarded", { from: nodeDisplayName(first?.from ?? id), to: nodeDisplayName(first?.to ?? id) }));
      }
    }
    else if (action === "purge") {
      const n = m.subtreeCount(id);
      if (await openConfirmSheet(t("edge.purgeTitle", { name }), n ? t("edge.purgeMsg", { n }) : t("edge.purgeMsgNoLinks"), { danger: true, okLabel: t("edge.purge") })) m.purgePage(id);
    }
    render();
  }
  function openMenu(id: string, anchor: HTMLElement): void {
    if (id !== BOOK && !isPageRow(id)) return;
    togglePopupMenu({ anchor, align: "right", items: () => menuItems(id), onPick: (action) => { void act(action, id); }, backLabel: t("edge.back") });
  }
  /** 立项日期面板。章节名下面那一行也开这个。 */
  function openDate(anchor: HTMLElement, name: string): void {
    const meta = m.session()?.project.nodes.get(name);
    toggleDatePanel({
      anchor, current: pageDate(name)?.date ?? null, readOnly: !m.canEdit(),
      quick: [{ label: t("edge.dateFromModified"), date: dayOf(meta?.modified ?? 0) }, { label: t("edge.dateFromCreated"), date: dayOf(meta?.created ?? 0) }, { label: t("edge.dateToday"), date: dayOf(Date.now()) }],
      labels: { title: t("edge.dateTitle", { name: nodeDisplayName(name) }), ok: t("common.ok"), bad: t("edge.dateBad"), pick: t("edge.datePick") },
      onPick: (date) => { if (m.setPageDate(name, date)) d.setStatus(t("edge.dateDone", { date: fmtPageDate(date) })); render(); },
    });
  }
  const tree = mountTreeList(treeEl, {
    tap: (id) => { if (isPageRow(id)) go(id); else if (id !== BOOK) { if (!opened.delete(id)) opened.add(id); render(); } },
    expand: (id, on) => { if (on) opened.add(id); else opened.delete(id); render(); },
    count: () => {}, cell: () => {},
    rename: (id, typed) => { m.renamePage(id, unfoldTyped(id, typed, d.hideDatePrefix())); render(); },
    drop, context: (id) => openMenu(id, tree.anchor(id)), menu: openMenu,
  }, { scroller: scroll, rowHeight: ROW, text: { expand: t("toc.expand"), collapse: t("toc.collapse"), rename: t("toc.rename"), nameField: t("edge.title.ph"), mergeCopies: "", spreadCopies: "", unnamedSuffix: "", menu: t("edge.more") } });
  // 组字中的回车、Esc 是输入法的，不当成「改好了」「不改了」
  treeEl.addEventListener("keydown", (e) => { if (isCompositionKey(e)) e.stopPropagation(); }, true);
  search.addEventListener("input", () => { query = search.value.trim(); if (!query) reveal = true; render(); });
  el.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || isCompositionKey(e)) return;
    e.preventDefault(); e.stopPropagation();
    if (query) { query = ""; search.value = ""; reveal = true; render(); } else { close(); d.focusEditor(); }
  });
  $("tocClose").addEventListener("click", () => { close(); d.focusEditor(); });
  $("tocBack").addEventListener("click", () => { if (m.goBack()) { render(); d.focusEditor(); } });
  $("tocForward").addEventListener("click", () => { if (m.goForward()) { render(); d.focusEditor(); } });
  $("tocAdd").addEventListener("click", (e) => { e.stopPropagation(); d.onAdd($("tocAdd")); });
  $("tocDownload").addEventListener("click", () => d.onDownload());
  d.button.addEventListener("click", () => { if (shown()) close(); else open(); });
  return { el, render, open, close, isOpen: shown, openDate, relayout: () => { if (win.isOpen()) win.clamp(); } };
}
export type TocWindow = ReturnType<typeof createTocWindow>;
