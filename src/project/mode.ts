// 书模式控制器（app 层）：把一个 ProjectSession 绑到 textarea + 章节名框，节律与 txt 编辑器同款（200ms 本地 / 15s·30s 推云）。
// created 2026-09-10 by Claude Fable 5.1；v2 树动词（ADR-0014）同日由树 session 接入。UI 决定（user 委托）：跳转 = 回退栈内存态；无地 = LocalHome（FSA 写回或下载）。
//   占位符已废（ADR-0014 §4）：跳到没有的名字 = 报错不生文件；「+ 兄弟」「+ 子节」当场建空文件并入树；散页上「+ 子节」= 链出去的新散页（spawn）。
//   上一页 / 下一页 = 全树前序 DFS（首尾不绕回，散页灰）；「导出这一支」= 子树 DFS 拼成一篇 txt（app 层落库 / 下载）。
// 2026-09-10 晚 user 打回后：节点名 = 纸面顶部的章节名框（v0.2.15 被 ADR-0007 撤掉的 #titleInput 捞回来当节点名用——
//   「节点名就用之前很可惜被弃置的章节名的 ui」「当前节点的改名也用这个章节名的机制」）；新节点 = 「第 N 章」直接生、不弹框（「新建节点用 list 最下面的一个加号按钮」
//   「默认节点就叫第一章」）；新边加末尾（「节点应该加在末尾」）；显示不带扩展名（「吃书：还是不显示扩展名吧」）。
import { PUSH_DEBOUNCE_MS, PUSH_HEARTBEAT_MS } from "../config.ts";
import { bookLocalDebounceMs } from "./cadence.ts";
import { createProjectSession, type ProjectSession, type OpenResult, type ReferenceHooks, type EditorPrefsPatch } from "./session.ts";
import { readProjectBlob, saveProjectBlob, pullProjectIfClean, setActiveDoc, isDocEncrypted, encryptDoc, decryptDoc } from "../docs.ts";
import { rescueBook } from "../rescue.ts";
import { note as diagNote } from "../diag-log.ts";
import { cloudOnline } from "../cloud-gate.ts";
import { bindTextField } from "../ui/text-field.ts";   // v2.1.13：章节名框的合成态 / 受控回写窄接口（user 2026-09-26「能否抽一个窄接口」）   // 2026-09-26 黑匣子：书的推 / 拉结果（user 真机「卡在上传 / 下载」时 log 里是盲区）
import { LocalWriteDeniedError, type LocalHome } from "./local-home.ts";
import { deviceKvSet } from "../device-kv.ts";
import { replaceRange } from "../text-edit.ts";
import { reportError } from "../error-badge.ts";
import { parseDocName } from "../doc-model.ts";
import { isValidNodeName, nodeKind, nodeExt, IMAGE_MIME, type NodeKind } from "./format.ts";
import { normalizeNodeName, renamedNodeName } from "./name-input.ts";
import { nodeDisplayName, naturalCompare } from "./naming.ts";
import { childDir, joinPath, pathName, pageStem, isTextPage, type TextExt } from "./page-path.ts";
import { readdress } from "../markdown/readdress.ts";
import { NameTakenError } from "./graph.ts";
import { withPageDate, dateSortKey } from "./page-date.ts";
import type { SyncKind } from "../editor.ts";
import { t } from "../i18n/index.ts";
import { S } from "../i18n/strings.ts";

export type ProjectHome = { kind: "store"; name: string } | { kind: "local"; home: LocalHome };
/** 参考窗（ADR-0016）：mode 只认「路径 → 字节」的目录表和几个通知；清单是库的事，宿主适配层（reference-host.ts）接。 */
export interface ReferenceModeHooks extends ReferenceHooks {
  /** 换了书 / 关了书：把读到的参考目录交给参考窗（空表 = 清空）。 */
  apply(files: Map<string, Uint8Array>): void;
  /** 某一页的正文 / 字节变了（链接卡要重取）。 */
  pageChanged(name: string): void;
  /** 某一页改了名（链接卡的 target 跟着改）。 */
  pageRenamed(from: string, to: string): void;
}
export interface ProjectModeDeps {
  /** 参考窗（ADR-0016）；不给 = 参考目录原样进出、无通知。 */
  references?: ReferenceModeHooks;
  /** 云端新版正在换掉本地这一本（干净快进）：true = 开始，false = 新版已载入 / 没换成。app 据此升 / 收整屏等待（user 2026-09-29「快进的时候就 waiting，这样稳一点」）。 */
  onReplacing?: (on: boolean) => void;
  editorEl: HTMLTextAreaElement;
  /** 编辑框里的字被整个换过了（换页、重载、锁上）。所见即所得靠它知道要整篇重取。 */
  onTextLoaded?: () => void;
  /** 焦点还给正在写的地方（章节名框按回车 / Esc）。不给 = 编辑框自己。 */
  focusText?: () => void;
  /** 纸的滚动容器（main.surface；v2.1.26 一张纸模型：正文框自己不滚）。换页滚回顶；重载后放回原位。 */
  /** 纸在哪滚：只用 scrollTop（换页回到开头 / 重载放回原位）。平时 = main.surface，小窗开着 = 小窗的 body（v2.3.60，app.ts paperScroll）。 */
  sheet: { scrollTop: number };
  /** 章节名框（纸面顶部；工程模式才显示）：显示当前节点名（不带 .txt），改了 = 改名。图片页显示 stem，扩展名锁死。 */
  titleEl: HTMLInputElement | HTMLTextAreaElement;
  /** 章节名框不在编辑时显示什么（v3.1.2，user 2026-12-01「现在折叠日期的话，章节名是不是也可以换个地方显示，只是编辑的时候回到原来的格式」）：
   *  传进来的是完整页名（不带 .txt；图片页 = stem），返回框里平时显示的字（app 给「收起页名开头的日期」那条规则）。点进框 = 换回完整页名再改。不给 = 照原样。 */
  foldTitle?: (full: string) => string;
  /** 章节名框内容变了（打字 / 程序回写）→ 宿主让框随内容长高并重算纸面（v2.1.30 自动加行，user 2026-09-30「也自动加行？」「自动加行同意」）。 */
  onTitleResize?: () => void;
  /** 图片页视图（2.1）：#pageImage 容器 / <img> / 元信息行。当前页是图片时 textarea 让位。 */
  imageBox: HTMLElement;
  imageEl: HTMLImageElement;
  imageMeta: HTMLElement;
  /** 图片元信息行文案（宿主 i18n）。 */
  imageMetaText: (o: { name: string; w: number; h: number; bytes: number }) => string;
  setStatus: (text: string, opts?: { error?: boolean; unsynced?: boolean }) => void;
  setState: (text: string, opts?: { error?: boolean; unsynced?: boolean }) => void;
  isSignedIn: () => boolean;
  /** 身份/节点/脏态变了 → 顶栏 + 目录重画。 */
  onChanged: () => void;
  onBeforeLoad?: () => void;
  /** 新节点 / 分裂的名字框（app 注入 in-app sheet）。返回 null = 取消。 */
  askName: (title: string, def: string, hint: string) => Promise<string | null>;
  /** 旧的平铺书读进来时，同一层有不带扩展名同名的页、要改名才能按新格式存（家规：改人写的名字必须弹框说明白）。列出 旧页名 → 新名字，问人：true = 改名并照常打开；false = 这一次只读打开、文件不动。不给 = 当没同意。 */
  confirmUpgradeRenames?: (renamed: { from: string; to: string }[]) => Promise<boolean>;
  /** 加密：解锁循环（手势里才调）；锁态查询；锁态变化订阅（crypto-state）。 */
  isUnlocked: () => boolean;
  ensureUnlocked: () => Promise<boolean>;
  onLockChange: (cb: (unlocked: boolean) => void) => void;
  /** 编辑框现在归不归书管（v3.0.19 第三层：app 注入 `() => editor.isParked()`）。为假时不把编辑框里的字收进书、报错——文本稿编辑器没放下时，它的字一个也不进书。 */
  ownsTextarea?: () => boolean;
  /** 书落盘、切页之前：还拿在手上、没进书的页（开着的白板）先写进来（putImage、addFigures）。同步。 */
  pendingPages?: () => void;
}
const KV_LAST_OPEN = "last-open";
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const sameBytes = (a: Uint8Array | null, b: Uint8Array): boolean => !!a && a.length === b.length && a.every((x, i) => x === b[i]);

export function createProjectMode(d: ProjectModeDeps) {
  let home: ProjectHome | null = null;
  let session: ProjectSession | null = null;
  let back: string[] = [];
  let forward: string[] = [];   // 前进栈 = 回退的逆（user 2026-09-10「既然有 back 了也加一个右箭头」）；内存态不进 editor-state——任何新导航即清空（同浏览器历史）
  let localTimer: ReturnType<typeof setTimeout> | null = null;
  let pushTimer: ReturnType<typeof setTimeout> | null = null;
  let firstDirtyAt = 0, pushPending = false, pushFailures = 0, gen = 0;
  let persistInFlight: Promise<void> | null = null;
  let reloadAfterPersist = false;   // takeCloud 之后要整体重开（不能在 persist 链里做：openStore 会 await persistInFlight = 自己）
  // 世界线守卫（2026-09-29；与 txt 编辑器同款，说明见 rescue.ts）：worldReplaced = 本地那一本刚被云端版本换掉、内存图还是旧世界 → 旧世界绝不再写回原名；
  //   replacing = 库正在用云端新版覆盖本地（干净快进下载中）→ 冻结输入。两个都在下一次 open / create / close 归零。
  let worldReplaced = false, replacing = false;
  const resetWorld = (): void => { worldReplaced = false; replacing = false; reloadAfterPersist = false; };
  let refreshInFlight = false;
  let lastPersistMs = 0;   // 上次整包落盘（打包 + 写）耗时 → 本地防抖随体重放缓（ADR-0015 b）
  let encrypted = false, locked = false;   // 工程整包加密（store 透明层）：locked = 加密且未解锁 → 空白只读，锁图标 = 手势才弹密码
  const userReadOnly = (): boolean => session?.project.readOnly ?? false;   // 修改锁跟着作品（graph.json readOnly；user 2026-09-10「zip 锁跟着作品」——成品不想被误改，不是本机名单）

  const syncBack = () => { session?.setBack(back); };
  const pushBack = (n: string) => { back.push(n); if (back.length > 50) back.shift(); forward = []; syncBack(); };   // 新导航 = 前进栈作废
  const popBack = (): string | undefined => { const v = back.pop(); syncBack(); return v; };
  /** 树操作换了谁的路径（改名 / 搬家 / 废弃，子树里每页一条）：回退 / 前进栈和参考窗的链接卡跟着改。每个会动树的动作做完都调一次。 */
  const applyMoved = (): void => {
    const moves = (session?.drainMoved() ?? []).filter((m) => m.from !== m.to);
    for (const m of moves) { renameInBack(m.from, m.to); d.references?.pageRenamed(m.from, m.to); }
    if (!moves.length || !session!.canMutate()) return;
    const old = session!.current() ? session!.currentText() : "", { pages, count } = session!.followMoves(moves);   // 正文里图和链接的地址跟着改（v4.0.24）
    for (const p of pages.keys()) d.references?.pageChanged(p);
    const cur = session!.current(), at = cur ? pages.get(cur) : undefined;
    if (at && d.editorEl.value === old) {   // 开着的就是这一页：框里换上改好的字，光标还在原来那个字后面
      const { selectionStart: a, selectionEnd: b } = d.editorEl;
      d.editorEl.value = session!.currentText(); d.onTextLoaded?.();
      try { d.editorEl.setSelectionRange(at(a), at(b)); } catch { /* ignore */ }
    }
    if (count) d.setStatus(t("edge.addressesFollowed", { n: count }));
  };
  /** 报错翻成人话：那个位置已有同名的页 = 界面文案；别的照原样。 */
  const sayErr = (e: unknown): string => (e instanceof NameTakenError ? t("edge.nameTaken") : errMsg(e));
  const renameInBack = (from: string, to: string) => { let hit = false; back = back.map((n) => (n === from ? (hit = true, to) : n)); if (hit) syncBack(); forward = forward.map((n) => (n === from ? to : n)); };
  const active = () => !!session && !!home;
  const canEdit = () => active() && !locked && !worldReplaced && !replacing && session!.canMutate();   // 改动能不能做 = session 说了算（锁在工件层）；locked = 加密未解锁
  const isOffline = () => !cloudOnline();   // 2026-11-03：选了「离线继续」也算离线
  const displayName = (): string | null => (home ? (home.kind === "store" ? parseDocName(home.name).stem : home.home.fileName.replace(/\.webxiaoheiwu\.zip$/i, "")) : null);
  const name = (): string | null => (home?.kind === "store" ? home.name : null);
  function syncKind(): SyncKind {
    if (!active()) return "none";
    if (locked) return "locked";
    if (session!.readOnly) return "unavailable";
    if (home!.kind === "local") return "local";
    if (!d.isSignedIn()) return "local";
    const dirty = pushPending || !!localTimer || session!.dirty;
    return dirty ? (isOffline() ? "offline" : "unsynced") : "clean";
  }
  function stateText(): string { return home?.kind === "local" ? (home.home.canWriteBack ? t("project.localWriteBack") : t("project.localDownloadOnly")) : ""; }

  // ── 章节名框 = 当前节点名（改了就是改名；撞名响亮、不吞）──
  const currentKind = (): NodeKind | null => { const c = session?.current(); return c ? nodeKind(c) : null; };
  /** 新页缺省是哪一种正文页 = 跟当前页一样（v4.0.1；没有设置项）。图片页 / 没有当前页 = 纯文本。 */
  const currentTextExt = (): TextExt => (currentKind() === "md" ? "md" : "txt");
  const stemOf = (n: string): string => { const i = n.lastIndexOf("."); return i > 0 ? n.slice(0, i) : n; };
  /** 章节名框 = 窄接口（v2.1.13）：合成态里 Enter/Esc 不是命令；回写只在值真变时写、光标放回原处。 */
  const focusText = (): void => { if (d.focusText) d.focusText(); else d.editorEl.focus(); };
  const titleField = bindTextField(d.titleEl, {
    onInput: () => { if (!canEdit()) { syncTitle(); return; } d.onTitleResize?.(); d.setState(stateText(), { unsynced: d.isSignedIn() && home?.kind === "store" }); },   // 打字中途**不提交不回写**（以前 500ms 就改名 + 回写 .value → iOS 系统输入法删字时光标跳 / 空格被吃 / 组字被打断；user 2026-09-26）
    onEnter: () => { if (commitTitle()) focusText(); },
    onEscape: () => { syncTitle(); focusText(); },
    onBlur: () => { if (!commitTitle()) syncTitle(); },   // 离开框 = 提交；没落成（撞名 / 非法）→ 回显真名，别留个假名字在屏上
  });
  // 收起显示（v3.1.2）：不在编辑时框里可以是收起日期的名字；titleFolded = 框里现在不是完整页名 → commitTitle 绝不拿它当改名（落盘 / 换页的 commitEditor 在框外也会调）。
  let titleFolded = false;
  const fullTitle = (cur: string): string => (nodeKind(cur) === "image" ? stemOf(pathName(cur)) : nodeDisplayName(cur));
  function syncTitle(): void {
    const cur = session?.current() ?? null; const full = cur ? fullTitle(cur) : "";
    const shown = cur && d.foldTitle && document.activeElement !== d.titleEl ? d.foldTitle(full) : full;
    titleFolded = shown !== full;
    titleField.setValue(shown); d.onTitleResize?.();
  }
  d.titleEl.addEventListener("focus", () => { if (titleFolded) syncTitle(); });   // 点进框 = 换回完整页名（focus 在 .focus() 里同步触发，focusTitle 的全选在它之后）
  /** 把章节名框里的字落成改名。返回 true = 名字已与框一致（含「没改」/ 合成中先不动）；false = 没落成（撞名/非法），框保留用户打的字让人改。 */
  /** 参考窗（ADR-0016）：换书 / 关书时把参考目录交出去；打不开的书 / 关书 = 空表。 */
  function applyReferences(): void { d.references?.apply(session?.project.references ?? new Map()); }
  /** 参考窗里加 / 删 / 挪了卡（宿主适配层调）：算正经改动，标脏 + 走落盘节律。 */
  function noteReferencesChanged(): void {
    if (!session || locked || !canEdit()) return;
    session.touchReferences();
    scheduleLocalSave(); schedulePush();
    d.setState(stateText()); d.onChanged();
  }
  /** 书级偏好（行宽 / 字体 / 导出设置）改了：经 session 动词写进 editor-state 并标脏，走和正文一样的落盘 / 推云节律（F-23）。没书 = 不做（txt 稿的草稿值归调用方）。 */
  function setBookPrefs(patch: EditorPrefsPatch): void {
    if (!session) return;
    session.setEditorPrefs(patch);
    if (!canEdit()) return;   // 锁着 / 太新 / 替换中：session 只改了内存，不落盘
    scheduleLocalSave(); schedulePush();
    d.setState(stateText(), { unsynced: d.isSignedIn() && home?.kind === "store" }); d.onChanged();
  }
  function commitTitle(): boolean {
    if (titleField.composing()) return true;   // 系统输入法正在组字：半截拼音不是名字，等它上屏（blur / Enter 再来）
    if (titleFolded) return true;   // 框里是收起显示的名字，不是人打的（v3.1.2）
    if (!canEdit()) return true;
    const cur = session!.current(); if (!cur) return true;
    const raw = d.titleEl.value.replace(/[\r\n]+/g, " ");
    if (!raw.trim() || raw === fullTitle(cur)) { syncTitle(); return true; }   // 空 = 不改名（有名保名）；框里就是现在的名字 = 没改过（v4.0.1：别拿显示名重新推一遍扩展名）
    const nn = renamedNodeName(cur, raw);   // 改名不换页的种类（v4.0.1）
    if (!nn) { d.setStatus(t("edge.badName"), { error: true }); return false; }
    if (nn === pathName(cur)) { syncTitle(); return true; }
    if (session!.siblingTaken(cur, nn)) { d.setStatus(t("edge.nameTaken"), { error: true }); return false; }   // 只和同一层的兄弟比（不带扩展名）
    commitTextarea();   // 框里的字先收进书：下面要照着它改地址
    try { session!.rename(cur, nn); } catch (e) { d.setStatus(sayErr(e), { error: true }); return false; }
    applyMoved();
    syncTitle(); scheduleLocalSave(); d.onChanged();
    return true;
  }
  /** 让编辑器自己起名：焦点到章节名框并全选（新节点 / 分裂后）。 */
  function focusTitle(): void { try { d.titleEl.focus(); d.titleEl.select(); } catch { /* ignore */ } }

  // ── 落盘节律 ──
  function commitTextarea(): void {
    if (!(canEdit() && session!.current() && currentKind() !== "image")) return;
    if (d.ownsTextarea && !d.ownsTextarea()) { reportError(new Error(`[book] refusing to take the textarea into "${name() ?? displayName() ?? "?"}": the text-draft editor still owns it`), "error"); return; }   // 第三层（v3.0.19）：丁成立时永远不触发
    const cur = session!.current()!;
    const figures = (): string => (currentKind() === "md" ? [...session!.figures()].join("\n") : ""), before = figures();
    if (session!.setCurrentText(d.editorEl.value)) d.references?.pageChanged(cur);   // 链接了这一页的参考卡要重取（ADR-0016）
    if (figures() !== before) queueMicrotask(() => { if (active()) d.onChanged(); });   // 正文里多用、少用了一张图：目录和子节里它的位置跟着变（v4.0.25）
  }   // 图片页的 textarea 是空壳，绝不提交   // 打不开的书 = 空 session 没有当前页，别把 textarea 提交进去（2026-09-10 审计抓到「no current node」）
  /** 切节点 / 落盘前：章节名框 + 正文都先落进内存图。force=false（定时落盘 / 推云）：章节名框还聚焦着就别碰它——半截名字不是名字，离开框自会提交（v2.1.13）。 */
  function commitEditor(force = true): void { if (force || document.activeElement !== d.titleEl) commitTitle(); d.pendingPages?.(); commitTextarea(); }
  // v3.0.21（统筹重审裁定七补，B）：会话干净时，强制写能改掉的只有不标脏的看法状态（editor-state：导航位置 / 回退栈 / 参考窗显隐和位置 / 排版档…）。
  //   开书成功时、每次真写了之后记下它序列化的样子（只放内存）；保存钮强制推之前比一下：一样 = 一个字节都不写、不推（不用重新打包、不用比密文，加密书一样有效）。
  //   判错的两个方向都无害：该写没写 = 这一次看法状态没带上去、下次再按还会带；不该写写了 = 和以前一样。脏的书的正常保存路径不看它。
  //   没比进来的：参考窗目录（flush 顺手收的翻页 / 滚动）——比不到 = 这一次没带上去，同样无害。
  let viewSaved: string | null = null;
  const viewNow = (): string | null => (session ? JSON.stringify(session.project.editorState) : null);
  /** 保存钮强制推之前问：这一次强制写会不会写出和上次落盘 / 开书时不一样的东西。没记过 = 当会（和以前一样写）。 */
  function forceWouldWrite(): boolean { const v = viewNow(); return v === null || viewSaved === null || v !== viewSaved; }
  async function persist(push: boolean, force = false): Promise<void> {
    if (persistInFlight) await persistInFlight;
    const g = gen;
    const run = (async () => {
      if (g !== gen || !active() || session!.readOnly) return;
      if (worldReplaced || replacing) return;   // 旧世界不写回（见上「世界线守卫」）：takeCloud 之后排着队的本地落盘一旦写下去，本地就又变回旧版本、下次推送静默盖掉云端赢家
      commitEditor(false);   // 节律落盘：不打断正在编辑的章节名
      if (home!.kind === "local") {
        if (!session!.dirty) return;
        const r = await session!.flush(false);
        if (g !== gen) return;
        if (r.wrote) d.setStatus(home!.home.canWriteBack ? t("project.saved") : t("project.downloaded"));
        return;
      }
      const t0 = performance.now();
      const viewAtWrite = viewNow();   // 这一次写进去的看法状态（flush 里打包的就是此刻的 editor-state）
      const r = await session!.flush(push, { force: push && (pushPending || force) });
      if (r.wrote) viewSaved = viewAtWrite;   // 推云：本地落盘已清 dirty，同一份字节还得以 tryPush 交给库（否则永远推不出去）；force = 手动保存顺手捞（不标脏的 editor-state：参考窗显隐 / 排版档 / 导航）
      if (r.wrote && !push) lastPersistMs = performance.now() - t0;   // 只量本地落盘（推云那次含网络，不算体重）
      if (g !== gen) return;
      if (r.wrote && push) diagNote("book", `push "${home!.name}": ${r.pushed ? "pushed" : `not pushed (${r.reason ?? "?"})`}${r.resolution ? ` resolution=${r.resolution}` : ""} in ${Math.round(performance.now() - t0)}ms`);
      if (r.wrote) { if (push) { if (r.pushed) { pushPending = false; pushFailures = 0; } else pushPending = true; } else pushPending = true; }
      if (r.wrote && r.resolution === "takeCloud") await worldWasReplaced();   // 世界线换了（冲突面选了云端）：本地 IDB 已是云端版本，内存图还是旧的 → persist 链外整体重开（2026-08-25 案卷同款，txt 编辑器早有，书模式以前吞掉）
    })();
    persistInFlight = run;
    try { await run; } finally { if (persistInFlight === run) persistInFlight = null; }
  }
  /** 本地那一本刚被云端版本换掉（冲突面选了云端）。库备份进备份箱的是上一次落盘的那一版；那之后内存图里又有的改动（上传途中打的字 / 切页时收进去的字 / 加的页）
   *  不在里面 → 把屏上这一整本另存成一本新书留底，然后封住旧世界、等 persist 链外整体重开。 */
  async function worldWasReplaced(): Promise<void> {
    const n = name(), s = session;
    if (localTimer) { clearTimeout(localTimer); localTimer = null; }
    try { commitEditor(false); } catch (e) { reportError(e, "log"); }   // 屏上的字先收进内存图（此刻还能改）
    worldReplaced = true; reloadAfterPersist = true;
    applyReadOnly();
    if (!n || !s || !s.dirty) return;
    try { const saved = await rescueBook(n, await s.toBlob(), { encrypted }); d.setStatus(t("rescue.saved", { name: parseDocName(saved).stem })); d.onChanged(); }
    catch (e) { reportError(e); d.setStatus(t("rescue.failed", { e: errMsg(e) }), { error: true }); }
  }
  /** 本地落盘（不等防抖）：切页 / 防抖到点 共用。落完照旧排推云（推云节律不变——切页只是把本地那一步提前，不额外推云；ADR-0015 d）。 */
  function saveLocalNow(): void {
    if (localTimer) { clearTimeout(localTimer); localTimer = null; }
    if (home?.kind === "local") return;   // 无地：不自动写回/下载，用户 Ctrl+S / 保存钮显式触发（下载不能每 200ms 一次）
    void persist(false).then(() => { d.setState(stateText(), { unsynced: pushPending && d.isSignedIn() }); if (d.isSignedIn()) schedulePush(); })
      .catch((e) => { reportError(e); d.setStatus(t("st.saveFailed", { e: errMsg(e) }), { error: true }); });
  }
  /** 防抖随体重放缓（ADR-0015 b）：200 ms 起，按上次落盘耗时 ×5 插值，封顶 3 s；增量重打（a）之后大多数书仍停在 200 ms。 */
  function scheduleLocalSave(): void {
    if (localTimer) clearTimeout(localTimer);
    localTimer = setTimeout(() => { localTimer = null; saveLocalNow(); }, bookLocalDebounceMs(lastPersistMs));
  }
  /** 切页即落盘（ADR-0015 d；图片 session 报告转述 user「换页 = 触发本地落盘不触发推云」）：有挂着的防抖或已脏 → 立刻本地落盘，不碰推云节律。 */
  function flushOnPageChange(): void { if (home?.kind !== "store") return; if (localTimer || session?.dirty) saveLocalNow(); }
  function schedulePush(extraDelayMs = 0): void {
    if (!d.isSignedIn() || home?.kind !== "store") return;
    const now = Date.now(); if (firstDirtyAt === 0) firstDirtyAt = now;
    if (pushTimer) clearTimeout(pushTimer);
    const target = Math.min(now + PUSH_DEBOUNCE_MS, firstDirtyAt + PUSH_HEARTBEAT_MS) + extraDelayMs;
    pushTimer = setTimeout(() => { void pushNow(); }, Math.max(0, target - now));
  }
  /** opts.force：干净态也写 + 推（手动保存「顺手捞」，user 2026-09-30「editor state 比如参考窗的显示隐藏，如果我手动点了保存也会触发上传」；对齐 WeebPaint smartSaveAndPush 不看脏一律 saveAndPush）。 */
  async function pushNow(opts: { force?: boolean } = {}): Promise<void> {
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    firstDirtyAt = 0;
    if (!canEdit()) return;
    if (home!.kind === "local") {
      if (localTimer) { clearTimeout(localTimer); localTimer = null; }
      try { await persist(false); }
      catch (e) { if (e instanceof LocalWriteDeniedError) { reportError(e, "log"); d.setStatus(t("project.writeBackDenied"), { error: true }); } else { reportError(e); d.setStatus(t("st.saveFailed", { e: errMsg(e) }), { error: true }); } }
      d.onChanged(); return;
    }
    // v3.0.21（统筹重审裁定七；施工单第 5 条的根）：未登录 / 离线也守「不脏不推」——persist(false) 真写了才在里面立欠推（会话不脏 = 不写）；
    //   以前这里无条件 pushPending = true：没人改过的书一过这条路就欠着推，网一「通」就被 flush(force) 重新打包推上去、网盘比它新时弹冲突面。
    if (!d.isSignedIn() || isOffline()) { if (localTimer) { clearTimeout(localTimer); localTimer = null; } try { await persist(false); } catch (e) { reportError(e, "log"); } d.setState(stateText(), { unsynced: d.isSignedIn() && pushPending }); return; }
    if (localTimer) { clearTimeout(localTimer); localTimer = null; }
    const g = gen;
    try {
      await persist(true, !!opts.force);
      if (g !== gen) return;
      if (reloadAfterPersist) { reloadAfterPersist = false; await reopenFromStore("takeCloud"); return; }
      d.setState(stateText(), { unsynced: pushPending });
      if (pushPending) schedulePush();
    } catch (e) {
      if (g !== gen) return;
      pushFailures++; reportError(e, pushFailures === 1 ? "warning" : "log");
      d.setStatus(t("st.syncFailed", { e: errMsg(e) }), { error: true });
      pushPending = true; schedulePush(Math.min(PUSH_DEBOUNCE_MS * 2 ** Math.min(pushFailures, 5), 5 * 60_000));
    }
  }
  async function flushLocal(): Promise<void> {
    if (persistInFlight) { try { await persistInFlight; } catch { /* reported */ } }
    if (localTimer) { clearTimeout(localTimer); localTimer = null; }
    if (!canEdit() || home!.kind === "local") { commitEditor(); return; }
    try { await persist(false); } catch (e) { reportError(e); }
  }
  function noteExternalEdit(): void { if (!canEdit()) return; scheduleLocalSave(); d.setState(stateText(), { unsynced: d.isSignedIn() }); }
  d.editorEl.addEventListener("input", () => { if (!canEdit()) return; scheduleLocalSave(); d.setState(stateText(), { unsynced: d.isSignedIn() && home?.kind === "store" }); });

  // ── 打开 / 关闭 ──
  let imageUrl: string | null = null;
  function hideImage(): void { if (imageUrl) { URL.revokeObjectURL(imageUrl); imageUrl = null; } d.imageEl.removeAttribute("src"); d.imageBox.hidden = true; d.imageBox.classList.remove("natural"); delete document.body.dataset.pageKind; }
  function showImage(name: string, bytes: Uint8Array): void {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: IMAGE_MIME[nodeExt(name)] ?? "application/octet-stream" }));
    d.imageEl.src = imageUrl; d.imageBox.hidden = false; d.imageBox.classList.remove("natural");
    d.imageMeta.textContent = d.imageMetaText({ name, w: 0, h: 0, bytes: bytes.length });
    d.imageEl.onload = () => { d.imageMeta.textContent = d.imageMetaText({ name, w: d.imageEl.naturalWidth, h: d.imageEl.naturalHeight, bytes: bytes.length }); };
    document.body.dataset.pageKind = "image";
  }
  d.imageEl.addEventListener("click", () => { d.imageBox.classList.toggle("natural"); });   // 点击切 fit / 1:1（双指以后再说）
  function loadCurrentIntoEditor(): void {
    const s = session!;
    const cur = s.current();
    if (cur && nodeKind(cur) === "image") { d.editorEl.value = ""; showImage(cur, s.currentBytes() ?? new Uint8Array(0)); }
    else { hideImage(); d.editorEl.value = s.currentText(); }
    d.onTextLoaded?.();
    applyReadOnly();
    syncTitle();
    try { d.editorEl.selectionStart = d.editorEl.selectionEnd = 0; } catch { /* ignore */ }
    d.sheet.scrollTop = 0;
  }
  function applyReadOnly(): void {
    const ro = (session?.readOnly ?? false) || userReadOnly() || worldReplaced || replacing;
    d.editorEl.readOnly = ro; d.editorEl.classList.toggle("locked", ro);
    d.titleEl.readOnly = ro; d.titleEl.classList.toggle("locked", ro);
  }
  /** 顶栏笔图标：切修改锁（进 graph.json，跟着作品走）。先落盘再切；切完立即写回/推云（锁着时 pushNow 的 canEdit 门会挡，所以直接 persist）。 */
  async function toggleReadOnly(): Promise<void> {
    if (!session || locked || session.readOnly) return;
    await flushLocal();
    try { session.setReadOnly(!userReadOnly()); } catch (e) { d.setStatus(errMsg(e), { error: true }); return; }
    applyReadOnly(); d.setState(stateText()); d.onChanged();
    try { await persist(home!.kind === "store" && d.isSignedIn() && !isOffline()); }
    catch (e) { reportError(e); d.setStatus(t("st.saveFailed", { e: errMsg(e) }), { error: true }); }
    if (reloadAfterPersist) { reloadAfterPersist = false; await reopenFromStore("takeCloud"); return; }   // 这一推也可能撞冲突面
    d.setState(stateText(), { unsynced: pushPending && d.isSignedIn() }); d.onChanged();
  }
  /** 旧的平铺书（graph 2.x）读进来之后：参考窗里指向书内页的卡按新路径改；有页要改名 → 问人，没同意 = 这一次只读。只搬进文件夹的不问、不标脏（下次保存按新结构写）。 */
  async function settleUpgrade(s: ProjectSession, stillOurs: () => boolean): Promise<void> {
    const up = s.upgrade(); if (!up) return;
    for (const [from, to] of up.paths) if (from !== to) d.references?.pageRenamed(from, to);
    if (!up.renamed.length) return;
    const ok = d.confirmUpgradeRenames ? await d.confirmUpgradeRenames(up.renamed) : false;
    if (!stillOurs()) return;
    if (ok) { s.acceptUpgrade(); scheduleLocalSave(); }
    else { s.refuseUpgrade(); d.setStatus(t("project.upgradeReadOnly"), { error: true }); }
    d.onChanged();
  }
  function reportOpen(r: OpenResult): boolean {
    if (r.kind === "ok") {
      if (r.warnings.length) reportError(new Error("[project] open warnings: " + r.warnings.join("; ")), "log");
      if (r.newerThanApp.length) d.setStatus(t("project.newerMinor"));   // 格式纪律：minor 比本版新 = 能开能存，告诉一次，不拦
      return true;
    }
    if (r.kind === "too-new") { d.setStatus(t("project.tooNew", { v: `${r.stamp.major}.${r.stamp.minor}.${r.stamp.patch}` }), { error: true }); reportError(new Error(`[project] too-new ${r.component} ${r.stamp.major}.${r.stamp.minor}.${r.stamp.patch}`), "log"); return true; }
    d.setStatus(t(r.kind === "corrupt" ? "project.corrupt" : r.kind === "not-project" ? "project.notProject" : "project.unavailable"), { error: true });
    return false;
  }
  /** 编辑框现在交不交得到书手上（v3.0.19 丁在书这一头的绊线；2026-11-10 Claude Fable 5.2 审稿时加，对着文本稿那头 show() 开头的那一句）。
   *  文本稿编辑器没放下 = 不接，这一次开书作废（和「被更新的 open 抢先」同一个结局）。
   *  会走到这里的时序（实测：probe/open-swap/close-window.mjs，端到端「换稿 ㉑」）：书开着、有没存的字 → 一次「去文本稿」还在关这本书（存盘那一下）→ 又来一次「开另一本书」。
   *  后一次看见文本稿编辑器还放下着，不用再放；前一次关完书就把它叫醒、开自己的稿——它那时还没开始读，后一次没有东西可以取消。
   *  两边读完都往编辑框里摆；然后进书库，文本稿编辑器把书的那一页存到自己那一篇名下。在这里拦：先到的文本稿留下，后来的这本书不开（人再点一次）。 */
  function textareaIsOurs(what: string): boolean {
    if (!d.ownsTextarea || d.ownsTextarea()) return true;
    diagNote("book", `not opening ${what}: the text-draft editor holds the textarea (a switch to a text draft that started earlier got there first)`);
    return false;
  }
  function enterLocked(projectName: string): void {
    home = { kind: "store", name: projectName }; session = createProjectSession({ references: d.references, read: readProjectBlob, write: (n, blob, o) => saveProjectBlob(n, blob, { push: o.push }) });
    encrypted = true; locked = true; back = []; forward = []; pushPending = false; viewSaved = null;
    setActiveDoc(projectName); deviceKvSet(KV_LAST_OPEN, projectName);
    hideImage();
    d.editorEl.value = ""; d.onTextLoaded?.(); d.editorEl.readOnly = true; d.editorEl.classList.add("locked");
    d.titleEl.value = ""; d.titleEl.readOnly = true; d.titleEl.classList.add("locked");
    d.setState(""); d.onChanged();
  }
  /** promptUnlock：只有用户手势（图库点开 / 锁图标）才弹密码框——「加密永不自动弹框」。 */
  async function openStore(projectName: string, opts: { promptUnlock?: boolean } = {}): Promise<boolean> {
    d.onBeforeLoad?.(); await flushLocal();
    const g = ++gen; resetWorld();
    encrypted = false; locked = false;
    try { encrypted = await isDocEncrypted(projectName); } catch { encrypted = false; }
    if (g !== gen) return true;   // 被更新的 open 抢先：不是失败，调用方别退回新稿
    if (encrypted && !d.isUnlocked()) {
      if (!textareaIsOurs(`"${projectName}" (locked)`)) return true;
      enterLocked(projectName);
      if (!opts.promptUnlock) return true;
      const ok = await d.ensureUnlocked();
      if (g !== gen) return true;
      if (!ok) return true;
    }
    const s = createProjectSession({ references: d.references, read: readProjectBlob, write: (n, blob, o) => saveProjectBlob(n, blob, { push: o.push }) });
    d.setStatus(t("st.loading"));
    const r = await s.open(projectName);
    // 纯云端的加密书、这台第一次开：上面那次看的是还没有的本地字节 = 假，open 才拉下来（同 docs.ts readDoc；2026-11-03 工单 D2）
    if (!encrypted) { try { encrypted = await isDocEncrypted(projectName); } catch { /* 下面按打开结果走 */ } }
    if (g !== gen) return true;
    if (!textareaIsOurs(`"${projectName}"`)) return true;
    diagNote("book", `open "${projectName}": ${r.kind}${r.kind === "ok" ? ` pages=${s.project.contents.size}` : ""} encrypted=${encrypted}`);
    home = { kind: "store", name: projectName }; session = s; locked = false; back = [...s.project.editorState.back]; forward = []; pushPending = false; pushFailures = 0; firstDirtyAt = 0;
    viewSaved = r.kind === "ok" ? viewNow() : null;   // v3.0.21：开书成功 = 盘上的看法状态就是这一份   // 回退栈跟着书回来
    setActiveDoc(projectName); deviceKvSet(KV_LAST_OPEN, projectName);
    if (r.kind === "unavailable" && encrypted) { enterLocked(projectName); d.setStatus(t("st.wrongPasswordOrLocked"), { error: true }); return true; }   // 密码解不开这份（别的密码）
    const ok = reportOpen(r);
    if (ok && r.kind === "ok") d.setStatus("");   // 收掉「加载中…」
    applyReferences();
    if (ok && r.kind === "ok") { await settleUpgrade(s, () => g === gen && session === s); if (g !== gen || session !== s) return true; }
    loadCurrentIntoEditor(); d.setState(stateText()); d.onChanged();
    return ok;
  }
  /** 从 store 整体重开当前书（云端快进 / takeCloud 之后）：留在原来那一页（还在的话）、光标与滚动尽量放回；回退栈按书里的 editor-state 回来。 */
  async function reopenFromStore(why: string): Promise<void> {
    const n = name(); if (!n) return;
    const prevPage = session?.current() ?? null;
    const caret = d.editorEl.selectionStart ?? 0, scrollTop = d.sheet.scrollTop;
    diagNote("book", `reload "${n}" (${why})`);
    await openStore(n);
    if (name() !== n || !session || locked) return;
    if (prevPage && session.exists(prevPage) && session.current() !== prevPage) { try { session.jump(prevPage); } catch { /* fall back to whatever page the book opened at */ } loadCurrentIntoEditor(); d.onChanged(); }
    if (session.current() === prevPage) { try { const max = d.editorEl.value.length; d.editorEl.selectionStart = d.editorEl.selectionEnd = Math.min(caret, max); d.sheet.scrollTop = scrollTop; } catch { /* ignore */ } }
  }
  /** 事件驱动「干净快进」（focus / online / 前台轮询 / 登录后；镜像 txt 编辑器 refreshIfClean）：本地干净 ∧ 云端有新版 → 库拉新版覆盖本地 → 整体重开留在原页；
   *  有本地未推字节 / 正在落盘 / 锁着 / 离线 → 不动（脏永不被静默覆盖是库的红线，这里只是不白跑）。2026-09-26 之前书模式这一面是空操作（只有 txt 稿有）——
   *  别的设备改了书，这台打开着就永远看不到，书库角标一直「云端更新」（user 真机「旧书卡在下载」）。 */
  /** 回库的终态串（闸门要分「问成了」和 cloud-error）；没去问 = undefined。 */
  async function refreshIfClean(): Promise<string | undefined> {
    if (!active() || home!.kind !== "store" || locked || !d.isSignedIn() || isOffline()) return undefined;
    if (refreshInFlight || persistInFlight || localTimer || pushPending || session!.dirty || session!.readOnly || worldReplaced) return undefined;
    const n = name()!; const g = gen; refreshInFlight = true;
    let froze = false;
    try {
      // 库只认得已经落盘的脏；还停在编辑器 / 内存图里的改动由 localDirty 告诉它。库决定替换的那一刻（onReplaceStart，同步）冻结输入直到新版载入——
      //   下载途中打进去的字会被整本覆盖且不进备份箱（2026-09-29 端到端测试复现；书带图片时下载要好几秒）。
      const editorDiffers = (): boolean => { const c = session?.current(); return !!c && nodeKind(c) !== "image" && d.editorEl.value !== session!.currentText(); };
      const r = await pullProjectIfClean(n, {
        localDirty: () => !!localTimer || !!persistInFlight || pushPending || (session?.dirty ?? false) || editorDiffers(),
        onReplaceStart: () => { froze = true; replacing = true; applyReadOnly(); d.onReplacing?.(true); },
      });
      if (g !== gen) return undefined;
      if (r.status && !["in-sync", "dirty-skip", "offline"].includes(r.status)) diagNote("book", `refresh "${n}": ${r.status}${r.reason ? ` (${r.reason})` : ""}`);   // 60 s 轮询的常态不刷黑匣子；只记真动了 / 拉失败 / 云端没了
      if (r.status === "fast-forwarded") { await reopenFromStore("fast-forwarded"); d.setStatus(t("st.loadedCloudLatest", { time: new Date().toLocaleTimeString("zh-CN", { hour12: false }) })); }
      else if (r.status === "cloud-absent") d.setStatus(t("st.cloudGone"), { error: true });
      return r.status;
    } catch (e) { reportError(e, "log"); return "cloud-error"; }
    finally { refreshInFlight = false; if (froze) { replacing = false; applyReadOnly(); d.onReplacing?.(false); } }   // 重开（openStore）已把 replacing 归零；没换成时这里解冻
  }
  /** 工程文件在 store 里改了名（顶栏改名）：只换身份，不重开、不重载正文、回退栈不丢。 */
  function adoptName(newName: string): void {
    if (!session || home?.kind !== "store") return;
    home = { kind: "store", name: newName }; session.adoptName(newName);
    setActiveDoc(newName); deviceKvSet(KV_LAST_OPEN, newName);
    d.onChanged();
  }
  /** 锁图标 / 锁卡手势：重开并弹密码。 */
  async function unlock(): Promise<boolean> { const n = name(); if (!n || !locked) return false; return openStore(n, { promptUnlock: true }); }
  /** 顶栏加密开关（镜像 txt 编辑器 toggleEncryption）：明文 → 封（名字不动）；加密 → 确认 → 解封。 */
  async function toggleEncryption(confirmDecrypt: () => Promise<boolean>, busy: <T>(label: string, fn: () => Promise<T>) => Promise<T>): Promise<void> {
    const n = name(); if (!n || home?.kind !== "store") return;
    if (locked) { await unlock(); return; }
    await flushLocal();
    if (!encrypted) {
      if (!(await d.ensureUnlocked())) return;
      let sealed = false;
      try { await busy(t("busy.encrypting"), () => encryptDoc(n)); sealed = true; encrypted = true; }
      catch (e) { reportError(e); d.setStatus(t("st.encryptFailed", { e: errMsg(e) }), { error: true }); }
      if (sealed) d.setStatus(t("st.encryptedKeepName", { time: new Date().toLocaleTimeString("zh-CN", { hour12: false }), name: parseDocName(n).stem }));   // 名字不动（2026-09-26 user「加密不改名同意」，ADR-0007 修订：漏不漏标题由用户逐篇自决，对齐 WeebPaint）
      d.onChanged();
      return;
    }
    if (!(await confirmDecrypt())) return;
    try { const r = await busy(t("busy.decrypting"), () => decryptDoc(n)); encrypted = false; d.setStatus(t("st.decrypted", { time: new Date().toLocaleTimeString("zh-CN", { hour12: false }), status: r.status })); }
    catch (e) { reportError(e); d.setStatus(t("st.decryptFailed", { e: errMsg(e) }), { error: true }); }
    d.onChanged();
  }
  d.onLockChange((unlocked) => { if (!unlocked && active() && encrypted && home?.kind === "store") { const n = name()!; void flushLocal().then(() => { if (name() === n) enterLocked(n); }); } });
  async function openLocal(lh: LocalHome): Promise<boolean> {
    d.onBeforeLoad?.(); await flushLocal();
    const g = ++gen; resetWorld();
    const s = createProjectSession({ references: d.references, read: () => lh.read(), write: async (_n, blob) => { await lh.write(blob); return { pushed: false }; } });
    const r = await s.open(lh.fileName);
    if (g !== gen) return true;
    if (!textareaIsOurs(`local book "${lh.fileName}"`)) return true;
    home = { kind: "local", home: lh }; session = s; back = [...s.project.editorState.back]; forward = []; pushPending = false; encrypted = false; locked = false; viewSaved = null;
    setActiveDoc(null); deviceKvSet(KV_LAST_OPEN, null);   // 本机工程不跨启动记忆（句柄不持久）
    const ok = reportOpen(r);
    applyReferences();
    if (ok && r.kind === "ok") { await settleUpgrade(s, () => g === gen && session === s); if (g !== gen || session !== s) return true; }
    loadCurrentIntoEditor(); d.setState(stateText()); d.onChanged();
    return ok;
  }
  /** 新建（store）：调用方已 createProjectDoc 得到身份；这里开一个空工程带首节点。 */
  async function createInStore(projectName: string, firstNode: string, opts: { encrypted?: boolean } = {}): Promise<void> {
    d.onBeforeLoad?.(); await flushLocal();
    const g = ++gen; resetWorld();
    if (!textareaIsOurs(`new book "${projectName}"`)) return;   // 书已经建在书库里了，只是不接手编辑框
    const s = createProjectSession({ references: d.references, read: readProjectBlob, write: (n, blob, o) => saveProjectBlob(n, blob, { push: o.push }) });
    s.create(projectName, firstNode);
    home = { kind: "store", name: projectName }; session = s; back = []; forward = []; pushPending = false; encrypted = !!opts.encrypted; locked = false; viewSaved = null;   // 新书：第一次落盘时记   // 调用方已先封再存（库按已存字节继续封）
    setActiveDoc(projectName); deviceKvSet(KV_LAST_OPEN, projectName);
    applyReferences();
    await s.flush(false);
    if (g !== gen) return;   // 落盘那一下里被关掉 / 又开了别的（v3.0.19）：书已在本机，别再往编辑框里摆它
    pushPending = true;   // 新书 = 云端还没有：待推（以前这里不标，15 s 后 pushNow 的 flush 因 session 不脏直接跳过，新书直到用户打第一个字才上云；2026-09-26 user 真机「新书一直卡在上传」链条之一）
    diagNote("book", `created "${projectName}" (local); signedIn=${d.isSignedIn()}`);
    loadCurrentIntoEditor(); d.setState(stateText(), { unsynced: d.isSignedIn() }); d.onChanged();
    if (d.isSignedIn()) schedulePush();
  }
  /** 书还没开着、但正在读的那一次作废（v3.0.19 丁：文本稿要接管编辑框了）。开着的书用 close()。 */
  function abandonOpen(): void { if (!active()) gen++; }
  async function close(): Promise<void> {
    if (!active()) return;
    await flushLocal();
    gen++; resetWorld();
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    home = null; session = null; back = []; forward = []; pushPending = false; encrypted = false; locked = false;
    applyReferences();
    hideImage();
    d.editorEl.readOnly = false; d.editorEl.classList.remove("locked");
    d.titleEl.value = ""; d.titleEl.readOnly = false; d.titleEl.classList.remove("locked");
  }

  // ── 导航（不标脏；目标必须有文件——占位符已废） ──
  function jump(target: string): void {
    if (!active()) return;
    if (!session!.exists(target)) { d.setStatus(t("edge.noSuchPage"), { error: true }); return; }
    commitEditor();
    const from = session!.current();
    let to: string;
    try { to = session!.jump(target); } catch (e) { d.setStatus(errMsg(e), { error: true }); return; }
    if (from && from !== to) pushBack(from);
    loadCurrentIntoEditor(); d.onChanged();
    flushOnPageChange();
  }
  /** 上一页 / 下一页 = 全树前序 DFS（ADR-0014 §6）：树首 / 树尾 / 散页 → 没有（钮灰）。 */
  const neighborhood = () => session?.neighborhood() ?? null;
  function prevPage(): boolean { const n = neighborhood()?.prev; if (!n) return false; jump(n); return true; }
  function nextPage(): boolean { const n = neighborhood()?.next; if (!n) return false; jump(n); return true; }
  function goBack(): boolean {
    if (!active()) return false;
    let prev = popBack(); while (prev && !session!.exists(prev)) prev = popBack();   // 历史里改名/删掉的名字跳过（jump 到不存在的名字会抛）
    if (!prev) return false;
    commitEditor();
    const cur = session!.current();
    try { session!.jump(prev); } catch { return false; }
    if (cur && cur !== prev) { forward.push(cur); if (forward.length > 50) forward.shift(); }   // 离开的那页进前进栈
    loadCurrentIntoEditor(); d.onChanged();
    flushOnPageChange();
    return true;
  }
  /** 前进 = 回退的逆：只在回退之后有货；任何新导航（jump / 加页 / 上下页）清空。不经 pushBack（那会清前进栈）。 */
  function goForward(): boolean {
    if (!active()) return false;
    let next = forward.pop(); while (next && !session!.exists(next)) next = forward.pop();
    if (!next) return false;
    commitEditor();
    const cur = session!.current();
    try { session!.jump(next); } catch { return false; }
    if (cur && cur !== next) { back.push(cur); if (back.length > 50) back.shift(); syncBack(); }
    loadCurrentIntoEditor(); d.onChanged();
    flushOnPageChange();
    return true;
  }
  /** spawn：选中文字 → 问名字（默认 = 选中首行前 12 字）→ 新节点带那段字、源稿里那段字移走（走 replaceRange 保 undo）、边从当前指向它（末尾）、光标跳过去。
   *  撞已有名 → 拒绝（并进别人的节点会把选中的字弄丢），改名在章节名框。user 2026-09-10「新建节点的时候不应该自动生成名字，而是让你输入吧」→ 分裂也问。 */
  async function spawnFromSelection(): Promise<boolean> {
    if (!canEdit()) return false;
    commitTitle();
    const el = d.editorEl; const start = el.selectionStart ?? 0, end = el.selectionEnd ?? 0;
    const sel = el.value.slice(start, end);
    if (!sel.trim()) { d.setStatus(t("edge.spawnNoSelection")); return false; }
    const raw = await d.askName(t("edge.spawnTitle"), defaultNodeName(sel), t("edge.spawnHint"));
    if (raw == null || !raw.trim() || !canEdit()) return false;
    const nn = normalizeNodeName(raw, currentTextExt());   // 分裂出去的字和原来那页是同一种写法
    if (!nn) { d.setStatus(t("edge.badName"), { error: true }); return false; }
    if (session!.childTaken(session!.current()!, nn)) { d.setStatus(t("edge.nameTaken"), { error: true }); return false; }
    const from = session!.current()!, pages = [...session!.project.contents.keys()];
    const moving = nodeKind(from) === "md" ? readdress(sel, { was: from, now: joinPath(childDir(from), nn), moved: new Map(), before: pages, after: pages }).text : sel;   // 搬到下一层文件夹，相对地址跟着换
    replaceRange(el, start, end, "");   // 源稿分裂：这段字移走（input 事件 → 本地节律）
    commitTextarea();
    session!.spawn(nn, moving);
    if (from) pushBack(from);
    scheduleLocalSave();
    loadCurrentIntoEditor(); d.onChanged();
    return true;
  }
  /** 「+ 兄弟」/「+ 子节」（当前页在树里）：新名当场建空文件并入树；已有散页 = 归档到这里；已在树里 = 位置不动、只跳过去（toast 说一声）。散页上的「+ 子节」退到 newNode（链出去）。 */
  function newTreePage(rawName: string, where: "sibling" | "child", ext: TextExt = currentTextExt()): boolean {
    if (!canEdit()) return false;
    const cur = session!.current(); if (!cur) return false;
    if (where === "sibling" && !session!.isInTree(cur)) return false;   // 不在主干上的页没有「+ 兄弟」；「+ 子节」哪一页都行
    const nn = normalizeNodeName(rawName, ext);
    if (!nn) { d.setStatus(t("edge.badName"), { error: true }); return false; }
    commitEditor();
    let r: { name: string; created: boolean; placed: boolean };
    try { r = where === "sibling" ? session!.newSibling(nn) : session!.newChild(nn); } catch (e) { d.setStatus(sayErr(e), { error: true }); return false; }
    applyMoved();
    if (!r.placed) d.setStatus(t("edge.alreadyInTree", { name: nodeDisplayName(r.name) }));
    else if (!r.created) d.setStatus(t("edge.archived", { name: nodeDisplayName(r.name) }));
    if (cur !== session!.current()) pushBack(cur);
    scheduleLocalSave();
    loadCurrentIntoEditor(); d.onChanged();
    return true;
  }
  const newSibling = (rawName: string, ext?: TextExt) => newTreePage(rawName, "sibling", ext);
  const newChild = (rawName: string, ext?: TextExt) => newTreePage(rawName, "child", ext);
  /** 改动动词的公共门：锁着 → toast 说原因；抛了 → toast；成了 → 落盘 + 重画。 */
  const guardEdit = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => { if (!canEdit()) { if (active() && !locked && userReadOnly()) d.setStatus(t("edge.lockedHint"), { error: true }); return false; } try { fn(...a); } catch (e) { applyMoved(); d.setStatus(sayErr(e), { error: true }); return false; } applyMoved(); scheduleLocalSave(); d.onChanged(); return true; };
  // ── 主干树的移动（ADR-0014 §8：菜单先行，拖拽等手感再议）──
  /** 上移 / 下移 / 升级 / 降级：到头 / 没有上一个兄弟 = no-op（toast 说一声，不算错）。 */
  function treeMove(target: string, op: "up" | "down" | "outdent" | "indent"): boolean {
    if (!canEdit()) { if (active() && !locked && userReadOnly()) d.setStatus(t("edge.lockedHint"), { error: true }); return false; }
    commitEditor();
    let moved = false;
    try { moved = op === "up" ? session!.treeUp(target) : op === "down" ? session!.treeDown(target) : op === "outdent" ? session!.treeOutdent(target) : session!.treeIndent(target); }
    catch (e) { d.setStatus(errMsg(e), { error: true }); return false; }
    if (!moved) { d.setStatus(t("edge.moveNoop")); return false; }
    scheduleLocalSave(); d.onChanged();
    return true;
  }
  /** 整层重排（v3.1.0，user 2026-12-01「拖拽排序子页」「一键自然排序」）：parent 的孩子（null = 顶层）换成 order 的顺序。
   *  拖拽放下 / 按名字排都走这一个口；顺序没变 = 不落盘、返回 false。 */
  function reorderChildren(parent: string | null, order: readonly string[]): boolean {
    if (!canEdit()) { if (active() && !locked && userReadOnly()) d.setStatus(t("edge.lockedHint"), { error: true }); return false; }
    commitEditor();
    let moved = false;
    try { moved = session!.treeReorder(parent, order); } catch (e) { d.setStatus(errMsg(e), { error: true }); return false; }
    if (!moved) return false;
    scheduleLocalSave(); d.onChanged();
    return true;
  }
  /** 移出主干：x 连同子树原样变成根下的另一棵树（不拆、不改名）。lastDetached = 跟着走的子页数（toast 用）。 */
  let lastDetached = 0;
  const detachFromTree = guardEdit((target: string) => { commitEditor(); const n = session!.treeDetach(target); syncTitle(); if (n == null) throw new Error(t("edge.noSuchPage")); lastDetached = n; });
  // ── 删除模型（ADR-0014 §8 改写；user 2026-09-10 深夜「不同意引用计数」）：断开链接 = removeLink；废弃 = discardPage；彻底删除 = purgePage。没有孤儿概念。──
  /** 带废弃前缀（任一界面语言的前缀都认——书可能在别的语言下废弃过）。 */
  const discardPrefixes = (): string[] => Object.values(S["edge.discardPrefix"]);
  const isDiscarded = (target: string): boolean => session?.isDiscarded(target, discardPrefixes()) ?? false;   // 自己带前缀，或者住在废弃页的文件夹里
  /** 立项日期（v3.1.1，user 2026-12-01「真相只有书名日期和修改时间」）：出处只有页名开头的八位日期（page-date.ts）；改它 = 改页名的前缀，走改名那一条路（链接 / 树 / 回退栈 / 参考窗跟着）。
   *  date = `yyyymmdd`；null = 去掉。没变 = false（不算错）。修改时间人不能改：原来的「改时间…」（setPageTime）这一版退役。 */
  function setPageDate(target: string, date: string | null): boolean {
    if (!canEdit()) { if (active() && !locked && userReadOnly()) d.setStatus(t("edge.lockedHint"), { error: true }); return false; }
    commitEditor();
    const s = session!; if (!s.exists(target)) { d.setStatus(t("edge.noSuchPage"), { error: true }); return false; }
    const nn = withPageDate(target, date);
    if (!nn || !isValidNodeName(nn)) { d.setStatus(t("edge.dateCannotClear"), { error: true }); return false; }
    if (nn === pathName(target)) return false;
    if (s.siblingTaken(target, nn)) { d.setStatus(t("edge.nameTaken"), { error: true }); return false; }
    try { s.rename(target, nn); } catch (e) { d.setStatus(sayErr(e), { error: true }); return false; }
    applyMoved();
    syncTitle(); scheduleLocalSave(); d.onChanged();
    return true;
  }
  /** 在目录里改名（v4.0.29）：哪一页都行，规矩和章节名框同一套（renamedNodeName）。没变 = false（不算错）。 */
  function renamePage(target: string, raw: string): boolean {
    if (!canEdit()) { if (active() && !locked && userReadOnly()) d.setStatus(t("edge.lockedHint"), { error: true }); return false; }
    if (!raw.trim()) return false;
    commitEditor();
    const s = session!; if (!s.exists(target)) { d.setStatus(t("edge.noSuchPage"), { error: true }); return false; }
    const nn = renamedNodeName(target, raw);
    if (!nn) { d.setStatus(t("edge.badName"), { error: true }); return false; }
    if (nn === pathName(target)) return false;
    if (s.siblingTaken(target, nn)) { d.setStatus(t("edge.nameTaken"), { error: true }); return false; }
    try { s.rename(target, nn); } catch (e) { d.setStatus(sayErr(e), { error: true }); return false; }
    applyMoved();
    syncTitle(); scheduleLocalSave(); d.onChanged();
    return true;
  }
  /** 「改成 Markdown 页」/「改回纯文本页」（v4.0.1）：只换扩展名，正文一个字节不动，走改名那一条路（回退栈 / 参考窗的链接卡跟着；子页住的文件夹名不带扩展名，不动）。
   *  重名按不带扩展名比，所以换扩展名撞不上别人。已经是这一种 = 什么都不做。 */
  const convertTextPage = guardEdit((target: string, ext: TextExt) => {
    commitEditor();
    const s = session!; if (!s.exists(target)) throw new Error(t("edge.noSuchPage"));
    if (!isTextPage(target)) throw new Error(`not a text page: ${target}`);
    if (nodeExt(target) !== ext) s.rename(target, `${pageStem(pathName(target))}.${ext}`);
  });
  /** 一键按日期排：有立项日期的按它，没有的按修改时间那天；同一天保持原先后（稳定）。 */
  /** 一键自然排序：parent 这一层按显示名（路径最后一段）排（数字 / 中文数字按大小，naming.naturalCompare；键相同保持原先后）。v3.1.3 撤、v3.1.5 加回。 */
  function sortChildrenNatural(parent: string | null): boolean {
    const s = session; if (!s) return false;
    const cur = s.treeChildrenOf(parent);
    if (cur.length < 2) { d.setStatus(t("edge.sortNoop")); return false; }
    const ok = reorderChildren(parent, [...cur].sort(naturalCompare));
    if (!ok && canEdit()) d.setStatus(t("edge.sortNoop"));   // 排好了那一句由目录说（带「撤销」）
    return ok;
  }
  function sortChildrenByDate(parent: string | null): boolean {
    const s = session; if (!s) return false;
    const cur = s.treeChildrenOf(parent);
    if (cur.length < 2) { d.setStatus(t("edge.sortDateNoop")); return false; }
    const key = (n: string) => dateSortKey(n, s.project.nodes.get(n)?.modified ?? 0);
    const sorted = cur.map((n, i) => ({ n, i, k: key(n) })).sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.i - b.i)).map((x) => x.n);
    const ok = reorderChildren(parent, sorted);
    if (!ok && canEdit()) d.setStatus(t("edge.sortDateNoop"));
    return ok;
  }
  /** 废弃（用户面 = 删除）：最上面那一页加前缀（按界面语言）、连子树移出主干；里面的页名字不动（路径跟着换）；不删字节。回退 / 前进栈跟着走。lastDiscarded = 路径变了的页（最上面那一页在首；toast 用）。 */
  let lastDiscarded: { from: string; to: string }[] = [];
  const discardPage = guardEdit((target: string) => { commitEditor(); const r = session!.discard(target, t("edge.discardPrefix"), discardPrefixes()); lastDiscarded = r.renamed; applyMoved(); syncTitle(); });   // 废弃 = 改名（ADR-0014 §8）→ 链接卡跟着改名，不断；syncTitle：废弃的是当前页时章节名框必须立刻回显 `_废-` 名——否则 200 ms 后的落盘 commitEditor 会把旧名字当改名落回去、静默撤销废弃（2026-09-29 参考窗 e2e 抓到）
  /** 废弃前给 sheet 的数：子树里有几个子节（不在树里 = 0）。 */
  const subtreeCount = (target: string): number => { const s = session; if (!s || !s.exists(target)) return 0; return s.branchOrder(target).length - 1; };
  /** 彻底删除：只对 `_废-` 页（调用方先弹 sheet 写明有几页链接到它）；删文件 + 指向它的 links 条目移除；回退 / 前进栈过滤掉目标。当前页被删 → 回退或落到树首 / 任一页。 */
  const purgePage = guardEdit((target: string) => { commitEditor(); const gone = new Set(session!.purge(target, discardPrefixes())); const wasCurrent = session!.current() == null; for (const g of gone) d.references?.pageChanged(g); /* 彻底删除 → 链接卡重取 → 取不到 → 卡上如实写「已不在书里」 */ back = back.filter((n) => !gone.has(n)); forward = forward.filter((n) => !gone.has(n)); syncBack(); if (wasCurrent) { let next = popBack(); while (next && !session!.exists(next)) next = popBack(); next ??= session!.order()[0] ?? [...session!.project.contents.keys()].sort()[0]; if (next) session!.jump(next); loadCurrentIntoEditor(); } });
  /** 归档到当前页之后 / 之下（散页从 links / 谁指向这里 收进主干；树里的页 = 搬家，子树跟着）。 */
  const archiveAfterCurrent = guardEdit((target: string) => { commitEditor(); session!.archiveAfter(target, session!.current()!); });
  const archiveUnderCurrent = guardEdit((target: string) => { commitEditor(); session!.archiveUnder(target, session!.current()!); });
  /** 挪到…（user 2026-09-10「点之后弹一个对话框，搜索，下拉，选中，就 reparent 了」；v2.1.6 的「归入主干」并进来 = kind "end"，空树唯一的入口仍在）：
   *  树里的页 = 搬家，子树跟着（graph.attachUnder / attachAfter 自带先 detach + 防环）；散页 = 进树。anchor 必须在树里（moveTargets 只给这种；原语对树外锚点会抛）。 */
  const movePage = guardEdit((target: string, to: MoveTo) => { commitEditor(); if (to.kind === "end") session!.archiveAtEnd(target); else if (to.kind === "under") session!.archiveUnder(target, to.anchor); else session!.archiveAfter(target, to.anchor); });
  /** 挪到… 的候选锚点：q 空 = 整棵主干的 DFS 顺序（小书不用打字）；有 q = 检索（名字 + 正文）里在树里的页。永远排除自己、自己的子树、`_废-` 页（原语会抛，这里先滤掉，UI 不弹红）。 */
  function moveTargets(target: string, q: string, limit = 50): string[] {
    const s = session; if (!s) return [];
    const key = target.normalize("NFC").toLowerCase();
    const pool = q.trim() ? s.find(q.trim(), limit * 2) : s.order();
    const out: string[] = [];
    for (const n of pool) {
      if (n.normalize("NFC").toLowerCase() === key) continue;
      if (!s.isInTree(n) || isDiscarded(n)) continue;
      if (s.pathOf(n).includes(target)) continue;   // pathOf = 根到 n 的链；含 target = n 在 target 的子树里
      out.push(n); if (out.length >= limit) break;
    }
    return out;
  }
  /** 导出这一支：子树 DFS 拼成的正文（落库 / 下载归 app 层）。 */
  const exportBranchText = (target: string): string => { commitEditor(); return session!.exportBranch(target); };
  /** 「+」散页：调用方问好名字再来（撞已有名 = 连过去并跳，ADR-0009 §6）；边加在当前页末尾，跳过去。拖进来的 txt 也走这里。 */
  function newNode(rawName: string, text = ""): boolean {
    if (!canEdit()) return false;
    const nn = normalizeNodeName(rawName);
    if (!nn) { d.setStatus(t("edge.badName"), { error: true }); return false; }
    commitEditor();
    const from = session!.current();
    try { session!.spawn(nn, text); } catch (e) { d.setStatus(errMsg(e), { error: true }); return false; }
    if (from && from !== session!.current()) pushBack(from);
    scheduleLocalSave();
    loadCurrentIntoEditor(); d.onChanged();
    return true;
  }
  const addLink = guardEdit((to: string) => { const nn = normalizeNodeName(to); if (!nn) throw new Error(t("edge.badName")); if (!session!.exists(nn)) throw new Error(t("edge.noSuchPage")); session!.addLink(nn); });
  const removeLink = guardEdit((to: string) => { session!.removeLink(to); });
  /** 断入边（user 2026-09-10「显示入度的时候需要加一个删除入度边的功能」）：纯 unlink from → 当前页。 */
  const cutIncoming = guardEdit((from: string) => { if (!session!.cutIncoming(from)) throw new Error("no such incoming link"); });
  const backlinksOfCurrent = (): string[] => { const c = session?.current(); return c ? session!.backlinksOf(c) : []; };
  const backlinksOfPage = (target: string): string[] => session?.backlinksOf(target) ?? [];
  // ── 图片页（2.1，ADR-0012/0013）──
  /** 减肥后的图片 → 新页（撞名 hex4），落点（user 2026-09-10「加图片没说清楚是兄弟还是孩子」；ADR-0013 修订 / ADR-0014 §8）：`sibling` = 当前页之后（多选依次排在同一位置之后，保持文件顺序）/ `child` = 当前页孩子末尾 / `link` = 当前页末尾一条边。
   *  当前页不在树里 → 一律 link（散页维持现状）。session.addBytesPage 只管建页 + 一条边；进树 = 这里断那条边再 archiveAfter / archiveUnder（图片 session 备注：漏斗与 addBytesPage 签名不动）。全部加完跳到最后一张。lastPlaced = 实际落点（toast 用）。 */
  let lastAdded: string[] = []; let lastPlaced: "sibling" | "child" | "link" = "link";
  const addImagePages = guardEdit((items: { name: string; bytes: Uint8Array }[], opts: { as?: "sibling" | "child" | "link" } = {}) => {
    commitEditor(); const from = session!.current(); if (!from) throw new Error("no current page");
    const as: "sibling" | "child" = opts.as === "sibling" && session!.isInTree(from) ? "sibling" : "child"; lastPlaced = as;   // 链接界面下线：不在主干上的页 / 没指定 = 当前页的孩子
    let anchor = from; lastAdded = [];
    for (const it of items) {
      const n = session!.addBytesPage(it.name, it.bytes, as === "sibling" ? { after: anchor } : { under: from });   // 落点先定、再在那一层里查重名（撞了加 hex4）
      if (as === "sibling") anchor = n;
      lastAdded.push(n);
    }
    const last = lastAdded[lastAdded.length - 1]; if (last) { session!.jump(last); if (from !== last) pushBack(from); loadCurrentIntoEditor(); }
  });
  /** 正文里的贴图（v4.0.25）：放进当前页的文件夹，人留在正文里。这一页的图里有字节完全相同的 = 就用那一张，不再存一份。
   *  name = null 时自动起名（图1、图2……这一页里第一个没人用的号；auto = 换一种叫法）。返回各自的路径；锁着 / 没成 = null。 */
  function addFigures(items: readonly { name: string | null; ext: string; bytes: Uint8Array; auto?: "fig.autoName" | "board.autoName" }[]): { path: string; twin: boolean }[] | null {
    let out: { path: string; twin: boolean }[] = [];
    const done = guardEdit(() => {
      commitEditor(); const page = session!.current(); if (!page || nodeKind(page) !== "md") throw new Error("not a Markdown page");
      const free = (key: "fig.autoName" | "board.autoName", ext: string): string => { let n = 1; while (session!.childTaken(page, `${t(key, { n })}.${ext}`)) n++; return `${t(key, { n })}.${ext}`; };
      out = items.map(({ name, ext, bytes, auto = "fig.autoName" }) => {
        const twin = session!.treeChildrenOf(page).find((p) => nodeKind(p) === "image" && sameBytes(session!.bytesOf(p), bytes));
        return { path: twin ?? session!.addBytesPage(name ?? free(auto, ext), bytes, { under: page }), twin: !!twin };
      });
    })();
    return done ? out : null;
  }
  const pageBytes = (): Uint8Array | null => session?.currentBytes() ?? null;
  /** 替换图片：保名保边只换字节；字节类型变了（png → jpg）扩展名跟着变（撞名 hex4），名字不能撒谎。 */
  const replaceImage = guardEdit((bytes: Uint8Array, ext: string) => {
    const c = session!.current(); if (!c) throw new Error("no current page");
    session!.replaceBytes(c, bytes);
    if (nodeExt(c) !== ext && !(ext === "jpg" && nodeExt(c) === "jpeg")) {
      const stem = stemOf(pathName(c));   // 同一层不带扩展名比重名：换扩展名不会撞上别人
      session!.rename(c, `${stem}.${ext}`);
    }
    d.references?.pageChanged(session!.current()!);
    loadCurrentIntoEditor();
  });
  /** 换掉某一张图片页的字节，名字不动（白板，v4.0.26）。quiet = 只进内存图，别的都不惊动：书正要落盘的时候用。 */
  function putImage(target: string, bytes: Uint8Array, { quiet = false } = {}): boolean {
    if (!canEdit() || nodeKind(target) !== "image" || !session!.bytesOf(target)) return false;
    if (quiet) { session!.replaceBytes(target, bytes); return true; }
    return guardEdit(() => {
      session!.replaceBytes(target, bytes);
      d.references?.pageChanged(target);
      if (session!.current() === target) loadCurrentIntoEditor();
    })();
  }
  // ── hidden（2026-09-30，Unity 语义：自己的旗子 + 祖先传播）──
  const setHidden = guardEdit((target: string, v: boolean) => { session!.setHidden(target, v); });
  const isHidden = (target: string): boolean => session?.isHidden(target) ?? false;
  const isHiddenInTree = (target: string): boolean => session?.isHiddenInTree(target) ?? false;
  const hiddenAncestor = (target: string): string | null => session?.hiddenAncestor(target) ?? null;
  const setThumbnail = guardEdit((png: Uint8Array | null, source?: string | null) => { session!.setThumbnail(png, source); });
  const thumbnail = (): Uint8Array | null => session?.thumbnail() ?? null;
  /** 封面来源页（graph.json cover）；没有 / 无书 = null。 */
  const coverPage = (): string | null => session?.coverPage() ?? null;
  const moveLink = guardEdit((to: string, dir: -1 | 1) => { const links = session!.sidebar(); const i = links.indexOf(to); const j = i + dir; if (i < 0 || j < 0 || j >= links.length) return; [links[i], links[j]] = [links[j]!, links[i]!]; session!.setLinksOrder(links); });

  return {
    active, canEdit, name, displayName, syncKind, stateText, home: () => home, session: () => session,
    encrypted: () => encrypted, locked: () => locked, unlock, toggleEncryption, readOnly: () => userReadOnly(), toggleReadOnly,
    openStore, openLocal, createInStore, abandonOpen, adoptName, close, flushLocal, pushNow, refreshIfClean, noteExternalEdit, pendingLocalSave: () => !!localTimer, lastPersistMs: () => lastPersistMs, forceWouldWrite,
    jump, goBack, goForward, canGoBack: () => back.length > 0, canGoForward: () => forward.length > 0, prevPage, nextPage, neighborhood, spawnFromSelection, newNode, newSibling, newChild, treeMove, reorderChildren, sortChildrenNatural, sortChildrenByDate, detachFromTree, archiveAfterCurrent, archiveUnderCurrent, movePage, moveTargets, exportBranchText, commitEditor,
    addLink, removeLink, moveLink, lastDetached: () => lastDetached, setPageDate, renamePage, convertTextPage, currentTextExt, discardPage, lastDiscarded: () => lastDiscarded, subtreeCount, isDiscarded, purgePage, isInTree: (n: string) => session?.isInTree(n) ?? false, commitTitle, focusTitle, syncTitle, nodeNames: () => [...(session?.project.contents.keys() ?? [])],
    current: () => session?.current() ?? null, currentKind,
    cutIncoming, backlinksOfCurrent, backlinksOfPage, addImagePages, addFigures, lastAdded: () => lastAdded, lastPlaced: () => lastPlaced, pageBytes, replaceImage, putImage, setThumbnail, thumbnail, coverPage, setHidden, isHidden, isHiddenInTree, hiddenAncestor,
    noteReferencesChanged, setBookPrefs,
  };
}
export type ProjectMode = ReturnType<typeof createProjectMode>;
/** 挪到… 的落点：某页之下（孩子末尾）/ 之后（同层）/ 书的末尾（顶层）。 */
export type MoveTo = { kind: "under" | "after"; anchor: string } | { kind: "end" };

/** spawn 默认名：选中文字首行前 12 个字（去路径字符）。空 → ""（调用方退到章节名）。 */
export function defaultNodeName(sel: string): string {
  return sel.trim().split(/\r?\n/)[0]!.replace(/[\\/:*?"<>|.]/g, " ").replace(/\s+/g, " ").trim().slice(0, 12);
}
