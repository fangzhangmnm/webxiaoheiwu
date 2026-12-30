// 侧栏（☰ 唯一入口）：顶部三个入口（书库 / 导出 / 设置；导出 = 当前页全页进剪贴板，v2.1.9 user 2026-09-26「放在三条杠的弹出菜单的书库和设置中间」）+ 书内导航 = **当前页的邻域**（ADR-0014 §7 反清单化：不铺整棵树、不画第三层）：
//   `..`（父；顶层 = 书，不可点）→ 兄弟（当前页高亮）→ 子节 → 链接（出边，手排）→ 谁指向这里（反链 = 查询）。散页没有 ../兄弟/子节，首行「挪到…」（pick sheet 选锚点；书的末尾 = 空树唯一入口，v2.1.6「归入主干」并入 v2.1.7）+ 链接 + 「+ 子节」（链出去）。
// created 2026-09-10 by Claude Fable 5.1；同日晚按 user 打回重做（「editor sidebar 只有一个三条杠」「侧栏不应默认开」「检索不限字数」「还是不显示扩展名吧」「分裂选中 连接已有 指向这里这三个先去掉」）；
//   深夜 v2 树 session 接入邻域（user「树重新变成清单 → 看到的是 sibling 和一个 ..」「上一章下一章就是对主树做 dfs」）。
// 行菜单：树行 = 上移 / 下移 / 升级 / 降级 / 挪到… / 移出树 / 废弃 / 导出这一支；链接行 = 上移 / 下移 / 归档到这页之后·之下（目标是散页时）/ 断开链接 / 废弃；入边行 = 断开；检索里的 `_废-` 页 = 彻底删除。
//   删除模型三动词各归一层、无引用计数无孤儿（user 2026-09-10 深夜「不同意引用计数，那又是 cleverness. 删除是一个不同的语义」；ADR-0014 §8）。
// 零态度：无全图、无计数、无衰减。页改名不在这里（章节名框，mode.ts）。
import type { ProjectMode } from "./mode.ts";
import { nodeDisplayName } from "./naming.ts";
import { nodeKind, isTextPage } from "./format.ts";
import { pageDate, fmtPageDate, shortPageDate, dayOf } from "./page-date.ts";
import { toggleDatePanel, closeDatePanel } from "../ui/date-panel.ts";
import { t } from "../i18n/index.ts";
import { togglePopupMenu, closePopupMenu, type PopupMenuItem } from "@internal/workbench-elements";
import { openConfirmSheet } from "../sheets.ts";
import { isCompositionKey } from "../ui/text-field.ts";
import { enableDragReorder } from "../ui/drag-reorder.ts";

export interface EdgeSidebarDeps {
  el: HTMLElement;
  mode: ProjectMode;
  setStatus: (text: string, opts?: { error?: boolean }) => void;
  focusEditor: () => void;
  /** 顶部三个入口（书库 / 导出 / 设置）。导出 = 当前页（txt 稿整篇 / 书的这一页 / 图片页的图）进剪贴板，app 层做。 */
  onLibrary: () => void;
  onExport: () => void;
  /** 「规整标点」（2026-10-16，user「一键把标点符号或者选中的标点符号全部正则化」）：有选区只改选区，否则整页；app 层做。 */
  /** 「小窗」（v2.3.60，Alt+P 同一个动作）：纸搬进置顶小窗 / 收回。这个浏览器没有小窗 API → 入口不露。 */
  onPip: () => void;
  /** 对话框模式开 / 关（v3.0.2 从顶栏搬来，同 Alt+T）。可见 / 按下态由宿主直接改 #edgeAdv。 */
  onAdv: () => void;
  /** Markdown 页「所见即所得」开 / 关（v4.0.9）。可见 / 按下态由宿主直接改 #edgeWysiwyg。 */
  onWysiwyg: () => void;
  pipSupported: () => boolean;
  onSettings: () => void;
  /** 设置面板里的「返回」：回到侧栏的导航。 */
  onSettingsBack: () => void;
  /** 「+ 兄弟」「+ 子节」（问名字 → mode.newSibling / newChild；散页上的子节 = 链出去）。返回 true = 已建/已跳。 */
  onAddSibling: () => Promise<boolean>;
  onAddChild: () => Promise<boolean>;
  /** 「挪到…」（app 层：pick sheet 搜主干里的页 → 之下 / 之后 / 书的末尾；散页首行 + 树行菜单共用）。返回 true = 已挪。 */
  onMove: (name: string) => Promise<boolean>;
  /** 「导出这一支…」（app 层：问名字 → 落库 / 下载）。 */
  onExportBranch: (name: string) => Promise<void>;
  /** 单篇稿模式：现在这一篇是哪一种（null = 书开着 / 锁着 / 不可用，整块藏）；换成另一种（v4.0.3，只换扩展名）。 */
  draftKind: () => "txt" | "md" | null;
  onConvertDraft: () => Promise<boolean>;
  /** 单篇稿模式：把这篇草稿变成书（user 2026-09-10）。canLift = 有正文可 lift。 */
  onLift: () => Promise<boolean>;
  canLift: () => boolean;
  /** 无地的书：「下载一份」入口（store 的书不显示）。 */
  onDownload?: () => void;
  /** 参考窗（ADR-0016）：顶部入口开 / 关；页行菜单「发到参考窗」= 推模型（user 2026-09-29「在页面上加一个 send to reference」）。 */
  onReference: () => void;
  onSendToReference: (name: string) => void;
  /** 孤儿页入口（user 2026-09-30「一个系统的列举所有孤儿的入口」，翻案 ADR-0014「不做孤儿面板」）：导航底部一行「孤儿页 · n」。 */
  orphanCount: () => number;
  onOrphans: () => void;
  /** 视图开关：侧栏 / 目录里收起页名开头的日期（v3.1.1；日期只在右边那格出现）。 */
  hideDatePrefix: () => boolean;
}
/** 列表里显示的页名：开着「收起页名开头的日期」且页名里有立项日期、去掉之后还有名字 → 只显示其余；否则原样。只管显示。 */
export function listName(name: string, hide: boolean): string { return foldDatePrefix(nodeDisplayName(name), hide); }
/** 同一条规则，吃的是已经去掉扩展名的名字（章节名框用，v3.1.2）。 */
export function foldDatePrefix(shown: string, hide: boolean): string {
  if (!hide) return shown;
  const pd = pageDate(shown);
  return pd && pd.rest ? pd.rest : shown;
}
type Block = "parent" | "siblings" | "children" | "figures" | "links" | "incoming" | "results";
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
/** 页时间戳的短显示：今年 → M/D HH:mm；别的年 → YYYY/M/D。0 = 不知道 → 空。 */
export function fmtTime(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms), now = new Date(); const p2 = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() === now.getFullYear() ? `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}` : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}
const icon = (id: string) => `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;

export function createEdgeSidebar(d: EdgeSidebarDeps) {
  const el = d.el;
  let query = "";
  let figuresOpen = false;   // 「配图 3」点开了没：只在这次开着时记
  el.innerHTML = `
    <div class="edge-entries">
      <button type="button" class="edge-entry" id="edgeLibrary" title="${esc(t("sidebar.library"))}" aria-label="${esc(t("sidebar.library"))}">${icon("bookshelf")}<span>${esc(t("sidebar.library"))}</span></button>
      <button type="button" class="edge-entry" id="edgeExport" title="${esc(t("sidebar.exportTitle"))}" aria-label="${esc(t("sidebar.export"))}">${icon("export")}<span>${esc(t("sidebar.export"))}</span></button>
      <button type="button" class="edge-entry" id="edgeReference" title="${esc(t("ref.title"))}" aria-label="${esc(t("ref.title"))}">${icon("picture-in-picture")}<span>${esc(t("ref.title"))}</span></button>
      <button type="button" class="edge-entry" id="edgePip" title="${esc(t("pip.entry"))}" aria-label="${esc(t("pip.entry"))}"${d.pipSupported() ? "" : " hidden"}>${icon("mini-window")}<span>${esc(t("pip.entryShort"))}</span></button>
      <button type="button" class="edge-entry" id="edgeAdv" hidden aria-pressed="false" title="${esc(t("top.adv"))}" aria-label="${esc(t("top.adv"))}">${icon("dialog-box")}<span>${esc(t("adv.entryShort"))}</span></button>
      <button type="button" class="edge-entry" id="edgeWysiwyg" hidden aria-pressed="false" title="${esc(t("md.wysiwyg"))}" aria-label="${esc(t("md.wysiwyg"))}">${icon("wysiwyg")}<span>${esc(t("md.wysiwyg"))}</span></button>
      <button type="button" class="edge-entry" id="edgeSettings" title="${esc(t("ui.settings"))}" aria-label="${esc(t("ui.settings"))}">${icon("wrench")}<span>${esc(t("ui.settings"))}</span></button>
    </div>
    <div class="edge-settings" id="edgeSettingsPane">
      <div class="edge-settings-head">
        <button type="button" class="row-icon-button" id="edgeSettingsBack" title="${esc(t("edge.settingsBack"))}" aria-label="${esc(t("edge.settingsBack"))}">${icon("back")}</button>
        <span class="edge-settings-title">${esc(t("ui.settings"))}</span>
      </div>
      <div class="edge-settings-mount" id="edgeSettingsMount"></div>
    </div>
    <div class="edge-txt" id="edgeTxtPane" hidden>
      <button type="button" class="edge-entry edge-lift" id="edgeLift">${icon("book")}<span>${esc(t("lift.entry"))}</span></button>
      <button type="button" class="edge-entry edge-convert" id="edgeConvert">${icon("file")}<span></span></button>
    </div>
    <div class="edge-pane" id="edgePane" hidden>
      <div class="edge-head">
        <button type="button" class="row-icon-button edge-back" id="edgeBack" title="${esc(t("edge.back"))}" aria-label="${esc(t("edge.back"))}">${icon("back")}</button>
        <button type="button" class="row-icon-button edge-forward" id="edgeForward" title="${esc(t("edge.forward"))}" aria-label="${esc(t("edge.forward"))}">${icon("forward")}</button>
        <div class="edge-titles"><div class="edge-project" id="edgeProject"></div><div class="edge-node" id="edgeNode"></div></div>
      </div>
      <input type="search" class="edge-search" id="edgeSearch" placeholder="${esc(t("edge.searchPh"))}" aria-label="${esc(t("edge.search"))}" autocomplete="off" />
      <ul class="edge-list" id="edgeList" role="list"></ul>
      <button type="button" class="edge-orphans" id="edgeOrphans" hidden></button>
      <div class="edge-foot" id="edgeFoot" hidden>
        <button type="button" class="auth-action" id="edgeDownload" hidden>${esc(t("edge.download"))}</button>
      </div>
    </div>`;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => el.querySelector<T>("#" + id)!;
  const pane = $("edgePane"), list = $("edgeList"), nodeEl = $("edgeNode"), projEl = $("edgeProject"), search = $<HTMLInputElement>("edgeSearch");

  /** 一行 = 一页：点 = 跳；`block` 决定行菜单。 */
  function row(name: string, block: Block): HTMLLIElement {
    const hiddenSelf = d.mode.isHidden(name), hiddenUp = !hiddenSelf && d.mode.isHiddenInTree(name);   // hidden（2026-09-30）：只变灰，不画图标（user「都改颜色了那么眼睛图标就不要了吧」）；tooltip 分自己藏 / 被谁藏
    const li = document.createElement("li"); li.className = "edge-row" + (name === d.mode.current() ? " current" : "") + (hiddenSelf ? " hidden-self" : hiddenUp ? " hidden-inherited" : ""); li.dataset.block = block; li.dataset.name = name;
    if (block === "siblings" || block === "children") li.dataset.dragGroup = block;   // 拖拽排序（v3.1.0）：兄弟、子节各自一组
    const main = document.createElement("button"); main.type = "button"; main.className = "edge-main";
    const shown = listName(name, d.hideDatePrefix());
    const meta = d.mode.session()?.project.nodes.get(name);
    main.title = nodeDisplayName(name) + " · " + (meta ? t("edge.times", { created: fmtTime(meta.created), modified: fmtTime(meta.modified) }) : shown) + (hiddenSelf ? " · " + t("edge.hiddenTip") : hiddenUp ? " · " + t("edge.hiddenBy", { name: nodeDisplayName(d.mode.hiddenAncestor(name) ?? "") }) : "");
    const kindIcon = nodeKind(name) === "image" ? `<svg class="ico edge-kind" aria-hidden="true"><use href="#image"/></svg>` : "";   // 图片页行首图标（2.1）
    const extTag = nodeKind(name) === "md" ? `<small class="edge-ext">.md</small>` : "";   // Markdown 页（v4.0.1）：名字不带扩展名，这里淡淡写一个，和纯文本页分得开；检索结果行后面本来就写着整条路径
    main.innerHTML = kindIcon + `<span class="edge-name">${esc(shown)}</span>` + (block === "results" ? "" : extTag) + (block === "results" ? `<small class="edge-path">${esc(name)}</small>` : "");   // 检索结果：名字后面小字写路径（不重名的也写；user 12-01）
    main.addEventListener("click", () => { d.mode.jump(name); clearQuery(); d.focusEditor(); });   // 不自动收（user 2026-09-10「进节点的时候也不要自动弹回」）
    li.appendChild(main);
    // 右边那格 = 立项日期（v3.1.1，user 2026-12-01「统一显示立项日期…修改日期别的地方显示或者不显示」）：页名开头有日期就显示它，没有 = 淡的「设日期」；点 = 面板。
    // 修改时间在悬停提示和面板底下。检索结果 / 废弃页行不放（那里不是整理的地方）。
    if (block !== "results" && block !== "figures" && !d.mode.isDiscarded(name)) {
      const pd = pageDate(name); const ro = !d.mode.canEdit();
      if (pd || !ro) {
        const db = document.createElement("button"); db.type = "button"; db.className = "edge-date" + (pd ? "" : " unset");
        db.textContent = pd ? shortPageDate(pd.date) : t("edge.dateSet"); db.title = t("edge.dateTitle", { name: nodeDisplayName(name) });
        db.addEventListener("click", (e) => { e.stopPropagation(); openDate(db, name); });
        li.appendChild(db);
      }
    }
    const items = menuItems(name, block);
    if (items.length) {
      const more = document.createElement("button"); more.type = "button"; more.className = "row-icon-button edge-more"; more.title = t("edge.more"); more.setAttribute("aria-label", t("edge.more")); more.innerHTML = icon("more");
      more.addEventListener("click", (e) => { e.stopPropagation(); togglePopupMenu({ anchor: more, align: "left", items: () => menuItems(name, block), onPick: (id) => { void onRowAction(id, name); } }); });
      li.appendChild(more);
    }
    return li;
  }
  /** 行菜单。修改锁 / 加密未解锁 / 格式太新 → 改动项全灰（导出仍可用）：UI 只画灰，判定在 session（user「不要 ad hoc add hooks」）。 */
  function menuItems(name: string, block: Block): PopupMenuItem[] {
    const m = d.mode; const cur = m.current(); const ro = !m.canEdit();
    const grey = (items: PopupMenuItem[]) => items.map((it) => (it.id === "export" ? it : { ...it, disabled: ro }));
    const items = rawMenuItems(name, block, cur);
    // 隐藏 / 取消隐藏（2026-09-30）：兄弟 / 子节 / 链接行有；入边行 / `..` 行 / 检索结果行（按设计只有「发到参考窗」）/ 废弃页不给
    if (block !== "incoming" && block !== "parent" && block !== "results" && !m.isDiscarded(name)) items.push(m.isHidden(name) ? { id: "unhide", label: t("edge.unhide"), icon: "visibility-show", separatorBefore: items.length > 0 } : { id: "hide", label: t("edge.hide"), icon: "visibility-hide", separatorBefore: items.length > 0 });
    // 换成另一种正文页（v4.0.1）：和隐藏露在同样的行上；图片页没有
    if (block !== "incoming" && block !== "parent" && block !== "results" && !m.isDiscarded(name) && isTextPage(name)) items.push(nodeKind(name) === "md" ? { id: "toPlain", label: t("edge.toPlain") } : { id: "toMarkdown", label: t("edge.toMarkdown") });
    // 「发到参考窗」：每一条页行都有（链接卡进书 = 改书，锁着的书一样灰）；检索结果里只对活页给
    if (block !== "results" || !m.isDiscarded(name)) items.push({ id: "toRef", label: t("ref.sendToRef"), icon: "picture-in-picture", separatorBefore: items.length > 0 });
    return grey(items);
  }
  function rawMenuItems(name: string, block: Block, cur: string | null): PopupMenuItem[] {
    const m = d.mode;
    if (block === "results") return m.isDiscarded(name) ? [{ id: "purge", label: t("edge.purge"), icon: "trash-can", danger: true }] : [];   // 检索结果里的 `_废-` 页：彻底删除（弹 sheet 写明有几页链接到它）
    if (block === "incoming") return [{ id: "cut", label: t("edge.cutIncoming"), icon: "x" }];   // 入边：断开（user「显示入度的时候需要加一个删除入度边的功能」）
    if (block === "links") {
      const items: PopupMenuItem[] = [{ id: "lup", label: t("edge.up") }, { id: "ldown", label: t("edge.down") }];
      if (cur && m.isInTree(cur) && !m.isInTree(name)) items.push({ id: "after", label: t("edge.archiveAfter"), separatorBefore: true }, { id: "under", label: t("edge.archiveUnder") });   // 散页归档进主干（ADR-0014 §8）
      items.push({ id: "unlink", label: t("edge.unlink"), icon: "x", separatorBefore: true }, { id: "discard", label: t("edge.discard"), icon: "trash-can", danger: true });   // 断开链接 = 只删这一条边；废弃 = 改名 _废-（+ 子树出树）
      return items;
    }
    if (block === "figures") return [   // 正文里的图：先后由正文定，没有上移下移
      { id: "move", label: t("edge.moveTo"), icon: "move-to-file" }, { id: "discard", label: t("edge.discard"), icon: "trash-can", danger: true }];
    if (block === "parent") return [{ id: "export", label: t("edge.exportBranch"), icon: "download" }];
    return [   // 树行（兄弟 / 子节）：树移动六件 + 导出这一支
      { id: "up", label: t("edge.up") }, { id: "down", label: t("edge.down") }, { id: "outdent", label: t("edge.outdent") }, { id: "indent", label: t("edge.indent") },
      { id: "move", label: t("edge.moveTo"), icon: "move-to-file", separatorBefore: true },   // 挪到…（pick sheet；user 2026-09-10）
      { id: "detach", label: t("edge.detach"), icon: "x" }, { id: "discard", label: t("edge.discard"), icon: "trash-can", danger: true },
      { id: "export", label: t("edge.exportBranch"), icon: "download", separatorBefore: true },
    ];
  }
  function addRow(id: "edgeAddSibling" | "edgeAddChild" | "edgeMoveTo", label: string, onClick: () => Promise<boolean>, iconId = "new"): HTMLLIElement {
    const li = document.createElement("li"); li.className = "edge-row add";
    const b = document.createElement("button"); b.type = "button"; b.className = "edge-main edge-add"; b.id = id; b.title = label;
    b.innerHTML = `${icon(iconId)}<span class="edge-name">${esc(label)}</span>`;
    b.addEventListener("click", () => { void onClick().then((ok) => { if (ok) { clearQuery(); render(); } }); });
    li.appendChild(b);
    return li;
  }
  async function onRowAction(id: string, name: string): Promise<void> {
    const m = d.mode;
    if (id === "cut") { if (m.cutIncoming(name)) d.setStatus(t("edge.cutDone", { name: nodeDisplayName(name) })); }
    else if (id === "hide" || id === "unhide") { if (m.setHidden(name, id === "hide")) d.setStatus(t(id === "hide" ? "edge.hiddenDone" : "edge.unhiddenDone", { name: nodeDisplayName(name) })); }
    else if (id === "toMarkdown" || id === "toPlain") { if (m.convertTextPage(name, id === "toMarkdown" ? "md" : "txt")) d.setStatus(t(id === "toMarkdown" ? "edge.toMarkdownDone" : "edge.toPlainDone", { name: nodeDisplayName(name) })); }
    else if (id === "lup") m.moveLink(name, -1);
    else if (id === "ldown") m.moveLink(name, 1);
    else if (id === "up" || id === "down" || id === "outdent" || id === "indent") m.treeMove(name, id);
    else if (id === "detach") { if (m.detachFromTree(name)) { const n = m.lastDetached(); d.setStatus(n ? t("edge.detached", { name: nodeDisplayName(name), n }) : t("edge.detachedLeaf", { name: nodeDisplayName(name) })); } }
    else if (id === "unlink") { if (m.removeLink(name)) d.setStatus(t("edge.unlinked", { name: nodeDisplayName(name) })); }
    else if (id === "discard") {
      const n = m.subtreeCount(name); const prefix = t("edge.discardPrefix");
      if (await openConfirmSheet(n ? t("edge.discardTitleTree", { name: nodeDisplayName(name), n }) : t("edge.discardTitle", { name: nodeDisplayName(name) }), n ? t("edge.discardMsgTree", { prefix, n }) : t("edge.discardMsg", { prefix }), { danger: true, okLabel: t("edge.discard") }) && m.discardPage(name)) {
        const r = m.lastDiscarded(); const first = r[0];
        d.setStatus(n ? t("edge.discardedTree", { name: nodeDisplayName(name), n, prefix }) : t("edge.discarded", { from: nodeDisplayName(first?.from ?? name), to: nodeDisplayName(first?.to ?? name) }));
      }
    }
    else if (id === "after") { if (m.archiveAfterCurrent(name)) d.setStatus(t("edge.archived", { name: nodeDisplayName(name) })); }
    else if (id === "under") { if (m.archiveUnderCurrent(name)) d.setStatus(t("edge.archived", { name: nodeDisplayName(name) })); }
    else if (id === "export") { await d.onExportBranch(name); }
    else if (id === "move") { await d.onMove(name); }
    else if (id === "toRef") { d.onSendToReference(name); }
    else if (id === "purge") {
      if (!m.isDiscarded(name)) { d.setStatus(t("edge.notDiscarded", { prefix: t("edge.discardPrefix") }), { error: true }); }
      else { const n = m.subtreeCount(name); if (await openConfirmSheet(t("edge.purgeTitle", { name: nodeDisplayName(name) }), n ? t("edge.purgeMsg", { n }) : t("edge.purgeMsgNoLinks"), { danger: true, okLabel: t("edge.purge") })) m.purgePage(name); }
    }
    render();
  }
  function openDate(anchor: HTMLElement, name: string): void {
    const m = d.mode; const meta = m.session()?.project.nodes.get(name); const pd = pageDate(name);
    toggleDatePanel({
      anchor, current: pd?.date ?? null, readOnly: !m.canEdit(),
      quick: [{ label: t("edge.dateFromModified"), date: dayOf(meta?.modified ?? 0) }, { label: t("edge.dateFromCreated"), date: dayOf(meta?.created ?? 0) }, { label: t("edge.dateToday"), date: dayOf(Date.now()) }],
      labels: { title: t("edge.dateTitle", { name: nodeDisplayName(name) }), ok: t("common.ok"), bad: t("edge.dateBad"), pick: t("edge.datePick") },
      onPick: (date) => {
        if (m.setPageDate(name, date)) d.setStatus(t("edge.dateDone", { date: fmtPageDate(date) }));
        render();
      },
    });
  }
  function clearQuery(): void { query = ""; search.value = ""; }
  function render(): void {
    closePopupMenu(); closeDatePanel();
    const m = d.mode;
    pane.hidden = !m.active();
    const dk = d.draftKind();
    $("edgeTxtPane").hidden = m.active() || !dk;
    $("edgeLift").hidden = !d.canLift();
    $("edgeConvert").querySelector("span")!.textContent = t(dk === "md" ? "draft.toPlain" : "draft.toMarkdown");
    if (!m.active()) return;
    { const n = d.orphanCount(); const b = $("edgeOrphans"); b.hidden = n === 0; b.textContent = t("edge.orphans", { n }); }
    const cur = m.current();
    nodeEl.textContent = cur ? listName(cur, d.hideDatePrefix()) : "";   // 当前页名也照收起日期那条规则（v3.1.2）
    projEl.textContent = m.displayName() ?? "";
    $("edgeBack").toggleAttribute("disabled", !m.canGoBack());
    $("edgeForward").toggleAttribute("disabled", !m.canGoForward());
    const canDownload = m.home()?.kind === "local" && !!d.onDownload;
    $("edgeDownload").hidden = !canDownload; $("edgeFoot").hidden = !canDownload;
    list.innerHTML = "";
    const s = m.session()!;
    if (query.length >= 1) {   // 不限字数（user 2026-09-10）：一个字就搜，能把孤儿全扫出来
      const hits = s.find(query);
      list.appendChild(headerRow(t("edge.results", { q: query })));
      if (!hits.length) list.appendChild(emptyRow(t("edge.noResults")));
      for (const n of hits) list.appendChild(row(n, "results"));
      return;
    }
    const nb = s.neighborhood();
    if (!nb.current) return;
    if (nb.inTree) {
      // `..`：父页（可点）；顶层 = 书（不可点，user「看到的是 sibling 和一个 ..」）
      list.appendChild(parentRow(nb.parent));
      list.appendChild(headerRow(t("edge.siblings"), nb.siblings.length > 1 ? nb.parent : undefined));
      for (const n of nb.siblings) list.appendChild(row(n, "siblings"));
      list.appendChild(addRow("edgeAddSibling", t("edge.addSibling"), d.onAddSibling));
      list.appendChild(headerRow(t("edge.children"), nb.children.length > 1 ? nb.current : undefined));
      childRows(nb);
    } else {   // 不在主干上：首行「挪到…」（收进主干）；它在别的树里（移出主干 / 废弃的那一支）有父亲、兄弟、孩子的照样画，能走进去
      list.appendChild(addRow("edgeMoveTo", t("edge.moveTo"), () => d.onMove(cur!), "move-to-file"));
      if (nb.parent) { list.appendChild(parentRow(nb.parent)); list.appendChild(headerRow(t("edge.siblings"), nb.siblings.length > 1 ? nb.parent : undefined)); for (const n of nb.siblings) list.appendChild(row(n, "siblings")); }
      list.appendChild(headerRow(t("edge.children"), nb.children.length > 1 ? nb.current : undefined));
      childRows(nb);
    }
    // 链接 / 谁指向这里：这一版下线（契约 ai-docs/20261201-path-identity-contract.md §1 第 8 条；文件里已有的 links 数据不动、不显示）
  }
  /** 子节那一组。Markdown 页下面的图片页另放：正文里用着的收成一行「配图 3」，点开才逐张列；没用到的单独列，由人删（v4.0.25，仓主 2026-12-26「贴图管理 同意」）。 */
  function childRows(nb: { current: string | null; children: string[]; figures: string[] }): void {
    const loose = nb.current && nodeKind(nb.current) === "md" ? nb.children.filter((n) => nodeKind(n) === "image") : [];
    for (const n of nb.children) if (!loose.includes(n)) list.appendChild(row(n, "children"));
    if (nb.figures.length) {
      const li = document.createElement("li"); li.className = "edge-row figures";
      const b = document.createElement("button"); b.type = "button"; b.className = "edge-main"; b.id = "edgeFigures"; b.title = t("fig.rowTip"); b.setAttribute("aria-expanded", String(figuresOpen));
      b.innerHTML = `<svg class="ico edge-kind" aria-hidden="true"><use href="#image"/></svg><span class="edge-name">${esc(t("fig.row", { n: nb.figures.length }))}</span>${icon(figuresOpen ? "chevron-down" : "chevron-right")}`;
      b.addEventListener("click", () => { figuresOpen = !figuresOpen; render(); });
      li.appendChild(b); list.appendChild(li);
      if (figuresOpen) for (const n of nb.figures) { const one = row(n, "figures"); one.classList.add("is-figure"); list.appendChild(one); }
    }
    list.appendChild(addRow("edgeAddChild", t("edge.addChild"), d.onAddChild));
    if (loose.length) { list.appendChild(headerRow(t("fig.loose"))); for (const n of loose) list.appendChild(row(n, "children")); }
  }
  /** `..` 行：父页可点跳上去；顶层 = 书名不可点。 */
  function parentRow(parent: string | null): HTMLLIElement {
    const li = document.createElement("li"); li.className = "edge-row parent" + (parent ? "" : " root"); li.dataset.block = "parent"; if (parent) li.dataset.name = parent;
    const main = document.createElement("button"); main.type = "button"; main.className = "edge-main"; main.id = "edgeParent";
    const shown = parent ? listName(parent, d.hideDatePrefix()) : (d.mode.displayName() ?? t("edge.root"));
    main.title = parent ? t("edge.parentTitle", { name: shown }) : t("edge.rootTitle");
    main.innerHTML = `<span class="edge-dots" aria-hidden="true">..</span><span class="edge-name">${esc(shown)}</span>`;
    if (parent) main.addEventListener("click", () => { d.mode.jump(parent); clearQuery(); d.focusEditor(); });
    else { main.disabled = true; main.setAttribute("aria-disabled", "true"); }
    li.appendChild(main);
    if (parent) {
      const more = document.createElement("button"); more.type = "button"; more.className = "row-icon-button edge-more"; more.title = t("edge.more"); more.setAttribute("aria-label", t("edge.more")); more.innerHTML = icon("more");
      more.addEventListener("click", (e) => { e.stopPropagation(); togglePopupMenu({ anchor: more, align: "left", items: () => menuItems(parent, "parent"), onPick: (id) => { void onRowAction(id, parent); } }); });
      li.appendChild(more);
    }
    return li;
  }
  /** 组标题。sortParent 给了（null = 顶层）= 右边「按名字排」「按日期排」两个钮。按名字排 v3.1.3 撤（user 12-01「现在应该只有按日期排一个排序选项吧」），v3.1.5 加回（user 12-02「WXHW 把按名字排序的功能加回来」）。 */
  const headerRow = (text: string, sortParent?: string | null) => {
    const li = document.createElement("li"); li.className = "edge-row header";
    const label = document.createElement("span"); label.textContent = text; li.appendChild(label);
    if (sortParent !== undefined) {
      const b = document.createElement("button"); b.type = "button"; b.className = "edge-sort"; b.textContent = t("edge.sortNatural"); b.title = t("edge.sortNaturalTip");   // 按名字排（v3.1.0；v3.1.5 加回）
      b.disabled = !d.mode.canEdit();
      b.addEventListener("click", () => { d.mode.sortChildrenNatural(sortParent); render(); });
      li.appendChild(b);
      const bd = document.createElement("button"); bd.type = "button"; bd.className = "edge-sort"; bd.textContent = t("edge.sortDate"); bd.title = t("edge.sortDateTip");
      bd.disabled = !d.mode.canEdit();
      bd.addEventListener("click", () => { d.mode.sortChildrenByDate(sortParent); render(); });
      li.appendChild(bd);
    }
    return li;
  };
  const emptyRow = (text: string) => { const li = document.createElement("li"); li.className = "edge-row empty"; li.textContent = text; return li; };

  // 兄弟 / 子节拖拽排序（v3.1.0，user 2026-12-01「拖拽排序子页」）：兄弟 = 父页那一层（顶层 = null），子节 = 当前页那一层
  enableDragReorder({ container: list, rowSelector: "li[data-drag-group]", ignoreSelector: ".edge-more, .edge-date", canDrag: () => d.mode.canEdit() && !query, onDrop: (g, names) => {
    const nb = d.mode.session()?.neighborhood(); if (!nb?.current) return;
    d.mode.reorderChildren(g === "siblings" ? nb.parent : nb.current, names); render();
  } });
  $("edgeLibrary").addEventListener("click", () => d.onLibrary());
  $("edgeExport").addEventListener("click", () => d.onExport());   // 一下 = 复制（不弹菜单：导出分享要顺手，user 2026-09-26「方便的导出分享功能其实很重要」）
  $("edgeLift").addEventListener("click", () => { void d.onLift().then((ok) => { if (ok) render(); }); });
  $("edgeConvert").addEventListener("click", () => { void d.onConvertDraft().then(() => render()); });
  $("edgeReference").addEventListener("click", () => d.onReference());
  $("edgePip").addEventListener("click", () => d.onPip());
  $("edgeAdv").addEventListener("click", () => d.onAdv());
  $("edgeWysiwyg").addEventListener("click", () => d.onWysiwyg());
  $("edgeOrphans").addEventListener("click", () => d.onOrphans());
  $("edgeSettings").addEventListener("click", () => d.onSettings());
  $("edgeSettingsBack").addEventListener("click", () => d.onSettingsBack());
  $("edgeBack").addEventListener("click", () => { if (d.mode.goBack()) { clearQuery(); render(); d.focusEditor(); } });   // 不自动收（user「点 return back 的时候侧栏不应自动弹回」）
  $("edgeForward").addEventListener("click", () => { if (d.mode.goForward()) { clearQuery(); render(); d.focusEditor(); } });   // 前进 = 回退的逆（user 2026-09-10「既然有 back 了也加一个右箭头」）
  search.addEventListener("input", () => { query = search.value.trim(); render(); });
  search.addEventListener("keydown", (e) => { if (isCompositionKey(e)) return; if (e.key === "Escape") { e.stopPropagation(); clearQuery(); render(); d.focusEditor(); } });   // 组字中的 Esc 归输入法（v2.1.13）
  $("edgeDownload").addEventListener("click", () => d.onDownload?.());
  render();
  return { render, el, openDate };   // openDate：章节名下面那行日期也开这个面板（v4.0.27）
}
export type EdgeSidebar = ReturnType<typeof createEdgeSidebar>;
