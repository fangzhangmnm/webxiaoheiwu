// 组合根：把 store 接缝 / 编辑器 / 抽屉 / IME / 语音 / 闲置锁屏 / PWA 壳接成一个 app。created 2026-09-03 by Claude Fable 5.1
// 这里只有接线与事件编排，没有业务规则（规则住各模块头注释）。
import { APP_VERSION } from "./version.ts";
import { IS_QUEST_BROWSER, PTT_HOLD_MS, USER_DICT_PUSH_INTERVAL_MS, FOREGROUND_POLL_MS, IDLE_OVERLAY_MS, OFFLINE_RETRY_MS, COLLECTIONS } from "./config.ts";
import { initI18n, t, lang, setLang, LANGS, LANG_NAME, type Lang } from "./i18n/index.ts";
import { initErrorBadge, reportError} from "./error-badge.ts";
import { setBeforeModal, initSheets, openConfirmSheet, openConfirmSheetEx, openInputSheet, openInputSheetEx, openChoiceSheet, openScopedChoiceSheet, openPickSheet, withBusy, showBusy, hideBusy, INPUT_SECONDARY, type Choice, isSheetOpen, isBusyActive, gateIsUp } from "./sheets.ts";
import { cloudOnline, createCloudGate, isUserOffline, onUserOfflineChange, rawOnline } from "./cloud-gate.ts";
import { planReturn, afterPushAll } from "./cloud-return.ts";
import { createGateUi } from "./cloud-gate-ui.ts";
import { attachGate } from "./store-ui.ts";
import { createEncDict } from "./enc-dict.ts";
import { auth, prefs, appState, rimeDict, rimeEncDict, initCollections, reconcileCollections, flushCollections, requireStore, requestStoragePersistence, cloudReachable } from "./app-store.ts";
import { wireCryptoState, onLockChange, ensureUnlocked as cryptoEnsureUnlocked, ensureFileUnlocked as cryptoEnsureFileUnlocked, isUnlocked, lock as cryptoLock, hasVerifier, currentPassword, setCurrentPassword, resetVerifier, rememberFilePassword, forgetFilePassword, fileUsesOtherPassword, type VerifierRecord } from "./crypto-state.ts";
import { createEditor } from "./editor.ts";
import { verifyDocPassword, rekeyDoc, moveDoc, renameDoc, dirtyDocCount, neverUploadedDocs, deleteFolder, snapshotFolders, createProjectDoc, exportBranchToLibrary, sealedBlobOf, createDoc } from "./docs.ts";
import { docKind, formatDate, statsForText, decodeTextBytes, hex4, splitDatedName, isCodeTitle, splitTypedKind, textKind, type TextDocKind } from "./doc-model.ts";
import { createFigureDesk } from "./figure-desk.ts";
import { readBoard } from "./whiteboard/board-file.ts";
import { createBoardDesk, type BoardDesk } from "./whiteboard/desk.ts";
import { readdress } from "./markdown/readdress.ts";
import { slimImage, makeCoverPng, NotAnImageError, type SlimResult } from "./image/import-image.ts";
import { sniffImageSize, importPageName } from "./image/policy.ts";
import { humanSize, readPngText, withPngText, PNG_BLURB_KEYWORD, type GalleryView } from "@internal/gallery";
import { createProjectMode } from "./project/mode.ts";
import { createReferenceHost } from "./reference-host.ts";
import type { WpReferenceWindow } from "@internal/reference-window";
import { createEdgeSidebar, fmtTime, listName, foldDatePrefix } from "./project/sidebar.ts";
import { pageDate, fmtPageDate } from "./project/page-date.ts";
import { pickLocalProject, triggerDownload, type LocalHome } from "./project/local-home.ts";
import { nodeDisplayName } from "./project/naming.ts";
import { packProject, emptyProject, nodeExt, nodeKind, isTextPage, readNodeText, IMAGE_MIME } from "./project/format.ts";
import { decodeToRgba, encodePng, encodeJpeg, probeSize, createTextMeasurer, paintScene } from "./image/codec.ts";   // 导出图片页到剪贴板：非 PNG 经唯一 canvas 点转 PNG（剪贴板只认 PNG）；长图：量字宽 + 落像素
import { parseTtf, NotTrueTypeError, type TtfFont } from "./export/ttf.ts";
import { installSansFont, installFont, installFontsInto, loadFontBytes, FONT_FAMILY, FONT_IDS, PIXEL_TOFU_FAMILY, isPixelFont, type FontId } from "./fonts.ts";
import { createPip, pipSupported, type Pip } from "./pip.ts";
import { shieldDocument } from "./no-browser-assist.ts";
import { embedTextPng, embedTextJpeg } from "./image/embed-text.ts";
import { writePdf, jpegInfo, type PdfImage, type PdfStats } from "./export/pdf.ts";
import { planPdfBook, estimatePdfPages, type PdfSection, type CoverLook } from "./export/pdf-book.ts";
import { markdownTree, type BodyHeadings, type MarkdownPage } from "./export/markdown-tree.ts";
import { estimateLongImageHeight, planLongImage, SINGLE_IMAGE_MAX_HEIGHT, screenHeightFor, socialSliceHeightFor, CHARS_PRESETS, typesetFor, widthFor, type ExportTypeset, type LongImageSpec, type LongImageSection, type LongImageLook, type LongImagePlan, type ImageRef } from "./export/long-image.ts";
import { seedBook, treeChildren, treePath } from "./project/graph.ts";
import { normalizeNodeName } from "./project/name-input.ts";
import { initGalleryHost } from "./gallery-host.ts";
import { createDrawer } from "./drawer.ts";
import { initIdleGate } from "./idle-gate.ts";
import type { SyncKind } from "./editor.ts";
import { initPwaShell } from "./pwa-shell.ts";
import { initDiagLog, note as diagNote } from "./diag-log.ts";   // 2026-09-09 黑匣子
import { originOnly } from "./egress-redact.ts";
import { holdUntilSettled } from "./settle-hold.ts";   // 2026-09-09 更新提示/reload 等 auth boot 落地
import { setStoreQuietStatus } from "./store-ui.ts";
import { initDiagLogUi } from "./diag-log-ui.ts";
import { NaturalCodeIME, DEFAULT_SCHEMA, isImeSchema, type ImeSchema, type UserDictDump, b64 as imeB64, unb64 as imeUnb64 } from "./ime.ts";
import { normalizeFuzzy, type FuzzyPair } from "./ime-fuzzy.ts";
import type { VoiceSession, VoiceState } from "./voice/session.ts";
import { isLocalVoiceSupported, LocalSession } from "./voice/local.ts";
import { asr } from "./asr/engine.ts";
import { MODELS, modelKeyFrom, type ModelKey } from "./asr/packs.ts";
import { MODEL_SOURCE_DEFAULT } from "./config.ts";
import { passwordKeeper, appEncryption } from "./encryption.ts";
import { wireRememberPassword, restoreRemembered, rememberCurrent, forgetRemembered, rememberedUntil, onRememberChange, setRememberChoice, rememberChoice, takeRememberChoice } from "./remember-password.ts";
import { deviceKvGet, deviceKvSet } from "./device-kv.ts";
import { parseDocName } from "./doc-model.ts";
import { runFactoryReset } from "./factory-reset.ts";
import { togglePopupMenu, currentPopupMenu } from "@internal/workbench-elements";
import { setQuoteStyle, tidyPunctuation as tidyPunct } from "./zh-punct.ts";
import { replaceRange } from "./text-edit.ts";
import { createInputPipeline } from "./input/pipeline.ts";
import { createImeDock, MARKS, type DockTool, type Mark } from "./input/dock.ts";
import { createFormulaPanel } from "./input/formula-panel.ts";
import { languageOf, type Language } from "./code/languages.ts";
import { loadKatex } from "./markdown/packages.ts";
import type { MicKeyState } from "./input/soft-keyboard.ts";
import { fieldAt, type Field } from "./input/field.ts";
import { asPaperStyle, createPaper, type PaperStyle } from "./ui/paper.ts";
import { pixelGrid, lineWidthFor, PIXEL_LINE_DOTS, CELL_DOTS, type PixelGrid, type PixelScreen } from "./ui/pixel-layout.ts";
import { createPixelGlyphs, type PixelGlyphs } from "./ui/pixel-glyphs.ts";
import { createLcd } from "./ui/lcd.ts";
import { enableDragReorder } from "./ui/drag-reorder.ts";
import { createAdvBox, type AdvBox } from "./adv/box.ts";
import { createMarkdownDisplay, type MarkdownDisplay } from "./markdown/view-host.ts";
import { createSourceKeys } from "./markdown/source-keys.ts";
import { createSourcePreview, type SourcePreview } from "./markdown/preview-host.ts";
import { resolvePageTarget } from "./markdown/page-target.ts";
import type { Split } from "./adv/paragraphs.ts";
import { detectSpeaker, speakerTag, isActionLine, SPEAKER_RULES, ACTION_RULES, type SpeakerRule, type ActionRule } from "./adv/speaker.ts";
// 全 app 关掉浏览器 / 插件拿走正文的辅助（AI 改写、云端拼写、翻译、写作插件、表单记忆）：模块一执行就挂上，之后新加的输入框自动补（v3.1.10，user 2026-12-07「wxhw 全app关」）
shieldDocument(document);

// 小窗（v2.3.60，src/pip.ts）。声明在 $ 之前：纸搬进小窗时，纸里的元素在小窗的 document 上，$ 要能找到
let pip: Pip | null = null;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => (document.getElementById(id) ?? pip?.window?.document.getElementById(id)) as T;
let imeDockReady = false;   // 软键盘那一块建好了没：renderMicVisibility 可能在它之前被调（boot 早期的 onChanged；v2.3.31 话筒进键盘）
let boards: BoardDesk | null = null;   // 白板（v4.0.26）：在 figures 那里建，换稿、换页的回调在那之前就会叫

// ── 早期初始化（DOM 已就绪：module 默认 deferred）──
initI18n();
const saveStatusEl = $("saveStatus");
// 状态两通道（zen，user 2026-09-04「还是需要个让用户看见状态 toast 的地方」）：
//   setState = 粘性稿态（未同步 / 本地草稿 / 不可用 / 加密未成 / 新稿将加密…）→ 顶栏右侧一小行，干净态留白；
//   setStatus = 瞬时事件（已移到回收站 / 同步失败 / 已加载云端最新…）→ 纸面底部 toast，3s 淡出（错误 8s），空串立即收。
const toastEl = $("toast");
let toastTimer: ReturnType<typeof setTimeout> | null = null;
function setState(text: string, opts: { error?: boolean; unsynced?: boolean } = {}): void {
  saveStatusEl.textContent = text;
  saveStatusEl.classList.toggle("error", !!opts.error);
  saveStatusEl.classList.toggle("unsynced", !!opts.unsynced);
  queueMicrotask(renderSaveButton);   // 微任务：让同一处理器里排在后面的定时器（localTimer/renameTimer）先落，再读 syncKind
}
// ── smart save 钮（user 2026-09-04「为什么没有 smart save button，触屏的时候没法按 ctrl s」；形状抄 WeebPaint 顶栏云钮：状态即按钮）──
const saveButton = $<HTMLButtonElement>("saveButton");
const SAVE_SPEC: Record<SyncKind, { icon: string; cls: string; title: Parameters<typeof t>[0] } | null> = {
  clean: { icon: "cloud-synced", cls: "s-clean", title: "save.title.clean" },
  unsynced: { icon: "cloud-upload", cls: "s-unsynced", title: "save.title.unsynced" },
  local: { icon: "database", cls: "s-local", title: "save.title.local" },
  offline: { icon: "cloud-unavailable", cls: "s-offline", title: "save.title.offline" },
  encryptPending: { icon: "cloud-pending", cls: "s-pending", title: "save.title.encryptPending" },
  locked: null, unavailable: null, none: null,
};
function renderSaveButton(): void {
  const spec = SAVE_SPEC[syncKindAny()];
  saveButton.hidden = !spec;
  if (!spec) return;
  useIcon(saveButton, spec.icon);
  for (const c of ["s-clean", "s-unsynced", "s-local", "s-offline", "s-pending"]) saveButton.classList.toggle(c, c === spec.cls);
  saveButton.title = t(spec.title); saveButton.setAttribute("aria-label", saveButton.title);
}
/** Ctrl+S 与顶栏保存钮同一入口：脏 → 立即上传/落本地；干净且已登录 → 复查云端（同 WeebPaint「新鲜时点=刷新」）；
 *  已配置未登录（不含本机工程）→ 本地落盘照做 + 弹「去登录 / 暂不」（WeebPaint smartSaveAndPush 同款；user 2026-09-10「smart save 会 trigger onedrive login 吧？weebpaint 应该是这样的」）。 */
let _cloudSignInPromptDeclined = false;   // 同一 session 点过「暂不」→ 之后只状态行提示，不再弹（抄 WeebPaint 防烦旗；点背板/Esc 不记）
/** v3.0.21（统筹重审：保存钮只说事实）：这一次核对的结局——
 *  confirmed = 回了「和云端同一版」或快进成功；failed = 真去核对了而没成（云端出错 / 快进失败 / 人点了跳过 / 离线）；
 *  silent = 根本没去核对（只读 / 另一次核对在路上 / 有没落盘的字 / 换稿途中…），或云端没了（那一路自己报过「云端没了」，不盖掉）。 */
function checkOutcome(r: string | undefined): "confirmed" | "failed" | "silent" {
  if (r === "in-sync" || r === "fast-forwarded") return "confirmed";
  if (r === "cloud-error" || r === "ff-failed" || r === "escaped" || r === "offline") return "failed";
  if (r === undefined && !cloudOnline()) return "failed";   // 离线：书那一路离线时不去核对、直接回 undefined——对人来说就是「没能核对」
  return "silent";
}
async function smartSave(): Promise<void> {
  const before = syncKindAny();
  if (before === "none" || before === "locked" || before === "unavailable") return;
  saveButton.classList.add("flash"); setTimeout(() => saveButton.classList.remove("flash"), 500);
  void requestStoragePersistence();   // 首存手势：persist 申请（persistence:"app-managed"）
  if (before === "clean") {
    const checked = checkOutcome(await refreshIfCleanAny());
    // 书：干净态也 force 写 + 推——把不标脏的 editor-state（参考窗显隐 / 排版档 / 导航位置）顺手捞上去（user 2026-09-30；WeebPaint smartSaveAndPush 同款不看脏）；txt 稿没有这种状态，只快进
    //   v3.0.21（统筹重审裁定七）：只有这次核对明确回了「和云端同一版」或快进成功才推。核对没成 = 不推：推上去的是可能已经过时的旧书，
    //   网盘比它新时弹「在你编辑期间被别的设备改过」（11-12 下载被拦那天）。状态行说实话；核对根本没去做（或云端没了，那一路自己报过）= 不推也不说。
    if (project.active() && project.home()?.kind === "store" && auth.isSignedIn()) {
      if (checked === "failed") { setStatus(t("save.notVerified")); renderSaveButton(); return; }
      if (checked === "silent") { renderSaveButton(); return; }
      if (syncKindAny() === "clean") {
        // v3.0.21（统筹重审裁定七补，B）：干净 ∧ 看法状态（editor-state）也和盘上一样 = 这次强制写写不出任何不一样的东西 → 一个字节都不写、不推。
        //   以前一律重新打包（加密书重新封）写进本机再推：写了本机就算一份待传，推失败就留着、之后再推。
        if (!project.forceWouldWrite()) { setStatus(t("save.upToDate")); renderSaveButton(); return; }
        await project.pushNow({ force: true }); renderSaveButton(); return;
      }
    }
    // 文本稿（v3.0.21）：核对回了同一版 / 快进成功才说「已是最新」；真去核对了而没成说「没能核对云端，不确定是不是最新。」；没去核对的不说（以前一律「已是最新」）。
    if (syncKindAny() === "clean") {
      if (checked === "confirmed") setStatus(t("save.upToDate"));
      else if (checked === "failed") setStatus(t("save.notVerifiedTxt"));
    }
    renderSaveButton(); return;
  }
  if (before === "local" && !auth.isSignedIn() && !(project.active() && project.home()?.kind === "local")) {
    await pushNowAny();   // 未登录 = 只落本机
    if (_cloudSignInPromptDeclined || !cloudOnline()) { setStatus(t("save.local")); renderSaveButton(); return; }   // 离线时登录无意义 → 不弹
    const went = await onSignIn({ later: true });
    if (went === false) { _cloudSignInPromptDeclined = true; setStatus(t("save.local")); }
    renderSaveButton(); return;
  }
  await pushNowAny();
  const after = syncKindAny();
  setStatus(after === "clean" ? t("save.synced") : after === "local" ? t("save.local") : after === "offline" ? t("save.offline") : after === "unsynced" ? t("save.stillPending") : "");
  renderSaveButton();
}
saveButton.addEventListener("click", () => { void smartSave(); });
function setStatus(text: string, opts: { error?: boolean; unsynced?: boolean } = {}): void {
  if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  toastEl.textContent = text;
  toastEl.classList.toggle("error", !!opts.error);
  toastEl.classList.toggle("show", !!text);
  // 抽屉开着时纸面被遮罩压住，用户看不到 toast（审计 UI-6）：镜像一份到抽屉底部，随 toast 同步淡出
  const ds = document.getElementById("drawerStatus");
  const mirror = ds && !document.getElementById("drawer")!.classList.contains("hidden") ? ds : null;
  if (mirror) { mirror.textContent = text; mirror.classList.toggle("error", !!opts.error); mirror.hidden = !text; }
  if (text) toastTimer = setTimeout(() => { toastEl.classList.remove("show"); if (mirror) mirror.hidden = true; toastTimer = null; }, opts.error ? 8000 : 3000);
}
initErrorBadge({ status: (text) => setStatus(text), dismissHint: () => t("err.dismissHint") });
initDiagLog();   // 2026-09-09 黑匣子：页面生命周期/在线态面包屑 + pagehide flush（record 不依赖它）
initSheets({ ok: t("common.ok"), cancel: t("common.cancel") });
console.log("[xhw] build:", APP_VERSION);
$("settingsBuild").textContent = APP_VERSION;
// 版本号四处同一个值：设置「维护」、设置「开发者」还原出厂旁、书库右下角、编辑器右下角（v3.0.1，user 2026-10-26「书库右下角可以显示版本号吗」「编辑器的右下角也是可以放版本号」「开发者的还原出厂设置旁边也应该显示版本号」）；开发版路由再加「· dev」（见 shell 那一节）
const VERSION_TAGS = ["settingsBuild", "developerBuild", "galleryVersion", "editorVersion"] as const;
for (const id of VERSION_TAGS) $(id).textContent = APP_VERSION;

const editorEl = $<HTMLTextAreaElement>("editor");
const advInput = $<HTMLTextAreaElement>("advInput");   // 对话框模式的框（v3.0.0，src/adv/box.ts）：正文里当前这一段的一扇窗
let mdPage: MarkdownDisplay | null = null;   // Markdown 页的所见即所得：能写的（v4.0.9）、锁着的（成品，v4.0.4）。建在稿纸几何之后；显示它的时候正文框看不见，焦点给它
let mdEditOn = deviceKvGet("mdEdit") !== "source";   // Markdown 页显示成哪一种：缺省 = 所见即所得，"source" = 原文；锁没锁都一样（user 2026-12-25）。记在这台设备上
let textSeat = 0;   // 正文框里的字被整个换过几次（换稿、换页、重载、锁上）
const textLoaded = (): void => { textSeat++; };
let mathPreview: SourcePreview | null = null;   // 在 Markdown 原文里写公式时，候选条那一带的预览（v4.0.7）
/** 「这一页该怎么显示」可能变了：成品 / 所见即所得该换该收、公式预览还在不在写原文，各自对一遍。随便多叫。 */
function syncMarkdown(): void { if (mdPage) { renderWysiwygEntry(); mdPage.sync(); } mathPreview?.sync(); if (imeDockReady) imeDock.render(); }   // 候选条上的正文工具也看这是哪一种页
let adv: AdvBox | null = null;   // 建在顶栏那一节（project / editor 都就位之后）；在那之前一律当没开
/** 把焦点还给「正在写的那个框」：对话框开着 = 对话框（正文框这时藏着，拿不到焦点），否则正文。所有「回到正文」的地方都走这里。 */
function focusWriting(opts?: FocusOptions): void { if (adv?.active) { adv.sync(); advInput.focus(opts); } else if (mdPage?.shown()) mdPage.focus({ preventScroll: true }); else editorEl.focus(opts); }   // 对话框：先跟上正文的光标（检索跳转 / 点子节挪过它）
/** 焦点在正在写的那个框上（纸在小窗里时看小窗的 document）。 */
function writingFocused(): boolean { const a = editorEl.ownerDocument.activeElement; return a === editorEl || (!!adv?.active && a === advInput) || !!mdPage?.focused(); }
const sheet = document.querySelector<HTMLElement>("main.surface")!;   // 一张纸模型（v2.1.26）：唯一的滚动容器；正文框自己不滚
/** 纸现在在哪滚：平时 = main.surface；小窗开着 = 小窗的 body。 */
function scroller(): HTMLElement { const w = pip?.active ? pip.window : null; return w ? w.document.body : sheet; }
/** 交给编辑器 / 书模式的「纸」：只有 scrollTop（换页回到开头 / 重载放回原位），跟着 scroller() 走。 */
const paperScroll = { get scrollTop(): number { return scroller().scrollTop; }, set scrollTop(v: number) { scroller().scrollTop = v; } };
// 系统软键盘全量禁用（user 2026-09-29「加软键盘，以后不用触屏手机的自带键盘了。全量禁用」）：内置输入法开着时，**所有**文本框 inputmode=none——
//   系统键盘不弹、系统输入法不碰字节；触屏设备改由 app 内软键盘打字（src/input/）。唯一还会弹系统键盘的路 = 设置里的逃生开关「改用系统输入法」。
// 软键盘露不露（per-device，device-kv `softKeyboard`）：auto（默认）= 触屏为主的设备上文本框一聚焦就露，见到实体键盘敲键就让位；
//   on = 总是露（Quest 纯手柄 / 触屏笔记本想用时）；off = 不用。旧值 none → off；旧值 system / ascii（弹系统键盘）已无此路 → auto。
type SoftKeyboardPref = "auto" | "on" | "off";
const TOUCH_PRIMARY = matchMedia("(hover: none) and (pointer: coarse)").matches && !IS_QUEST_BROWSER;   // Quest 默认当「有实体键盘」（一直如此）：软键盘靠钮召出来
const softKeyboardPref = (): SoftKeyboardPref => { const v = deviceKvGet("softKeyboard"); return v === "on" ? "on" : v === "off" || v === "none" ? "off" : "auto"; };
// 软键盘收起的原因（运行时）：user = 按了「收起」→ 再点文本框就回来；hardware = 见过实体键盘敲键 → 点文本框不回来（iPad 接着键盘时点一下挪光标不该弹键盘），
//   要用得按纸面左下角的键盘钮。hardware 跨启动记着（device-kv `softKeyboardHidden`）；summoned = 非触屏设备（Quest / 桌面）用钮召出来的。
let kbHiddenBy: "user" | "hardware" | null = deviceKvGet("softKeyboardHidden") === "hw" ? "hardware" : null;
let kbSummoned = false;
// 对话框模式（v3.0.0，取代 v2.3.59 打字机模式；打字机那条「本机记住」user 2026-10-24 定的照搬）：per-device，device-kv `adv` = "1"。
//   不沿用打字机的 `typewriter` 键：旧设备上它可能还是 "1"，新功能第一次出现不该已经开着（旧键不读不删）。
let advOn = deviceKvGet("adv") === "1";
/** 对话框几行高（设置「对话框行数」，user 2026-10-25「行数可以配置。和宽度一样」）：同行宽——书开着 = 这本书 editor-state `advLines`，没书 / 没定过 = 账号默认（synced prefs `advLines`，缺 = 3：galgame 的标准）。 */
const ADV_LINE_TIERS: readonly number[] = [2, 3, 4, 5];
function defaultAdvLines(): number { const v = prefs.getItem<number>("advLines"); return typeof v === "number" && ADV_LINE_TIERS.includes(v) ? v : 3; }
function bookAdvLines(): number | null { const v = project.active() ? project.session()?.project.editorState.advLines : undefined; return typeof v === "number" && ADV_LINE_TIERS.includes(v) ? v : null; }
function advLines(): number { return bookAdvLines() ?? defaultAdvLines(); }
/** 逐段怎么分段（设置「逐段怎么分段」，v3.0.3，user 2026-10-26「逐段能不能开启单回车算一段模式？我发现我还是习惯单回车」「然后默认单回车」）：
 *  打字习惯 = 跟人走（synced prefs `advSplit`）："blank" = 空一行才分段；别的 / 缺 = 一个换行就分段。 */
function advSplit(): Split { return prefs.getItem<string>("advSplit") === "blank" ? "blank" : "line"; }
function keyboardWanted(): boolean {
  if (pip?.active) return false;   // 小窗不带软键盘（user 2026-10-24「小窗既然是电脑用就不带软键盘了」）
  const pref = softKeyboardPref();
  if (pref === "off") return false;
  if (pref === "on") return kbHiddenBy !== "user";
  return TOUCH_PRIMARY ? kbHiddenBy == null : kbSummoned;
}
const applyInputModeTo = (f: Field | null | undefined): void => f?.hideSystemKeyboard(ime.enabled);
function applyInputModeAll(): void { for (const n of document.querySelectorAll("textarea, input")) applyInputModeTo(fieldAt(n)); applyInputModeTo(mdPage?.field()); }
document.addEventListener("pointerdown", (e) => applyInputModeTo(fieldAt(e.target)), true);   // 后来才生出来的框：赶在聚焦之前
document.addEventListener("focusin", (e) => applyInputModeTo(fieldAt(e.target)), true);
let onKeyboardFloor: (() => void) | null = null;   // 键盘那一块的高度变了 → 浮窗（参考窗）让位；参考窗宿主建好之后才接上
if (window.visualViewport) {   // iOS 软键盘：键盘高度 → --kb-offset，纸面整体缩到键盘上方（styles .page height）；iOS 若把视口顶上去，拉回 0 让固定顶栏别被推出屏
  const vv = window.visualViewport;
  // v2.3.31（user 2026-10-04 iPad 真机「ipad键盘最下面没贴屏幕底部」，键盘下面空一截约 32 px，第二次报——v2.3.5 的 bottom: var(--kb-offset) 没治好）：
  //   app 的软键盘露着时所有文本框都是 inputmode=none、系统键盘不会出来，此时可见视口不管被系统缩了多少（iPadOS 给快捷栏 / 窗口角留的位置）都不该把我们的键盘抬起来 → 当 0。
  //   视口本身比屏幕矮的那一种，CSS 那边让键盘底色往下多铺一截（.ime-dock::after）。几个高度进黑匣子，还不贴就有数可查。
  let lastGeo = "";
  const upd = (follow: boolean) => {
    if (vv.offsetTop > 0 && document.activeElement && document.activeElement !== document.body) window.scrollTo(0, 0);
    const raw = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    const geo = `inner=${window.innerHeight} vv=${Math.round(vv.height)}+${Math.round(vv.offsetTop)} client=${document.documentElement.clientHeight} screen=${screen.height} docked=${document.body.classList.contains("ime-docked")}`;
    if (geo !== lastGeo) { lastGeo = geo; diagNote("viewport", geo); }
    const next = `${document.body.classList.contains("ime-docked") ? 0 : raw}px`;
    if (document.documentElement.style.getPropertyValue("--kb-offset") === next) return;
    document.documentElement.style.setProperty("--kb-offset", next);
    onKeyboardFloor?.();
    if (follow) followCaret();   // 键盘那一块变了：光标所在行别留在它底下
  };
  vv.addEventListener("resize", () => upd(true)); vv.addEventListener("scroll", () => upd(true)); upd(false);
  new MutationObserver(() => upd(true)).observe(document.body, { attributes: true, attributeFilter: ["class"] });   // 软键盘露 / 收（body.ime-docked）也要重算
}

// ── 密码政策接线（弹窗 = 输入 sheet；verifier 住 synced-app-state）──
wireCryptoState({
  prompt: async (o) => {
    const r = await openInputSheetEx(o.title, {
      message: o.message, password: true, confirmField: o.confirmField, newPassword: o.confirmField, error: o.error, okLabel: o.okLabel,   // 设密码 = new-password；解锁 = current-password（密码管理器）
      validate: o.confirmField ? (v, v2) => (v !== v2 ? t("pw.mismatch") : null) : undefined,
      checkbox: o.offerRemember ? { label: t("pw.remember"), checked: rememberChoice() } : undefined,   // 2026-10-17「在这台设备上记住」，默认不勾
    });
    if (r && o.offerRemember) setRememberChoice(r.checked);
    return r ? r.value : null;
  },
  verifiers: { get: () => (appState.getItem("passwordVerifier") as VerifierRecord | undefined) ?? null, set: (rec) => appState.setItem("passwordVerifier", rec) },
});
// 「在这台设备上记住密码」（src/remember-password.ts；user 2026-10-17，≤ 30 天）。keeper 只在这里递进去。
wireRememberPassword({ keeper: passwordKeeper, onError: (e) => reportError(e, "warning") });
const dayText = (ms: number): string => new Date(ms).toLocaleDateString(lang() === "zh" ? "zh-CN" : "en", { month: "long", day: "numeric" });
const ensureUnlocked = async (): Promise<boolean> => {
  // 首次设密码前：已登录就先把 synced-app-state 拉齐——否则新设备会用 LWW 盖掉云端已有的 verifier，老设备从此「密码错」（审计 L6）
  if (!hasVerifier() && auth.isSignedIn()) {
    try { await reconcileCollections(); } catch (e) { reportError(e, "log"); setStatus(t("pw.setupNeedsNetwork"), { error: true }); return false; }
    if (!cloudOnline()) { setStatus(t("pw.setupNeedsNetwork"), { error: true }); return false; }
  }
  setRememberChoice(false);   // 每次弹面板都从「不勾」开始
  const ok = await cryptoEnsureUnlocked(labelsForUnlock());
  const pw = currentPassword();
  if (ok && takeRememberChoice() && pw) {
    try { setStatus(t("pw.rememberedToast", { date: dayText(await rememberCurrent(pw)) })); }
    catch (e) { reportError(e, "log"); setStatus(t("pw.rememberFailed", { e: e instanceof Error ? e.message : String(e) }), { error: true }); }
  }
  return ok;
};
const labelsForUnlock = () => ({
  unlockTitle: t("pw.unlockTitle"), unlockHint: t("pw.unlockHint"), setupTitle: t("pw.setupTitle"), setupHint: t("pw.setupHint"),
  wrong: t("pw.wrong"), mismatch: t("pw.mismatch"), okUnlock: t("pw.unlock"), okSetup: t("pw.set"),
});

// ── 编辑器 / 抽屉 ──
const ime = new NaturalCodeIME();
const ENC_CONTAINER = {   // 和稿子同一种容器（图库口令）
  seal: async (json: Uint8Array, password: string) => imeB64(new Uint8Array(await (await appEncryption.packContainer({ dataBytes: json, fileName: "rime-enc-dict", ext: "json", password })).arrayBuffer())),
  unseal: async (value: string, password: string) => { try { return new Uint8Array(await (await appEncryption.unpackContainer(imeUnb64(value), password)).dataBlob.arrayBuffer()); } catch { return null; } },
};
// 加密词库（家族工单 D3，src/enc-dict.ts）：加密稿学到的词封好了跟账号走；一切只在加密稿开着 + 图库口令在内存里时发生。
const encDict = createEncDict({
  collection: rimeEncDict,
  layer: { memoryOnly: () => ime.memoryOnly, load: (e) => ime.loadMemoryLayer(e), read: (f) => ime.readMemoryLayer(f), reset: (e) => ime.resetMemoryLayer(e) },
  password: currentPassword,
  ...ENC_CONTAINER,
  device: () => deviceLabel(),
  kvGet: deviceKvGet, kvSet: deviceKvSet,
  newId: () => crypto.randomUUID(),
  now: () => Date.now(),
  note: (line) => diagNote("ime", line),
  report: (e) => reportError(e, "warning"),   // 封不上 / 读不了词库：说一声（只丢联想，不丢稿），不当成功
  tellNewer: () => setStatus(t("ime.encDictNewer")),
  sleep: (ms) => new Promise((r) => { setTimeout(r, ms); }),
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (h) => { clearTimeout(h as ReturnType<typeof setTimeout>); },
});
ime.onCommit = () => { encDict.poke(); };
rimeEncDict.onChange((ids) => { encDict.noteChanged(ids); });
// 快进等待（user 2026-09-29「wxhw 要不要快进的时候就 waiting，这样稳一点。写书本来就没有画画那么短平快」）：云端新版开始换掉本地的那一刻升整屏等待，
//   新版载入完（或没换成）才收。每分钟例行的「查一下云端」不升——只有真要换的时候才等。
let replacingDone: (() => void) | null = null;
function setReplacing(on: boolean): void {
  if (on) { if (!replacingDone) void withBusy(t("st.replacingFromCloud"), () => new Promise<void>((res) => { replacingDone = res; })); }
  else { const done = replacingDone; replacingDone = null; done?.(); }
}
const ensureFileUnlocked = (name: string) => cryptoEnsureFileUnlocked(name,
  { title: t("fp.title"), hint: t("fp.hint", { name: parseDocName(name).title }), wrong: t("pw.wrong"), ok: t("pw.unlock") },
  (pw) => verifyDocPassword(name, pw));
const editor = createEditor({
  editor: editorEl, sheet: paperScroll, setStatus, setState, onTextLoaded: textLoaded, focusText: () => focusWriting(),
  isSignedIn: () => auth.isSignedIn(),
  onDocChanged: () => { renderTopbar(); renderLockCard(); renderSaveButton(); renderWordCount(); renderCoverButton(); renderHiddenBadge(); syncEditorChars(); syncEditorFont(); renderAdvLines(); renderAdvStage(); renderPageKin(); boards?.sync(); syncMarkdown(); drawer.refresh(); rememberLastActive(); },   // renderPageKin：离开书回 txt 稿时收掉「..」与子节目录
  ensureUnlocked, ensureFileUnlocked,
  onBeforeLoad: () => { voiceAbortHook?.(); if (ime.isComposing()) { ime.resetComposition(); renderImeState(); } },   // 没提交的拼音别漏进下一篇（2026-09-04 复现：上一篇残留「def」进了新稿）
  onReplacing: (on) => setReplacing(on),
  ownsTextarea: () => !project.active(),   // v3.0.19 第三层：书开着时文本稿一个字节都不存
  onCannotKeep: (o) => cannotKeepFlow(o),
});
let voiceAbortHook: (() => void) | null = null;
// ── 参考窗（ADR-0016）：宿主适配层；书模式的钩子在 createProjectMode 里接（保存前 collect / 开书后 apply / 页改动 → 链接卡重取）。──
/** 键盘（内置的那一块 + 系统的）盖住窗口底下多高（px）。 */
function keyboardHeight(): number { const st = document.documentElement.style; return Math.round((parseFloat(st.getPropertyValue("--dock-h")) || 0) + (parseFloat(st.getPropertyValue("--kb-offset")) || 0)); }
const refHost = createReferenceHost({
  el: $<WpReferenceWindow>("referenceWindow"), fileInput: $<HTMLInputElement>("referenceFileInput"), setStatus,
  topFloor: () => Math.round(document.querySelector<HTMLElement>("header.top-bar")?.getBoundingClientRect().bottom ?? 0),
  bottomFloor: keyboardHeight,
  focusEditor: () => focusWriting(),
});
// ── 2.0 工程模式（ADR-0008）：同一个 textarea 两种稿；txt 编辑器在工程期 park。门面 = 谁活着问谁。──
const project = createProjectMode({
  pendingPages: () => boards?.flush(),
  references: refHost.hooks,
  editorEl, onTextLoaded: textLoaded, focusText: () => focusWriting(), sheet: paperScroll, titleEl: $<HTMLTextAreaElement>("nodeTitle"), foldTitle: (full) => foldDatePrefix(full, hideDatePrefixOn()), setStatus, setState,
  onTitleResize: () => fitTitle(),
  imageBox: $("pageImage"), imageEl: $<HTMLImageElement>("pageImageImg"), imageMeta: $("pageImageMeta"),
  imageMetaText: (o) => t("img.meta", { name: o.name, w: o.w, h: o.h, size: humanSize(o.bytes) }),
  isSignedIn: () => auth.isSignedIn(),
  onChanged: () => { renderTopbar(); renderLockCard(); renderSaveButton(); renderWordCount(); renderCoverButton(); renderHiddenBadge(); syncEditorChars(); syncEditorFont(); renderAdvLines(); renderAdvStage(); renderMicVisibility(); renderPageNav(); renderPageKin(); boards?.sync(); syncMarkdown(); edgeSidebar.render(); drawer.refresh(); rememberLastActive(); },   // renderLockCard：书开/新建时重画锁卡，否则上一篇锁定加密稿留下的「xxx 是加密稿」卡一直盖着（user 2026-09-10）
  onBeforeLoad: () => { voiceAbortHook?.(); if (ime.isComposing()) { ime.resetComposition(); renderImeState(); } },
  onReplacing: (on) => { setReplacing(on); boards?.sync(); },
  askName: (title, def, hint) => openInputSheet(title, { message: hint, defaultValue: def, placeholder: t("edge.namePh"), okLabel: t("common.ok") }),
  confirmUpgradeRenames: (renamed) => openConfirmSheet(t("project.upgradeTitle", { n: renamed.length }), t("project.upgradeMsg", { list: renamed.map((r) => `${r.from} → ${r.to}`).join("\n") }), { okLabel: t("project.upgradeOk"), cancelLabel: t("project.upgradeCancel") }),
  isUnlocked, ensureUnlocked, onLockChange: (cb) => { onLockChange(cb); },
  ownsTextarea: () => editor.isParked(),   // v3.0.19 第三层：文本稿编辑器没放下时，编辑框里的字一个也不进书
});
refHost.bindMode(project);
onKeyboardFloor = () => refHost.relayout();
const edgeSidebar = createEdgeSidebar({
  el: $("edgeSidebar"), mode: project, setStatus, focusEditor: () => focusWriting(),
  onReference: () => refHost.toggle(), onSendToReference: (name) => refHost.sendPage(name),
  orphanCount: () => orphanPages().length, onOrphans: () => { void orphansFlow(); },
  hideDatePrefix: () => hideDatePrefixOn(),
  onLibrary: () => { void galleryHost.open(); },
  onExport: () => { void exportSheetFlow(); },
  onPip: () => { void togglePip(); },   // 小窗（v2.3.60）：同 Alt+P
  onWysiwyg: () => { setSidebar(false); setMdEdit(!mdEditOn); },
  onAdv: () => { setSidebar(false); setAdv(!advOn); },   // 对话框模式（v3.0.2 从顶栏搬来）：同 Alt+T；收起侧栏、焦点进框
  pipSupported,
  onSettings: () => showSidebarSettings(),
  onSettingsBack: () => hideSidebarSettings(),
  onAddSibling: () => addPageFlow("sibling"), onAddChild: () => addPageFlow("child"), onMove: (name) => movePageFlow(name),
  onExportBranch: (name) => exportBranchFlow(name),
  draftKind: () => (!project.active() && editor.canEdit() ? editor.kind() : null), onConvertDraft: () => editor.convertTo(editor.kind() === "md" ? "txt" : "md"),
  onLift: () => liftDraftToBook(), canLift: () => !project.active() && editor.canEdit() && editorEl.value.trim().length > 0,
  onDownload: () => { const s = project.session(); const h = project.home(); if (!s || !h || h.kind !== "local") return; void packProject(s.project).then((b) => { triggerDownload(b, h.home.fileName); setStatus(t("project.downloaded")); }); },
});
/** 加一页（ADR-0014：「+」拆成「+ 兄弟」「+ 子节」；顶栏「+」的菜单与侧栏两条「+」行同一个流程）：问名字，**不提示不预填**（user 2026-09-10「不用自动第 xx 章命名。不同的人会用节，幕，所以不要替用户做决定」）
 *  → 当场建空文件并入树、跳过去；打已有名 = 归档 / 链接（ADR-0009 §6）。散页上只有「子节」= 链出去的新散页。 */
async function addPageFlow(where: "sibling" | "child"): Promise<boolean> {
  if (!project.canEdit()) return false;
  const cur = project.current(); if (!cur) return false;
  const inTree = project.isInTree(cur);
  if (where === "sibling" && !inTree) return false;
  const hint = where === "sibling" ? t("edge.addSiblingHint") : inTree ? t("edge.addChildHint") : t("edge.addLooseHint");   // 散页：一句不带解释（user 2026-09-10「这种说明也不要」）
  // 「Markdown 页」勾（v4.0.1）：不勾 = 纯文本页；缺省跟当前页同一种，没有设置项。打的名字自己带 .txt / .md 就照打的算，打已有页的名字 = 归档，都不看它
  const r = await openInputSheetEx(t(where === "sibling" ? "edge.addSiblingTitle" : "edge.addChildTitle"), { message: hint, placeholder: t("edge.namePh"), okLabel: t("common.ok"), secondary: { label: t("edge.fromImage") }, checkbox: { label: t("edge.newMarkdown"), checked: project.currentTextExt() === "md" } });
  const v = r?.value;   // 「从图片…」= 同一个 sheet 的副按钮（user 2026-09-10 同意）
  if (v === INPUT_SECONDARY) { void pickImagesFlow(false, where); return false; }   // 位置已选（兄弟 / 子节）→ 再选图片
  if (v == null || !v.trim()) return false;
  const ext = r!.checked ? "md" : "txt";
  const ok = where === "sibling" ? project.newSibling(v, ext) : project.newChild(v, ext);
  if (ok) { edgeSidebar.render(); focusWriting(); }
  return ok;
}
/** 挪到…（user 2026-09-10「点之后弹一个对话框，搜索，下拉，选中，就 reparent 了」）：通用 pick sheet（sheets.ts openPickSheet）搜主干里的页 → 放到它之下 / 之后；
 *  固定首行「书的末尾（顶层）」= v2.1.6 的「归入主干」并进来（空树唯一入口仍在）。子树跟着走，文案写明子节数。散页首行 / 顶栏「+」菜单 / 树行 ⋯ 菜单三处同一条路。 */
const MOVE_END = "\u0000end";   // pick sheet 固定首行「书的末尾」的哨兵（含 NUL，不会和页名撞）
/** 孤儿页 = 废弃的 `_废-` 页 + 没有入链、也不在主干的散页（user 2026-09-30「不是一键全删除，而是一个系统的列举所有孤儿的入口」）。 */
function orphanPages(): { name: string; discarded: boolean; links: number }[] {
  if (!project.active()) return [];
  return project.nodeNames().map((name) => ({ name, discarded: project.isDiscarded(name), links: project.backlinksOfPage(name).length }))
    .filter((o) => o.discarded || (!project.isInTree(o.name) && o.links === 0))
    .sort((a, b) => Number(b.discarded) - Number(a.discarded) || a.name.localeCompare(b.name, "zh"));
}
/** 孤儿页入口：pick sheet 列全部孤儿（可搜），选一页 → 打开 / 挪到… / 废弃 / 彻底删除（只对 `_废-`，删前确认）。做完一件回到列表，直到取消。 */
async function orphansFlow(): Promise<void> {
  for (;;) {
    const rows = orphanPages(); if (!rows.length) { setStatus(t("edge.noResults")); return; }
    const r = await openPickSheet<string, "open" | "move" | "discard" | "purge">(t("edge.orphansTitle"), {
      message: t("edge.orphansHint"), placeholder: t("edge.orphansPh"), emptyText: t("edge.noResults"),
      search: (q) => rows.filter((o) => !q.trim() || o.name.toLowerCase().includes(q.trim().toLowerCase()))
        .map((o) => ({ value: o.name, hint: o.name, label: `${nodeDisplayName(o.name)} · ${t(o.discarded ? "edge.orphanDiscarded" : "edge.orphanLoose")}`, icon: project.isInTree(o.name) ? undefined : "file" })),
      actions: (row) => project.isDiscarded(row.value)
        ? [{ id: "open", label: t("edge.orphanOpen"), primary: true }, { id: "purge", label: t("edge.purge") }]
        : [{ id: "open", label: t("edge.orphanOpen"), primary: true }, { id: "move", label: t("edge.moveTo") }, { id: "discard", label: t("edge.discard") }],
    });
    if (!r) return;
    const name = r.value, shown = nodeDisplayName(name);
    if (r.action === "open") { project.jump(name); edgeSidebar.render(); focusWriting(); return; }
    if (r.action === "move") { await movePageFlow(name); continue; }
    if (r.action === "discard") {
      const n = project.subtreeCount(name); const prefix = t("edge.discardPrefix");
      if (await openConfirmSheet(n ? t("edge.discardTitleTree", { name: shown, n }) : t("edge.discardTitle", { name: shown }), n ? t("edge.discardMsgTree", { prefix, n }) : t("edge.discardMsg", { prefix }), { danger: true, okLabel: t("edge.discard") }) && project.discardPage(name)) {
        const first = project.lastDiscarded()[0];
        setStatus(t("edge.discarded", { from: nodeDisplayName(first?.from ?? name), to: nodeDisplayName(first?.to ?? name) }));
      }
      continue;
    }
    if (r.action === "purge") {
      const n = project.subtreeCount(name);   // 连它文件夹里的一起删：面上写明几页
      if (await openConfirmSheet(t("edge.purgeTitle", { name: shown }), n ? t("edge.purgeMsg", { n }) : t("edge.purgeMsgNoLinks"), { danger: true, okLabel: t("edge.purge") })) { project.purgePage(name); edgeSidebar.render(); }
      continue;
    }
  }
}
async function movePageFlow(name: string): Promise<boolean> {
  if (!project.canEdit()) { if (project.active() && project.readOnly()) setStatus(t("edge.lockedHint"), { error: true }); return false; }
  const n = project.subtreeCount(name);
  const r = await openPickSheet<string, "under" | "after" | "end">(t("edge.moveTitle", { name: nodeDisplayName(name) }), {
    ...(n ? { message: t("edge.moveHintTree", { n }) } : {}), placeholder: t("edge.movePh"), emptyText: t("edge.noResults"),
    search: (q) => [{ value: MOVE_END, label: t("edge.moveRootEnd"), icon: "book" }, ...project.moveTargets(name, q).map((x) => ({ value: x, label: nodeDisplayName(x), hint: x }))],
    actions: (row) => row.value === MOVE_END ? [{ id: "end", label: t("edge.movePutHere"), primary: true }] : [{ id: "under", label: t("edge.moveUnder"), primary: true }, { id: "after", label: t("edge.moveAfter") }],
  });
  if (!r) return false;
  if (!project.movePage(name, r.action === "end" ? { kind: "end" } : { kind: r.action, anchor: r.value })) return false;
  const shown = nodeDisplayName(name);
  setStatus(r.action === "end" ? t("edge.movedEnd", { name: shown }) : t(r.action === "under" ? "edge.movedUnder" : "edge.movedAfter", { name: shown, to: nodeDisplayName(r.value) }));
  edgeSidebar.render(); focusWriting();
  return true;
}
/** 导出这一支（ADR-0014 §6）：子树 DFS 拼成一篇稿 → 存进书库（撞名 hex4）或下载一份；无地的书只有下载。名字归 user（默认 = 页名）。种类跟着这一支最上面那一页：Markdown 页 → .md，其余 → .txt（v4.0.3）。 */
async function exportBranchFlow(name: string): Promise<void> {
  if (!project.active()) return;
  const isLocal = project.home()?.kind === "local";
  const def = nodeDisplayName(name).replace(/\.[A-Za-z0-9]{1,8}$/, "");
  const kind: TextDocKind = nodeKind(name) === "md" ? "md" : "txt";
  const v = await openInputSheet(t("edge.exportTitle", { name: nodeDisplayName(name) }), { message: t("edge.exportHint", { ext: kind }) + (project.encrypted() ? "\n" + t("edge.exportPlainNote") : ""), defaultValue: def, placeholder: t("edge.namePh"), okLabel: isLocal ? t("edge.exportDownload") : t("edge.exportSave"), secondary: isLocal ? undefined : { label: t("edge.exportDownload") } });
  if (v == null) return;
  const download = isLocal || v === INPUT_SECONDARY;
  const title = (download && v === INPUT_SECONDARY ? def : v).trim() || def;
  try {
    const text = project.exportBranchText(name);
    if (download) { triggerDownload(new Blob([text], { type: `text/${kind === "md" ? "markdown" : "plain"};charset=utf-8` }), `${title}.${kind}`); setStatus(t("edge.exportDone", { name: title })); return; }
    const sealIt = project.encrypted();   // 加密书导出到书库 = 新稿也封（下载是人明确要的文件，不算）
    if (sealIt && !(await ensureUnlocked())) { setStatus(t("project.encryptSkipped"), { error: true }); return; }
    const created = await exportBranchToLibrary(title, text, parseDocName(project.name() ?? "").dir, { encrypted: sealIt, kind });
    setStatus(t("edge.exportDone", { name: parseDocName(created).stem }));
  } catch (e) { reportError(e); setStatus(t("edge.exportFailed", { e: e instanceof Error ? e.message : String(e) }), { error: true }); }
}
/** 章节名两侧的上一页 / 下一页 chevron（全树前序 DFS；树首 / 树尾 / 散页 → 灰；锁着 / 无书 → 整颗藏）。页脚那排 2026-09-10 撤（user「不应该浪费页脚的空间…放在标题行，用 ⟨ ⟩ 的 svg」）。 */
//   v2.1.26：页脚也有一对（user 2026-09-30「同意也加导航，和页头一样」）——纸整张滚，写到末尾时下一页就在手边。
const pagePrev = $<HTMLButtonElement>("pagePrev"), pageNext = $<HTMLButtonElement>("pageNext");
const pagePrevFoot = $<HTMLButtonElement>("pagePrevFoot"), pageNextFoot = $<HTMLButtonElement>("pageNextFoot");
function renderPageNav(): void {
  const nb = project.active() && !project.locked() ? project.neighborhood() : null;
  for (const [prev, next] of [[pagePrev, pageNext], [pagePrevFoot, pageNextFoot]] as const) {
    prev.hidden = next.hidden = !nb;
    prev.disabled = !nb?.prev; next.disabled = !nb?.next;
    prev.title = nb?.prev ? nodeDisplayName(nb.prev) : t("edge.prev"); next.title = nb?.next ? nodeDisplayName(nb.next) : t("edge.next");
  }
}
for (const b of [pagePrev, pagePrevFoot]) b.addEventListener("click", () => { if (project.prevPage()) edgeSidebar.render(); });
for (const b of [pageNext, pageNextFoot]) b.addEventListener("click", () => { if (project.nextPage()) edgeSidebar.render(); });
// ── 纸面亲缘（v2.1.9，user 2026-09-26「父亲页面拉到最下面可以显示孩子页面的目录列表，然后标题栏也有回到上一级的链接，这样导航就舒服」）：
//   `.. 父页名` 住章节名上方（顶层页藏：顶栏已是书名；与侧栏 `..` 行同一语汇）；子节目录住正文之下，有子节就露。
//   一张纸模型（v2.1.26，user 2026-09-30「对的，整张纸滚」）：正文框高度 = 内容高度、自己不滚，滚的是 main.surface；目录紧跟正文最后一行；
//   以前「正文滚到底才露目录」的迟滞（v2.1.11）随内部滚动一起退役。
const parentLink = $<HTMLButtonElement>("parentLink"), parentLinkName = $("parentLinkName"), pageDateButton = $<HTMLButtonElement>("pageDate");
const childToc = $("childToc"), childTocList = $("childTocList"), pageEl = document.querySelector<HTMLElement>(".page")!, pageBody = $("pageBody");
let tocChildren: string[] = [];
// 稿纸几何（行高 / 写字线 / 矮屏档）：src/ui/paper.ts。（「宽稿纸」档与 device-kv paperWidth 2026-09-30 撤了，user「加宽可以撤了」；旧值不读不删。）
const dockHeightNow = (): number => parseFloat(document.documentElement.style.getPropertyValue("--dock-h")) || 0;
// ── 像素字体的格子 + 液晶屏（v3.1.6，user 2026-12-07「小黑屋把原来的像素字体换成新的5x7像素字体」「液晶屏的效果看一下怎么做」）：
//   排版 = ui/pixel-layout.ts（2026-12-08 重写：一个字像素 = 整数个物理像素；一行 = 若干个点宽的字依次排，字宽从字体读；两种屏 1602 / 12864），正文由 ui/lcd.ts 按物理像素画，文本框的字填成透明、只管光标 / 选区 / 输入法。
//   这里只做接线：每次量稿纸之前（paper 的 beforeMeasure）把字号和右边垫的宽度写进 CSS；点阵从解析好的像素字体里取。
let pixelNow: PixelGrid | null = null, pixelCols = 1;
/** 两款像素字体各自的点阵和字宽（选了才解析）；pixelGlyphs = 现在这一款的。 */
const pixelGlyphSets = new Map<FontId, PixelGlyphs>();
let pixelGlyphs: PixelGlyphs | null = null;
/** 哪种屏跟着字体走：5 宽 = 1602 那种字符屏，3 宽 = 12864 那种整面点阵屏。 */
const pixelScreen = (): PixelScreen => (document.body.dataset.pxw === "3" ? "matrix" : "cells");
function layoutPixelGrid(): void {
  if (document.body.dataset.font !== "pixel") {
    if (pixelNow) { pixelNow = null; document.body.style.removeProperty("--editor-font"); pageEl.style.removeProperty("--px-pad"); alignPixelTitle(); }
    return;
  }
  const view = editorEl.ownerDocument.defaultView ?? window, bcs = getComputedStyle(document.body);
  const g = pixelGrid({
    dpr: view.devicePixelRatio || 1,
    basePx: parseFloat(bcs.getPropertyValue("--editor-font-base")) || 24,
    scale: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--font-scale")) || 1,
    lineDots: PIXEL_LINE_DOTS[Number(document.body.dataset.chars)] ?? 10,
  });
  document.body.style.setProperty("--editor-font", `${g.fontCss}px`);
  if (editorEl.clientWidth === 0) return;   // 文本框还没显示出来（开机的罩、锁卡、图片页）：先不算，显示出来时宽度变了会再来
  const { cols, pad } = lineWidthFor(editorEl.clientWidth, g.dotCss);   // clientWidth 含左右垫的宽度：就是文本框的整宽
  pageEl.style.setProperty("--px-pad", `${Math.floor((pad / 2) * 64) / 64}px`);   // 多出来的宽度左右各垫一半，字块居中
  pixelNow = g; pixelCols = cols;
  alignPixelTitle();
}
/** 章节名对齐正文的格子（user 2026-12-07「标题的对齐和液晶效果也记得做」）：不让浏览器按像素居中（左右剩奇数格时会错开半个字、点阵对不上），
 *  改成左对齐、左边空 ⌊(一行格数 − 字数) / 2⌋ 格——格子从正文第一格那条线算起；章节名框两边有上一页 / 下一页的钮，放不下就从框里第一个整格开始排。
 *  算出来的左右垫宽写在章节名框上，框里一行几格给它那一份液晶层用。 */
let titleCols = 1, titleLead = 0;
function alignPixelTitle(): void {
  const el = document.getElementById("nodeTitle") as HTMLTextAreaElement | null; if (!el) return;
  const g = pixelNow;
  if (!g || el.getClientRects().length === 0) { el.style.removeProperty("padding-left"); el.style.removeProperty("padding-right"); titleLead = 0; return; }
  el.style.paddingLeft = "0px"; el.style.paddingRight = "0px";
  const er = editorEl.getBoundingClientRect(), tr = el.getBoundingClientRect();
  const x0 = er.left + editorEl.clientLeft + (parseFloat(getComputedStyle(editorEl).paddingLeft) || 0), cell = g.dotCss * CELL_DOTS;
  const first = Math.ceil((tr.left - x0) / cell - 1e-6), last = Math.floor((tr.right - x0) / cell + 1e-6);   // 框里能放下的整格 [first, last)
  let dots = 0; for (const ch of el.value || el.placeholder) dots += pixelGlyphs?.adv(ch.codePointAt(0)!) || CELL_DOTS;
  const n = Math.ceil(dots / CELL_DOTS);   // 章节名占几格（3 宽字体的西文不满一格：按总点数折成格，居中仍然落在正文的格子线上）
  let start = first;
  if (n <= last - first) start = Math.min(last - n, Math.max(first, Math.floor((pixelCols - n) / 2)));
  const padL = Math.max(0, x0 + start * cell - tr.left);
  const { cols, pad } = lineWidthFor(tr.width - padL, g.dotCss);
  el.style.paddingLeft = `${Math.floor(padL * 64) / 64}px`; el.style.paddingRight = `${pad}px`;
  titleCols = cols; titleLead = start - first;   // 字左边那几格（框里第一个整格到字之间）液晶层照样画没亮的点
  if (cols > last - start) titleCols = Math.max(1, last - start);
}
/** 液晶屏的样子（黄绿底、没亮的点、点之间的缝）：只在像素字体下有；设置里的开关 = synced prefs `lcdScreen`，缺 = 开。 */
const lcdScreenPref = (): boolean => prefs.getItem<boolean>("lcdScreen") !== false;
const lcd = createLcd({
  textarea: editorEl, scroller: () => scroller(),
  grid: () => pixelNow, width: () => pixelCols * CELL_DOTS, screen: pixelScreen, glyphs: () => pixelGlyphs,
  fillPage: () => true,
  dots: () => document.body.classList.contains("lcd-screen"),
  inkColor: () => getComputedStyle(editorEl).color, paperColor: () => getComputedStyle(pageEl).backgroundColor,
  onMode: (on, reason, detail) => {
    if (on) { lcdRowsRetried = false; return; }
    if (reason === "char") setStatus(t("lcd.fallbackChar", { char: detail ?? "" }));
    else if (reason === "rows") {
      // 行数对不上，多半是格子按旧宽度算的（宽度变了而没收到通知）：下一帧整个重算一次；还对不上才说
      if (lcdRowsRetried) { setStatus(t("lcd.fallbackRows")); return; }
      lcdRowsRetried = true;
      requestAnimationFrame(() => { paper.refresh(); syncBodyHeight(); if (!lcd.active()) setStatus(t("lcd.fallbackRows")); });
    }
  },
});
let lcdRowsRetried = false;
// 文本框宽度变了就重算格子（v3.1.8，user 2026-12-07「刚打开页面的时候没有，有时候要交互一次」「画的行数和文本框实际的行数对不上…显示了这个」）：
//   一行几格是按文本框的宽度算的；纸宽变了而窗口大小没变（开机时的罩 / 锁卡收起、侧栏开合、出现滚动条）以前收不到通知，
//   液晶层还按旧格数画——先是画的和光标错开，下一次核对时行数对不上就收起，要等某次交互让稿纸重算才回来。
if (typeof ResizeObserver === "function") {
  let lastW = -1, queued = false;
  new ResizeObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {   // 不在通知里改版面（改了又触发通知 = 浏览器报「ResizeObserver loop」）：下一帧再算
      queued = false;
      const w = editorEl.clientWidth;   // 含左右垫宽：垫宽是按这个数算的，改垫宽不改它，不会自己触发自己
      if (w === lastW) return;
      lastW = w;
      if (document.body.dataset.font === "pixel" && w > 0) { titleFitKey = ""; fitTitle(); paper.refresh(); syncBodyHeight(); }
    });
  }).observe(editorEl);
}
const paper = createPaper({ page: pageEl, editor: editorEl, dockHeight: dockHeightNow, onChanged: () => { syncBodyHeight(); syncMarkdown(); }, beforeMeasure: layoutPixelGrid, lineHeightOverride: () => pixelNow?.lineCss ?? null });
// 内置字体（兜底，src/fonts.ts）：不挡启动——没到之前 CSS 落到系统字体，到了浏览器自己重排，这里把稿纸几何重量一遍。探针等它用 __xhw.fontReady。
const fontReady: Promise<boolean> = installSansFont().then((ok) => { if (ok) { try { titleFitKey = ""; fitTitle(); paper.refresh(); syncBodyHeight(); } catch (e) { reportError(e, "log"); } } return ok; });
/** 正文框高度 = 内容行数 × 行高（量的是看不见的孪生框，paper.contentHeight），子节目录 = (1 + 子节数) × 行高紧跟其后——一切都是整行，
 *  所以目录的每一行都坐在稿纸的线上（v2.1.17，user 2026-09-29「章后面的超链接我也想做成就像文字一样就在线上的」）。图片页正文框藏着、目录照露。 */
/** 章节名框随内容长高（v2.1.30，user 2026-09-30「也自动加行？」「自动加行同意」）：单行起步的 textarea，量 scrollHeight 落成高度，再重算纸面（alignTop 把正文上沿补到整像素，别绕开）。 */
const nodeTitleEl = $<HTMLTextAreaElement>("nodeTitle");
/** 章节名也用液晶层画（user 2026-12-07「标题的对齐和液晶效果也记得做」）；排不进格子时不出声，照常由浏览器排字。 */
const titleLcd = createLcd({
  textarea: nodeTitleEl, scroller: () => scroller(),
  grid: () => pixelNow, width: () => titleCols * CELL_DOTS, lead: () => titleLead * CELL_DOTS, screen: pixelScreen, glyphs: () => pixelGlyphs,
  dots: () => document.body.classList.contains("lcd-screen"),
  inkColor: () => getComputedStyle(nodeTitleEl).color, paperColor: () => getComputedStyle(pageEl).backgroundColor,
});
let titleFitKey = "";
function fitTitle(): void {
  // 值和宽度都没变就别量（v2.1.32）：每次本地落盘都会 syncTitle → 这里；量高度要先把框压到 0 再复原，Chrome 的 scroll anchoring 把这一缩一长
  //   算成「正文上方的东西变了」——缩时 scrollTop 被夹在 0，长回来却加上去，打字时页面每 200 ms 往下走一截（user 2026-09-30「打字的时候为什么页面会往下滚」）。
  //   字号也进判据（v2.3.18）：改字号档时值和宽度可以都不变（手机上纸宽受屏限制），框却留着旧字号的高度 → 大字被裁、小字留空（user 2026-10-01「超大字的情况下标题行被裁了」）。
  alignPixelTitle();   // 像素字体：字数变了，左边空几格跟着变
  const key = `${nodeTitleEl.value}\u0000${nodeTitleEl.clientWidth}\u0000${getComputedStyle(nodeTitleEl).fontSize}\u0000${nodeTitleEl.style.paddingLeft}`;
  if (key === titleFitKey) return;
  titleFitKey = key;
  const keep = sheet.scrollTop;   // 真要量的时候也把滚动位置锁住，量完放回
  nodeTitleEl.style.height = "0px";
  const h = nodeTitleEl.scrollHeight;
  nodeTitleEl.style.height = h > 0 ? `${h}px` : "";
  if (sheet.scrollTop !== keep) sheet.scrollTop = keep;
  syncBodyHeight();
}
window.addEventListener("resize", () => { titleFitKey = ""; fitTitle(); });
// ── Markdown 页的另外两种显示（工单 markdown-epoch 第 5、7 刀；.md ∧ 不是像素屏 ∧ 不在逐段 / 小窗里）：
//   这台设备选了所见即所得（缺省）= 排好的样子，不然 = 正文框里的原文。修改锁不影响选哪一种，只管能不能改：锁着画成品（v4.0.4），没锁画能写的那一种（v4.0.9），
//   样子一样（user 2026-12-25「锁没锁以后不要特殊处理，保持原样就行」）。真相一直只有正文框。──
/** 现在开着一页 Markdown（书里的 .md 页，或者 Markdown 稿）："write" = 能改，"read" = 修改锁锁着。不是 Markdown、或者没有字可看（密码锁着、没取下来）= null。 */
function markdownOpen(): "write" | "read" | null {
  if (project.active()) return project.locked() || project.currentKind() !== "md" ? null : project.readOnly() ? "read" : "write";
  const st = editor.state;
  return !editor.isParked() && (!!st.name || !!st.pendingDate) && !st.locked && !st.unavailable && editor.kind() === "md" ? "write" : null;
}
/** 所见即所得在这里用不了的原因（像素屏、逐段照原文写）；用得了 = null。 */
function wysiwygBlocked(): "pixel" | "adv" | null { return document.body.dataset.font === "pixel" ? "pixel" : document.body.classList.contains("adv") ? "adv" : null; }
mdPage = createMarkdownDisplay({
  host: $("markdownPage"), editor: editorEl,
  page: () => {
    const open = markdownOpen();
    if (!mdEditOn || !open || wysiwygBlocked()) return null;
    const at = { id: pageKey(), seat: textSeat };
    if (open === "read") return { ...at, version: project.session(), edit: false };
    return { ...at, version: project.active() ? project.nodeNames().filter((n) => nodeKind(n) === "image").map((n) => `${n}\t${project.session()?.project.nodes.get(n)?.modified ?? 0}`).join("\n") : "", edit: true };   // 书里多了、少了、换过图片页：写着的这一页要重画图
  },
  label: t("md.editAria"),
  room: () => { const cs = getComputedStyle(sheet); return Math.max(72, 0.4 * (sheet.clientHeight - (parseFloat(cs.scrollPaddingTop) || 0) - (parseFloat(cs.scrollPaddingBottom) || 0))); },
  onFollow: () => followCaret(),
  onPicture: (page) => { void boards?.show(page); },
  holdFormula: () => { if (!ime.isComposing()) return false; setStatus(t("fk.composing")); return true; },
  image: (src, own) => {
    const from = project.current(), s = project.session();
    const to = resolvePageTarget(src, from ?? "", from && s ? project.nodeNames() : []);
    if (to.kind === "url") return /^data:image\//i.test(to.url) ? { kind: "image", url: to.url } : { kind: "note", text: t("md.imageExternal"), external: to.url };   // 外站的图不取：黄线区没开过（CSP 也挡着）
    if (!from || !s) return { kind: "note", text: t("md.imageDraft", { src }) };   // 单篇稿没有放图的地方
    if (to.kind === "missing") return { kind: "note", text: to.suggest ? t("md.imageSuggest", { src, right: to.suggest }) : t("md.imageMissing", { src }) };
    const bytes = nodeKind(to.path) === "image" ? s.bytesOf(to.path) : null;
    if (!bytes) return { kind: "note", text: t("md.imageNotPicture", { src }) };
    const board = readBoard(bytes);
    return { ...(board && { ink: true, ...(board.size && { size: board.size }), ...(!project.readOnly() && { open: to.path, tip: t("board.openTip") }), ...(!board.drawn && { note: t("board.behind") }) }), kind: "image", url: own(URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: IMAGE_MIME[nodeExt(to.path)] ?? "application/octet-stream" }))) };
  },
  brokenImage: (src) => t("md.imageBroken", { src }), mathError: (e) => t("md.mathError", { e }),
  layout: () => ({ lineHeight: paper.lineHeight(), font: parseFloat(getComputedStyle(editorEl).fontSize) || 16, columns: paper.columns(), blank: paper.blank(), rows: rowAlignPref() ? { base: paper.baseline(), rule: paper.ruleTop() } : null }),
  scroller: () => scroller(), rowTop: (offset) => paper.rowTop(offset),
  onSwitched: () => { applyInputModeTo(mdPage?.field()); syncBodyHeight(); if (imeDockReady) { imeDock.render(); renderKbToggle(); } warmFormula(); },
  onFailed: (what, e) => { reportError(e, "log"); setStatus(t(what === "view" ? "md.viewFailed" : "md.mathFailed"), { error: true }); },
});
/** 现在开着的是哪一页：换一页 / 换一篇就换一个字符串。 */
function pageKey(): string { return project.active() ? `book\u0000${project.displayName() ?? ""}\u0000${project.current() ?? ""}` : `txt\u0000${editor.state.name ?? editor.state.pendingDate ?? ""}`; }
// 照原文写 Markdown 时，回车、退格、Tab、Shift+Tab 和所见即所得一样（工单 markdown-paper 第 3 刀）。逐段那个框照旧
createSourceKeys(editorEl, () => (markdownOpen() === "write" && !mdPage?.shown() ? `${pageKey()}\u0000${textSeat}` : null));
// ── 在 Markdown 原文里写公式（v4.0.7，工单 markdown-epoch 第 6 刀）：光标落在公式里，候选条那一带就画出它；离开就收。正文框一点不动。小窗里不画。──
mathPreview = createSourcePreview({
  root: $("mathPreview"), editor: editorEl,
  writing: () => {
    const md = project.active() ? !project.locked() && project.currentKind() === "md" : !editor.state.locked && editor.kind() === "md";
    return md && !pip?.active && !mdPage?.shown() && writingFocused() ? pageKey() : null;
  },
  // 给光标那一行留出两行的地方；逐段时正文在下面的框里，顶到顶栏就行
  ceiling: () => (parseFloat(getComputedStyle(sheet).scrollPaddingTop) || 0) + (adv?.active ? 0 : 2 * paper.lineHeight()),
  mathError: (e) => t("md.mathError", { e }),
  onGrown: (height) => { document.body.style.setProperty("--math-h", `${height}px`); followCaret(); },
  onFailed: (e) => { reportError(e, "log"); setStatus(t("md.previewFailed"), { error: true }); },
});
function syncBodyHeight(): void {
  paper.alignTop(pageBody);
  const lh = paper.lineHeight();
  bodyLen = editorEl.value.length;
  const rowsNow = Math.max(1, Math.round(paper.contentHeight() / lh));
  const h = `${rowsNow * lh}px`;
  if (editorEl.style.height !== h) editorEl.style.height = h;
  lcd.sync(rowsNow);   // 像素字体：把正文画出来；顺手核对它排的行数和文本框实际的行数
  titleLcd.sync(pixelNow ? Math.max(1, Math.round(nodeTitleEl.clientHeight / pixelNow.lineCss)) : undefined);
  childToc.hidden = !(tocChildren.length > 0 && project.active());
  syncAdvHeight(lh);
}
/** 对话框的总高（styles.css `--adv-h`）= 行数 × 行高 + 上下留白 10 × 2 + 边框 2。写在 body 上：候选条 / toast 不在纸里，读不到纸上的行高。行高（字号档 / 行宽 / 字体装好）在这里跟上。 */
function syncAdvHeight(lh = paper.lineHeight()): void {
  const rows = `${advLines() * lh}px`, v = `${advLines() * lh + 22}px`;   // --adv-rows-h = 只有字（主窗口 / 小窗各加各的留白，v3.0.7）
  if (document.body.style.getPropertyValue("--adv-rows-h") !== rows) document.body.style.setProperty("--adv-rows-h", rows);
  if (document.body.style.getPropertyValue("--adv-h") !== v) document.body.style.setProperty("--adv-h", v);
}
/** 光标跟随的兜底：浏览器插字后会把光标滚进最近的可滚祖先（Chromium / WebKit 都会），但键盘那一块露收 / iOS 视口变了它不管——
 *  光标那一行不在纸的可见区（顶栏之下、键盘之上）就把纸滚过去。量光标行用同一个孪生框（光标在末尾时不用再量）。
 *  `pin` = 不管在不在可见区，都把光标行放到最下面那个位置（下面只剩一行看头）；小窗一打开时用。对话框模式下焦点在对话框，这里不动纸。 */
function followCaret(pin = false): void {
  const row = mdPage?.focused() ? mdPage.caretRow() : null;   // 所见即所得里：光标那一行归它量
  if (!row && editorEl.ownerDocument.activeElement !== editorEl) return;   // 纸在小窗里时焦点在小窗的 document 上
  const sc = scroller();
  const lh = paper.lineHeight();
  const atEnd = (editorEl.selectionEnd ?? 0) >= editorEl.value.length;
  const bottom = row ? row.bottom : editorEl.getBoundingClientRect().top + (atEnd ? editorEl.clientHeight : paper.caretBottom());   // 光标行底边（视口坐标）；光标在末尾 = 正文框高度（框高 = 内容行数 × 行高），不量孪生框
  const top = row ? row.top : bottom - lh;
  // 可见区 = scroll-padding（顶栏之下、键盘之上，各再留 8px）。不读 padding：底部让位是 .surface::after 占位块（v2.3.40，WebKit bug 316902，见 styles.css「一张纸模型」）
  const cs = getComputedStyle(sc);
  const viewTop = sc.getBoundingClientRect().top + (parseFloat(cs.scrollPaddingTop) || 0) - 8;
  const over = mathPreview?.top() ?? Infinity;   // 公式预览露着：光标行要在它上面，看头那一行就不留了（预览自己占着地方）
  const viewBottom = Math.min(over, sc.getBoundingClientRect().bottom - (parseFloat(cs.scrollPaddingBottom) || 0) + 8);
  // 所见即所得：公式预览贴在公式下面，它的下沿也要露出来，但不许为它把光标行顶出上沿
  const under = row?.below != null ? Math.min(row.below, viewBottom - 8 + (top - lh) - (viewTop + 8)) - bottom : 0;
  const ahead = over < Infinity ? 0 : Math.max(lh, under);
  // 只补到边距，不再多滚一行（v2.1.33，user 2026-09-30「打字的时候为什么页面会往下滚」：以前两支各多加一个 lh → 每次换行跳两行，
  //   手机上可见区只有十来行，手感就是「页面往下滚」；「WXHW 更新」量到 delta = 2 × lh）。文字全走管线的 setRangeText，浏览器不做 reveal，这里多少就是多少。
  //   滚动量对齐设备像素：光标行底边是小数，直接加上去 scrollTop 就带小数，dpr 3 上字和线的相位对不上（ruled-audit drift 0.50 抓到）。
  //   留一行看头（光标行下面 / 上面还能看见一行）：放在**条件**里而不是滚动量里——这样每换一行只滚一行，末行下面仍有一条线（ruled-audit 末行 gap 靠它）。
  const dpr = window.devicePixelRatio || 1; const snap = (v: number) => Math.round(v * dpr) / dpr;
  if (pin || bottom + ahead > viewBottom - 8) sc.scrollTop = snap(Math.max(0, sc.scrollTop + (bottom + ahead - (viewBottom - 8))));
  else if (top - lh < viewTop + 8) sc.scrollTop = snap(sc.scrollTop - ((viewTop + 8) - (top - lh)));
}
function renderPageKin(): void {
  const nb = project.active() && !project.locked() ? project.neighborhood() : null;
  const parent = nb?.parent ?? null;
  parentLink.hidden = !parent;
  parentLinkName.textContent = parent ? listName(parent, hideDatePrefixOn()) : "";
  parentLink.title = parent ? t("kin.parentTitle", { name: nodeDisplayName(parent) }) : ""; parentLink.setAttribute("aria-label", parentLink.title);
  parentLink.classList.toggle("kin-hidden", !!parent && project.isHiddenInTree(parent));   // 上级本身不出门 → `..` 也灰（user 2026-09-30「hidden 的话正文里的链接也应该有颜色变化」）
  // 立项日期那一行：页名开头有日期就写全；没有 = 淡的「设日期」；锁着又没有日期、或加密没解开 = 空着占位
  const cur = nb?.current ?? null, own = cur ? pageDate(cur) : null, showDate = !!cur && (!!own || project.canEdit());
  pageDateButton.textContent = own ? fmtPageDate(own.date) : t("edge.dateSet");
  pageDateButton.classList.toggle("unset", !own); pageDateButton.classList.toggle("blank", !showDate);
  pageDateButton.title = cur ? t("edge.dateTitle", { name: nodeDisplayName(cur) }) : "";
  tocChildren = nb?.children ?? [];
  childTocList.innerHTML = "";
  const s = project.session();
  for (const n of tocChildren) {
    const li = document.createElement("li");
    // hidden（2026-09-30）：正文里的目录行和侧栏同一套——只变灰不画图标（user「都改颜色了那么眼睛图标就不要了吧」）
    const hiddenSelf = project.isHidden(n), hiddenUp = !hiddenSelf && project.isHiddenInTree(n);
    const b = document.createElement("button"); b.type = "button"; b.className = "child-toc-row" + (hiddenSelf ? " hidden-self" : hiddenUp ? " hidden-inherited" : ""); b.dataset.name = n;
    const meta = s?.project.nodes.get(n);
    const pd = pageDate(n);
    b.title = nodeDisplayName(n) + " · " + (meta ? t("edge.times", { created: fmtTime(meta.created), modified: fmtTime(meta.modified) }) : nodeDisplayName(n)) + (hiddenSelf ? " · " + t("edge.hiddenTip") : hiddenUp ? " · " + t("edge.hiddenBy", { name: nodeDisplayName(project.hiddenAncestor(n) ?? "") }) : "");
    const kindIcon = nodeKind(n) === "image" ? `<svg class="ico" aria-hidden="true"><use href="#image"/></svg>` : "";
    b.innerHTML = (kindIcon || `<svg class="ico" aria-hidden="true"><use href="#chevron-right"/></svg>`) + `<span class="child-toc-name"></span>` + (pd ? `<span class="child-toc-sub">${fmtPageDate(pd.date)}</span>` : "");   // 右边小字 = 立项日期（v3.1.1；没有 = 不显示。改在侧栏点）
    b.querySelector(".child-toc-name")!.textContent = listName(n, hideDatePrefixOn());
    b.addEventListener("click", () => { project.jump(n); edgeSidebar.render(); focusWriting(); });
    li.dataset.dragGroup = "children"; li.dataset.name = n;   // 拖拽排序（v3.1.0，src/ui/drag-reorder.ts）
    li.appendChild(b); childTocList.appendChild(li);
  }
  syncBodyHeight();
}
// 子节目录拖拽排序（v3.1.0，user 2026-12-01「帮我加一个拖拽排序子页的功能」）：鼠标按住拖、手指长按再拖；放下 = 当前页的孩子整层换序（mode.reorderChildren，锁着不动）。
enableDragReorder({ container: childTocList, rowSelector: "li[data-drag-group]", canDrag: () => project.canEdit(), onDrop: (_g, names) => { const cur = project.current(); if (cur) project.reorderChildren(cur, names); } });
pageDateButton.addEventListener("click", () => { const cur = project.current(); if (cur) edgeSidebar.openDate(pageDateButton, cur); });
parentLink.addEventListener("click", () => { const p = project.neighborhood()?.parent; if (p) { project.jump(p); edgeSidebar.render(); focusWriting(); } });
// 打字热路径（v2.3.31，user 2026-10-04「键盘反应尽量灵敏，不要被阻塞，不要卡。高实时要求」）：每次 input 都把全文塞进孪生框量两遍（正文高度 + 光标行），
//   3 万字一次 ≈ 30 ms（CPU ×4 量的，空格上屏 21 → 80 ms、有 70 ms 的长任务）。改成：只加了字 = 行数只会多不会少 → 正文框自己的 scrollHeight 就够；
//   字变少（删 / 替换）或停手 300 ms 后才量全文校正；光标在末尾时光标行底边 = 正文框高度，不量。
let bodyLen = -1, bodyFullTimer: ReturnType<typeof setTimeout> | null = null, lastTypingAt = 0;
/** 停手了再做（任何按键都把计时往后推——组字中的字母不发 input，只看 input 会在连打的两个词之间跳出来，CPU ×4 量到 55–70 ms 的长任务）。 */
function afterTypingPause(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
  const tick = (): ReturnType<typeof setTimeout> => setTimeout(() => { const left = lastTypingAt + ms - Date.now(); if (left > 0) bodyFullTimer = setTimeout(() => { bodyFullTimer = tick(); }, left); else fn(); }, ms);
  return tick();
}
function syncBodyHeightOnInput(): void {
  const len = editorEl.value.length, grew = bodyLen >= 0 && len >= bodyLen && !!editorEl.style.height;
  bodyLen = len;
  if (bodyFullTimer) clearTimeout(bodyFullTimer);
  // 字变少（删 / 替换）：120 ms 后量全文把多出来的行收掉；只加了字：停手 1.5 s 才量一次全文校正（替换选区、折行变化这类「加了字行数却少了」的少见情形在这里归位）
  bodyFullTimer = grew ? afterTypingPause(() => { bodyFullTimer = null; syncBodyHeight(); }, 1500) : setTimeout(() => { bodyFullTimer = null; syncBodyHeight(); }, 120);
  if (!grew) return;
  const lh = paper.lineHeight(), sh = editorEl.scrollHeight;
  if (sh > editorEl.clientHeight + 0.5) editorEl.style.height = `${Math.max(1, Math.round(sh / lh)) * lh}px`;
}
editorEl.addEventListener("input", () => { if (mdPage?.editing()) return; syncBodyHeightOnInput(); lcd.sync(); followCaret(); });   // 末尾续写：正文长一行目录跟着下一行；光标行不在可见区就把纸滚过去
window.addEventListener("resize", () => { paper.refresh(); syncBodyHeight(); followCaret(); });   // 键盘 / 转屏 / 缩放改了容器高度与设备像素比
/** 「点一下」而不是「按下」（v2.1.34，user 2026-09-30「滚动浏览的时候不应该触发软键盘」）：手指落下就给焦点的话，划纸面滚动也会把软键盘叫出来。
 *  按下记位置，抬起时没怎么动（< 10px、< 600 ms）才算点。鼠标照旧按下即算（没有滚动手势）。 */
function onTap(el: EventTarget, want: (e: PointerEvent) => boolean, run: (e: PointerEvent) => void, opts: { capture?: boolean } = {}): void {
  let down: { id: number; x: number; y: number; t: number } | null = null;
  el.addEventListener("pointerdown", (ev) => { const e = ev as PointerEvent; if (!want(e)) { down = null; return; } if (e.pointerType === "mouse") { run(e); down = null; return; } down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; }, opts);
  el.addEventListener("pointerup", (ev) => { const e = ev as PointerEvent; if (!down || down.id !== e.pointerId) return; const d = down; down = null; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10 && performance.now() - d.t < 600 && want(e)) run(e); }, opts);
  el.addEventListener("pointercancel", () => { down = null; }, opts);
}
// 正文下方的空白纸面：点了照样能写（光标到末尾），别让人以为纸「断」了；划动不算
pageBody.addEventListener("pointerdown", (e) => { if (e.target === pageBody) e.preventDefault(); });   // 按下别抢焦点、别起选区
onTap(pageBody, (e) => e.target === pageBody, () => {
  const toEnd = (): void => { const n = editorEl.value.length; try { editorEl.setSelectionRange(n, n); } catch { /* ignore */ } };
  if (mdPage?.editing()) { toEnd(); focusWriting(); } else { focusWriting(); toEnd(); }   // 所见即所得给焦点的那一下才去看正文框的选区
});
// ── 导出 = 当前页全页进剪贴板（v2.1.9，user 2026-09-26「加一个当前页全页复制到剪切板的功能，放在三条杠的弹出菜单的书库和设置中间，加一个导出按钮…方便的导出分享功能其实很重要」）：
//   txt 稿 = 整篇；书的文字页 = 这一页（textarea 里的活字，所见即所得）；图片页 = 图片本身（PNG 直给，其余经 codec 转 PNG——系统剪贴板只认 PNG；ClipboardItem 里塞 Promise 保住 Safari 的用户手势）。
//   锁着 / 空页 / 浏览器不支持 → toast 说清，不谎报已复制。
async function copyCurrentPage(): Promise<void> {
  const locked = project.active() ? project.locked() : editor.state.locked;
  if (locked) { setStatus(t("copy.locked"), { error: true }); return; }
  if (project.active() && project.currentKind() === "image") { await copyCurrentImage(); return; }
  const text = editorEl.value;
  if (!text.trim()) { setStatus(t("copy.empty")); return; }
  try {
    await writeClipboardText(text);
    const st = statsForText(text);
    setStatus(t("copy.done", { cjk: st.cjk, en: st.en }));
  } catch (e) { reportError(e, "log"); setStatus(t("copy.failed", { e: errText(e) }), { error: true }); }
}
async function writeClipboardText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return; }
  // 退路（旧 WebView / 非安全上下文）：借 textarea 全选 + execCommand，选区与滚动原样放回
  const el = editorEl; const s0 = el.selectionStart, e0 = el.selectionEnd, top = sheet.scrollTop;
  el.focus(); el.select();
  if (document.activeElement !== el) throw new Error("clipboard unavailable");   // 正文框没在显示（成品、所见即所得）：拿不到焦点，下面那句复制的会是别的字
  const ok = document.execCommand("copy");
  el.setSelectionRange(s0, e0); sheet.scrollTop = top;
  if (!ok) throw new Error("clipboard unavailable");
}
async function copyCurrentImage(): Promise<void> {
  const bytes = project.pageBytes(), cur = project.current();
  if (!bytes || !cur) { setStatus(t("copy.empty")); return; }
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) { setStatus(t("copy.imageUnsupported"), { error: true }); return; }
  const png: Promise<Blob> = nodeExt(cur) === "png"
    ? Promise.resolve(new Blob([bytes as unknown as BlobPart], { type: "image/png" }))
    : (async () => { const img = await decodeToRgba(new Blob([bytes as unknown as BlobPart])); const out = await encodePng(img.data, img.w, img.h, 0); return new Blob([out as unknown as BlobPart], { type: "image/png" }); })();
  try { await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]); setStatus(t("copy.doneImage")); }
  catch (e) { reportError(e, "log"); setStatus(t("copy.failed", { e: errText(e) }), { error: true }); }
}
// ── 导出（v2.3.1，2026-09-30 user「先做图片导出吧，这个今晚就能用」「wysiwyg，就用编辑器的行宽」「所以就是和我直觉一样，长图，pdf，文本」）：
//   侧栏「导出」= 一张 sheet：复制文字（v2.1.9 的那一下）/ 长图：这一页 · 这一支 · 整本（txt 稿 = 整篇）。
//   长图 = 所见即所得：look 从编辑器此刻的 computed style 量来（字体栈 / 字号 / 行高 / 正文框宽 / 纸色 / 墨色 / 写字线），
//   排版 = src/export/long-image.ts（纯函数），落像素 = image/codec.ts（唯一 canvas 点），PNG = vendored UPNG。
//   分享必须在用户手势里调（iOS Safari）：先生成、再弹「好了」sheet，点「分享」那一下才 navigator.share；没有 share 的（Quest / 桌面）= 下载；一张时还能进剪贴板。
type LongImageScope = "page" | "branch" | "book" | "draft";
// ── 导出排版跟编辑器的行宽走（user 2026-09-30「导出跟编辑器的行宽走啊」）：每行几个字 = 设置 → 行宽（同步偏好跟人走，14 / 20 / 28），像素/字定死（long-image PX_PER_CHAR），行距跟档。
//   v2.3.19（user 2026-10-01「所以轻小说我写的时候用14来逼对话和节奏，20导出？那么导出是否还是需要一个随着书持久化的另外的节奏选项？」「好，同意。加」）：
//   导出可以另有一个行宽——只在导出面板里选，**默认跟编辑器**；选过就记进这本书 editor-state 的 `exportLineWidth`（算正经改动、标脏——2026-10-21 F-23；之前直写不标脏，关书前没打字就丢）；txt 稿没有 editor-state → 只记到这次打开为止（不为它新开持久化的键）。
//   选回和编辑器一样的那一档 = 撤掉另选（重新跟着走）。只管长图和 PDF，复制文字不看它。
let draftExportChars: number | null = null;   // txt 稿的另选（只在内存里）
function exportCharsPref(): number {
  const v = project.active() ? project.session()?.project.editorState.exportLineWidth?.charsPerLine : draftExportChars;
  return typeof v === "number" && CHARS_PRESETS.includes(v) ? v : editorCharsPref();
}
function setExportChars(n: number): void {
  const follow = n === editorCharsPref();
  const s = project.active() ? project.session() : null;
  if (s) project.setBookPrefs({ exportLineWidth: follow ? undefined : { charsPerLine: n } });   // 书的属性：标脏、走落盘节律（F-23）
  else draftExportChars = follow ? null : n;
}
/** 导出排版：像素字体每个字都是 0.75 个字号宽（PDF 和长图都按这个算行宽）。draftExportFont 在下面声明，所以这里是函数不是常量。 */
function currentTypeset(): ExportTypeset { const ts = typesetFor(exportCharsPref()); const f = exportFontPref(); return isPixelFont(f) ? { ...ts, charEm: PIXEL_CHAR_EM, narrowCell: f === "pixel3w" ? 4 / 6 : 1 } : ts; }
// ── 导出字体（v2.3.21，user 2026-10-01「萌神拼音也vendor进去吧，导出的时候还蛮需要的（需要导出和编辑分开配置吗？）」）：
//   编辑器永远是黑体，不给选；**只有导出**（长图 / PDF）可以换成萌神拼音（汉字头上带拼音）。和导出行宽同一套：导出面板里选，记进这本书 editor-state 的 `exportFont`
//   （没有 = 黑体；算正经改动、标脏——2026-10-21 F-23），txt 稿只记到这次打开为止。拼音字体 12 MB，选了、真要导出时才取。
/** 像素字体画进长图时的字号：一个字像素 = 4 个图像素 → 字号 32（8 的倍数才不糊）、一格宽 24。一个字只占 0.75 个字号宽（6×8 的格子），行宽按格子算（ExportTypeset.charEm）。 */
const PIXEL_FONT_PX = 32, PIXEL_CHAR_EM = 0.75;
let draftExportFont: FontId | null = null;
//   v2.3.26：导出**默认跟编辑器的字体走**（editorFontPref）；在导出面板另选了才分开，选回和编辑器一样的那一款 = 撤掉另选（同导出行宽）。
const asFontId = (v: unknown): FontId | null => (typeof v === "string" && (FONT_IDS as readonly string[]).includes(v) ? (v as FontId) : null);
function exportFontPref(): FontId { return asFontId(project.active() ? project.session()?.project.editorState.exportFont : draftExportFont) ?? editorFontPref(); }
function setExportFont(id: FontId): void {
  const follow = id === editorFontPref(); const s = project.active() ? project.session() : null;
  if (s) project.setBookPrefs({ exportFont: follow ? undefined : id });
  else draftExportFont = follow ? null : id;
}
/** 导出用的字体到位：黑体 = 开机就在装的那一款；拼音 = 现在取、现在装（盖一层「取字体」）。拿不到 → 说清楚、返回 false。 */
async function ensureExportFont(): Promise<boolean> {
  await fontReady;
  const id = exportFontPref(); if (id === "sans") return true;
  const ok = await withBusy(t("export.fontLoading"), async () => (await installFont(id)) && !!(await builtinFont(id)));
  if (!ok) setStatus(t("export.fontFailed"), { error: true });
  return ok;
}
type ExportFormat = "sealed" | "text" | "image" | "pdf" | "txt" | "cover";
/** 导出 sheet（v2.3.17，user 2026-10-01「长图的选项帮我精简一下…页 支 本 字 图 pdf」）：范围和格式是两条正交的轴——
 *  一条段选定范围（这一页 / 这一支 / 整本；txt 稿只有整篇，不画段选）+ 一条段选定长图 / PDF 的行宽（v2.3.19）+ 三个钮定格式（复制文字 / 长图 / PDF）。一层 sheet。
 *  以前是五个钮（复制只有这一页、长图三个范围各一个钮、PDF 再弹第二层选范围）。「这一支」只在这页底下真有子页时才露（否则和这一页是同一件事）。
 *  书名和封面只属于整本：这一页 / 这一支不带（collectExport 的 front）。 */
/** 一键规整标点（2026-10-16，user「一键把标点符号或者选中的标点符号全部正则化」）：有选区只改选区，否则整页。
 *  规则 = src/zh-punct.ts（和语音听写同一个深模块）；改字走 replaceRange（进 undo 栈、发 input → 落盘 / 重排版照常）；选区 / 光标 / 滚动原样放回。 */
function tidyPunctuation(): void {
  if (!canEditNow()) { setStatus(t("punct.cantEdit"), { error: true }); return; }
  const el = editorEl, all = el.value;
  const hadSel = el.selectionStart !== el.selectionEnd;
  const s = hadSel ? el.selectionStart : 0, e = hadSel ? el.selectionEnd : all.length;
  const before = all.slice(s, e), { text: after, changes } = tidyPunct(before);
  if (after === before) { setStatus(t("punct.none")); return; }
  const caret = el.selectionStart, top = sheet.scrollTop;
  el.focus({ preventScroll: true });
  replaceRange(el, s, e, after);
  try { if (hadSel) el.setSelectionRange(s, s + after.length); else { const c = Math.min(caret, el.value.length); el.setSelectionRange(c, c); } } catch { /* ignore */ }
  if (mdPage?.editing()) focusWriting();
  sheet.scrollTop = top;
  adv?.sync();   // 对话框开着：框跟上正文（正文框藏着拿不到焦点，上面走的是 setRangeText）
  setStatus(t(hadSel ? "punct.doneSel" : "punct.done", { n: changes }));
}
$("tidyPunctButton").addEventListener("click", () => tidyPunctuation());   // 设置 → 输入法（v3.0.1 从侧栏顶行搬来，文字钮）
async function exportSheetFlow(): Promise<void> {
  const inBook = project.active();
  if (inBook ? project.locked() : editor.state.locked) { setStatus(t("export.locked"), { error: true }); return; }
  const cur = inBook ? project.current() : null, s = inBook ? project.session() : null;
  const scopes: { label: string; value: LongImageScope }[] = [];
  if (inBook) {
    scopes.push({ label: t("export.scope.page"), value: "page" });
    if (cur && s && project.isInTree(cur) && s.branchOrder(cur).length > 1) scopes.push({ label: t("export.scope.branch"), value: "branch" });
    scopes.push({ label: t("export.scope.book"), value: "book" });
  }
  const note = (scope: LongImageScope): string => {
    const st = scopeStats(scope);
    return (activeEncrypted() ? t("export.encryptedNote") + "\n" : "") + (st ? t("export.scopeStats", { cjk: st.cjk, en: st.en, pages: st.pages }) + (st.images ? t("export.scopeStatsImages", { images: st.images }) : "") + "\n" + imageLine(st.img) + " · " + t("export.pdfPages", { n: st.pdfPages }) : t("export.empty"));   // 页数跟着范围和行宽那两条段选变（点一下就重算）
  };
  // 第二条段选 = 导出的行宽（长图 / PDF）：默认跟编辑器，点了就记（setExportChars）
  // 长图约多高：像素 + 折成几屏；超过单张上限的提前说会问怎么切
  const imageLine = (img: { width: number; height: number }): string => t(img.height > SINGLE_IMAGE_MAX_HEIGHT ? "export.imageSizeOver" : "export.imageSize", { h: img.height.toLocaleString("en-US"), screens: Math.max(1, Math.round(img.height / screenHeightFor(img.width))) });
  // 第三条 = 导出的字体：黑体 / 拼音（萌神）。点了就记（setExportFont）；字体本身到真导出时才取
  const extras = [
    { label: t("export.widthLabel"), options: CHARS_PRESETS.map((n) => ({ label: String(n), value: n })), initial: exportCharsPref(), onChange: (n: number) => setExportChars(n) },
    { label: t("export.fontLabel"), options: [{ label: t("export.font.sans"), value: "sans" as FontId }, { label: t("export.font.pinyin"), value: "pinyin" as FontId }, { label: t("export.font.pixel"), value: "pixel" as FontId }, { label: t("export.font.pixel3w"), value: "pixel3w" as FontId }], initial: exportFontPref(), onChange: (id: FontId) => setExportFont(id) },
  ];
  // 第四条 = TXT 正文里自己的 # 标题（v2.3.57）：书才有（txt 稿没有页名，正文原样）
  const headingsRow = { label: t("export.bodyHeadingsLabel"), options: (["shift", "escape", "raw"] as const).map((v) => ({ label: t(`export.bodyHeadings.${v}`), value: v as BodyHeadings })), initial: exportBodyHeadingsPref(), onChange: (v: BodyHeadings) => setExportBodyHeadings(v) };
  const rows = inBook ? [...extras, headingsRow] : extras;
  // 第四个钮 TXT（v2.3.55）：图片页的「这一页」没有正文，不露
  const choices = (scope: LongImageScope): Choice<ExportFormat>[] => {
    const imagePage = scope === "page" && inBook && project.currentKind() === "image";
    const enc = activeEncrypted();   // 出门规则（F-181）：加密的默认给加密副本，明文是显式选项
    return [
      ...(enc ? [{ label: t("export.fmt.sealed"), value: "sealed" as const, primary: true }] : []),
      { label: t(imagePage ? "export.fmt.copyImage" : "export.fmt.text"), value: "text", primary: !enc },
      { label: t("export.fmt.image"), value: "image" }, { label: t("export.fmt.pdf"), value: "pdf" },
      ...(imagePage ? [] : [{ label: t("export.fmt.txt"), value: "txt" as const }])];
  };
  // 这一页 / 这一支可以另指一张图片页当封面（v2.3.25，user 2026-10-01「导出非整本的时候可以指定封面图片（某一页），然后长图也有效」）：书里有图片页才露这颗钮；选完回到这张 sheet
  const hasImages = !!s && [...s.project.nodes.keys()].some((n) => nodeKind(n) === "image");
  const aux = (scope: LongImageScope): Choice<ExportFormat> | null => {
    if (!cur || !hasImages || (scope !== "page" && scope !== "branch")) return null;
    const pc = partCoverOf(cur);
    return { label: pc ? t("export.partCover", { name: nodeDisplayName(pc) }) : t("export.partCoverNone"), value: "cover" };
  };
  let scope0: LongImageScope = inBook ? "page" : "draft";
  for (;;) {
    extras[0]!.initial = exportCharsPref(); extras[1]!.initial = exportFontPref(); headingsRow.initial = exportBodyHeadingsPref();
    const check = { label: t("export.embedText"), checked: exportEmbedPref(), onChange: (v: boolean) => setExportEmbed(v) };
    const r: { scope: LongImageScope; value: ExportFormat } | null = await openScopedChoiceSheet<LongImageScope, ExportFormat>(t("export.title"), { scopes, initial: scope0, extras: rows, note, choices, aux, check });
    if (!r) return;
    if (r.value === "cover") { if (cur) await pickPartCoverFlow(cur); scope0 = r.scope; continue; }
    if (r.value === "sealed") await exportSealedCopyFlow();
    else if (r.value === "text") await copyScopeText(r.scope);
    else if (r.value === "image") await exportLongImageFlow(r.scope);
    else if (r.value === "txt") await exportTxtFlow(r.scope);
    else await exportPdfFlow(r.scope);
    return;
  }
}
/** 「这一页 / 这一支」导出用的封面：起点页 → 图片页，记在这本书的 editor-state（exportCovers；算正经改动、标脏——2026-10-21 F-23）。指的页没了 / 不是图片 → 当没有。 */
function partCoverOf(root: string): string | null {
  const s = project.session(); const v = s?.project.editorState.exportCovers?.[root];
  return v && s!.project.contents.has(v) && nodeKind(v) === "image" ? v : null;
}
function setPartCover(root: string, img: string | null): void {
  const s = project.session(); if (!s) return;
  const m = { ...(s.project.editorState.exportCovers ?? {}) };
  if (img) m[root] = img; else delete m[root];
  project.setBookPrefs({ exportCovers: Object.keys(m).length ? m : undefined });
}
const PART_COVER_NONE = "\u0000none";
async function pickPartCoverFlow(root: string): Promise<void> {
  const s = project.session(); if (!s) return;
  const inBranch = new Set(s.branchOrder(root));
  const images = [...s.project.nodes.keys()].filter((n) => nodeKind(n) === "image").sort((x, y) => Number(inBranch.has(y)) - Number(inBranch.has(x)));   // 这一支里的图排前面
  const r = await openPickSheet<string, "use" | "none">(t("export.partCoverTitle", { name: nodeDisplayName(root) }), {
    message: t("export.partCoverMsg"), placeholder: t("export.partCoverPh"), emptyText: t("edge.noResults"),
    search: (q) => [{ value: PART_COVER_NONE, label: t("export.partCoverNoneRow") }, ...images.filter((n) => !q.trim() || nodeDisplayName(n).toLowerCase().includes(q.trim().toLowerCase())).map((n) => ({ value: n, label: nodeDisplayName(n), icon: "image" }))],
    actions: (row) => (row.value === PART_COVER_NONE ? [{ id: "none", label: t("export.partCoverClear"), primary: true }] : [{ id: "use", label: t("export.partCoverUse"), primary: true }]),
  });
  if (!r) return;
  setPartCover(root, r.action === "use" ? r.value : null);
}
/** 落款：导出时间（本机时间，到分钟）。user 2026-10-01「导出图片和pdf应该能写一下导出时间」。 */
function exportStamp(): string {
  const d = new Date(), p2 = (v: number): string => String(v).padStart(2, "0");
  return t("export.stamp", { time: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}` });
}
/** 这个范围出门的量（hidden 的支不算）：正文页的字 / 词、正文页数、图片页数。没有可导出的 → null。 */
function scopeStats(scope: LongImageScope): { cjk: number; en: number; pages: number; images: number; /** 出 PDF 大约多少页（估的，不排版） */ pdfPages: number; /** 不切时长图大约多高 / 多宽（估的） */ img: { width: number; height: number } } | null {
  const src = collectExport(scope); if (!src) return null;
  let cjk = 0, en = 0, pages = 0, images = 0;
  for (const it of src.items) { if (it.kind === "image") { images++; continue; } const st = statsForText(it.text); cjk += st.cjk; en += st.en; pages++; }
  const dim = (b: Uint8Array): { w: number; h: number } => sniffImageSize(b) ?? { w: 3, h: 4 };
  const img = estimateLongImageHeight({ title: src.coverTitle ?? src.title, date: src.date, front: src.front, cover: src.cover ? dim(src.cover) : null, sections: src.items.map((it) => (it.kind === "text" ? it : { kind: "image" as const, ...dim(it.bytes) })) }, longImageTypeset());
  return { cjk, en, pages, images, pdfPages: estimatePdfPages(src.items, currentTypeset(), src.front), img };
}
/** 长图用的排版：像素字体字号 32（8 的倍数才不糊），别的 30。 */
function longImageTypeset(): ExportTypeset { return isPixelFont(exportFontPref()) ? { ...currentTypeset(), pxPerChar: PIXEL_FONT_PX, pxStep: 8 } : currentTypeset(); }
/** 这份东西的纯文字：正文页按顺序拼，页与页之间空一行（「复制文字」和嵌进长图的是同一份）。 */
function plainTextOf(src: ExportSource): string {
  return src.items.flatMap((it) => (it.kind === "text" ? [it.text.replace(/\s+$/, "")] : [])).join("\n\n") + "\n";
}
/** 长图里附不附文字（藏在图片文件的元数据里；v2.3.25，user 2026-10-01「能不能把文字给顺便嵌入到png里面，jpeg能嵌入吗」「就是导出剪切板的文字，然后也可以选择不嵌入」）。
 *  缺省附。关掉记进这本书 editor-state 的 exportEmbedText: false；txt 稿只记到这次打开。 */
let draftExportEmbed = true;
function exportEmbedPref(): boolean { return project.active() ? project.session()?.project.editorState.exportEmbedText !== false : draftExportEmbed; }
function setExportEmbed(on: boolean): void {
  const s = project.active() ? project.session() : null;
  if (s) project.setBookPrefs({ exportEmbedText: on ? undefined : false });
  else draftExportEmbed = on;
}
/** 「复制文字」：这一页 / 整篇 = v2.1.9 那一下（图片页 = 图片本身）；这一支 / 整本 = 正文页按目录顺序拼成一篇（和「导出这一支」的 txt 同一种拼法：只拼正文、页与页之间空一行）。 */
async function copyScopeText(scope: LongImageScope): Promise<void> {
  if (scope === "page" || scope === "draft") { await copyCurrentPage(); return; }
  const src = collectExport(scope); const pages = (src?.items ?? []).filter((it) => it.kind === "text").length;
  if (!src || !pages) { setStatus(t("export.empty")); return; }
  const text = plainTextOf(src);
  try { await writeClipboardText(text); const st = statsForText(text); setStatus(t("copy.doneScope", { cjk: st.cjk, en: st.en, pages })); }
  catch (e) { reportError(e, "log"); setStatus(t("copy.failed", { e: errText(e) }), { error: true }); }
}
/** TXT 正文里自己写的 # 标题怎么办（v2.3.57，user 2026-10-23「加一行段选」）：缺省 = 加级（挪到页名底下，规则见 export/markdown-tree.ts）；另选记进这本书 editor-state 的 exportBodyHeadings（1.1.0，算正经改动、标脏）。txt 稿没有页名，这一行不露。 */
function exportBodyHeadingsPref(): BodyHeadings { return project.session()?.project.editorState.exportBodyHeadings ?? "shift"; }
function setExportBodyHeadings(v: BodyHeadings): void { if (project.active()) project.setBookPrefs({ exportBodyHeadings: v === "shift" ? undefined : v }); }
/** 「TXT」（v2.3.55，user 2026-10-23「导出应该还有一个txt的方案，也是和其他导出一样分三个scope」）：markdown 树（v2.3.56 页名分级、v2.3.57 正文标题三选，export/markdown-tree.ts）存成一个 .txt（UTF-8），
 *  走长图 / PDF 同一张「好了」sheet（分享 / 下载）。文件名同 PDF（书名 · 页名）。这个范围一页正文都没有 → 没有可导出的。字数 = 正文的（同导出面板那一行，不算页名）。 */
function renderTxtFile(scope: LongImageScope): { file: File; pages: number; cjk: number; en: number; tree: boolean } | null {
  const src = collectExport(scope); const pages = (src?.items ?? []).filter((it) => it.kind === "text").length;
  if (!src || !pages) return null;
  const st = statsForText(plainTextOf(src));
  const name = (src.title || "export").replace(/[\\/:*?"<>|]/g, "-") + ".txt";
  const pagesMd: MarkdownPage[] = src.items.flatMap((it) => (it.kind === "text" ? [it] : []));
  return { file: new File([markdownTree(pagesMd, src.kind === "book" ? exportBodyHeadingsPref() : "raw")], name, { type: "text/plain" }), pages, cjk: st.cjk, en: st.en, tree: src.kind === "book" };
}
async function exportTxtFlow(scope: LongImageScope): Promise<void> {
  const r = renderTxtFile(scope);
  if (!r) { setStatus(t("export.empty")); return; }
  await offerFiles([r.file], t("txt.readyTitle", { pages: r.pages }), t("txt.readyMsg", { cjk: r.cjk, en: r.en, size: humanSize(r.file.size) }) + (r.tree ? t("txt.readyTree") : ""));
}
/** 编辑器贡献的「样子」（字体栈、纸色墨色、稿纸的样子）；字号档 / 框宽 / 行距不抄（字号档是每台设备的无障碍设置，抄进图 = 从 iPad 和 Win Mini 导出来的图不一样；行距跟导出档走）。 */
function editorLook(): LongImageLook {
  const cs = getComputedStyle(editorEl), root = getComputedStyle(document.documentElement), pg = getComputedStyle(pageEl);
  const v = (name: string, fallback: string): string => root.getPropertyValue(name).trim() || pg.getPropertyValue(name).trim() || fallback;
  return {
    family: cs.fontFamily,
    paper: pg.backgroundColor || "#fff", ink: v("--ink", "#1b1b1b"), inkSoft: cs.color || "#222222", muted: v("--ink-muted", "#888888"),
    marks: { style: document.body.classList.contains("lcd-screen") ? "none" : paperStylePref(), line: v("--line", "#d8d2c4"), dot: v("--line-strong", "#b8af9c") },   // 液晶屏开着时编辑器里纸上什么都不画，导出也不画
    link: resolveCssColor(v("--accent-strong", "#7a3d14"), "#7a3d14"),   // 子节目录的链接色（styles.css .child-toc-row）；变量里是 color-mix()，先让浏览器算成具体的颜色（PDF 那边只认具体的）
  };
}
/** 封面的配色 = 书架封面那一套（styles.css --cover-*，跟主题走）；txt 稿是一张纸（--cover-sheet*）。 */
function coverLook(kind: "book" | "draft"): CoverLook {
  const root = getComputedStyle(document.documentElement); const c = (name: string, fb: string): string => resolveCssColor(root.getPropertyValue(name).trim() || fb, fb);
  return { paper: kind === "draft" ? c("--cover-sheet", "#f4f2ec") : c("--cover-paper", "#e9e3d5"), ink: kind === "draft" ? c("--cover-sheet-ink", "#4d4a44") : c("--cover-ink", "#43382c"), inkSoft: c("--cover-ink-soft", "#857b6a"), spine: c("--cover-spine", "#d2c9b5"), spineEdge: c("--cover-spine-edge", "#c2b8a2") };
}
/** 让浏览器把一个 CSS 颜色写法（变量里可能是 color-mix() 之类）算成具体的颜色串。 */
function resolveCssColor(value: string, fallback: string): string {
  const el = document.createElement("span"); el.style.display = "none"; el.style.color = fallback; el.style.color = value;
  document.body.appendChild(el); const c = getComputedStyle(el).color; el.remove();
  return c || fallback;
}
async function imageRef(bytes: Uint8Array): Promise<ImageRef> { const blob = new Blob([bytes as unknown as BlobPart]); const { w, h } = await probeSize(blob); return { blob, w, h }; }
/** 导出的原料（长图 / PDF 共用）：txt 稿 = 整篇；书 = 这一页 / 这一支（子树 DFS）/ 整本（全树 DFS，散页不含；hidden 的支剪掉）；图片页原位；封面 = graph.json cover 指的那页的高清字节。 */
type ExportItem = { kind: "text"; heading: string | null; text: string; /** 在目录树里的层级，相对这次导出的起点（PDF 书签按它嵌套） */ level?: number; /** 子节目录：这次一起出门的直接子页（target = items 里的序号） */ toc?: { label: string; target: number }[] } | { kind: "image"; bytes: Uint8Array };
interface ExportSource { title: string; date: string | null; cover: Uint8Array | null; /** 封面 + 书名那一段：整本 / 整篇才有 */ front: boolean; /** 封面上印的名字（不给 = title） */ coverTitle?: string; /** 封面按书还是按 txt 稿画 */ kind: "book" | "draft"; /** 书名是没起名的消歧码（封面上用淡色印） */ soft: boolean; items: ExportItem[] }
function collectExport(scope: LongImageScope): ExportSource | null {
  if (scope === "draft") {
    const text = editorEl.value; if (!text.trim()) return null;
    const st = editor.state; const stem = st.name ? parseDocName(st.name).stem : (st.pendingTitle || st.pendingDate || "");
    const { date, title } = splitDatedName(stem);
    return { title: title || stem, date, cover: null, front: true, kind: "draft", soft: date != null && isCodeTitle(title), items: [{ kind: "text", heading: null, text }] };
  }
  const s = project.session(); const cur = project.current(); if (!s || !cur) return null;
  project.commitEditor();
  // hidden（2026-09-30；2026-10-01 user「导出当前支和本页的时候忽视本页的visibility，只看子叶的」）：点名的这一页一定出门——它自己藏没藏不看；这一支 = 它 + 底下没藏的；整本 = 剪掉所有 hidden 的支
  const names = scope === "page" ? [cur] : s.exportOrder(scope === "branch" ? cur : null);
  const items: ExportItem[] = []; const at = new Map<string, number>();   // 页名 → items 里的序号
  const baseDepth = scope === "book" ? 1 : Math.max(1, treePath(s.project, cur).length);   // 层级从这次导出的起点算（整本 = 最外层的页是 0）
  for (const n of names) {
    const k = nodeKind(n);
    if (isTextPage(n)) { at.set(n, items.length); const lv = Math.max(0, treePath(s.project, n).length - baseDepth); items.push({ kind: "text", heading: nodeDisplayName(n), text: readNodeText(s.project, n) ?? "", ...(lv ? { level: lv } : {}) }); }
    else if (k === "image") { const b = s.bytesOf(n); if (b) { at.set(n, items.length); items.push({ kind: "image", bytes: b }); } }
  }
  if (!items.length) return null;
  // 子节目录（v2.3.22，user 2026-10-01「导出的时候要不要也加子叶的页面内链接（做好pdf链接），一个是wysiwyg，一个是不然的话目录是空的就很奇怪」）：
  //   和纸上的子节目录同一份名单，但只列**这次一起出门的**（隐藏的、范围外的不列——所以「这一页」没有目录）。PDF 里每行是链接 + 页码；长图里是文字。
  for (const [n, i] of at) {
    const it = items[i]!; if (it.kind !== "text") continue;
    const toc = treeChildren(s.project, n).flatMap((c) => (at.has(c) ? [{ label: nodeDisplayName(c), target: at.get(c)! }] : []));
    if (toc.length) it.toc = toc;
  }
  const stem = parseDocName(project.name() ?? "").stem; const { date, title } = splitDatedName(stem);
  // 书名和封面只属于整本（user 2026-10-01「这一支的话是不是就应该没有书名和封面了」）：这一页 / 这一支从章节名直接开始；出处留在页脚小字和文件名里（书名 · 页名）
  //   v2.3.25：这一页 / 这一支可以另指一张图片页当封面（partCoverOf）——指了才有封面那一段，封面上印的是这一页的名字
  if (scope !== "book") { const pc = partCoverOf(cur), pb = pc ? s.bytesOf(pc) : null; return { title: `${title || stem} · ${nodeDisplayName(cur)}`, date: null, cover: pb ?? null, front: !!pb, coverTitle: nodeDisplayName(cur), kind: "book", soft: false, items }; }
  const cp = project.coverPage(); const cb = cp && nodeKind(cp) === "image" ? s.bytesOf(cp) : null;
  return { title: title || stem, date, cover: cb ?? null, front: true, kind: "book", soft: date != null && isCodeTitle(title), items };
}
async function collectLongImage(scope: LongImageScope): Promise<LongImageSpec | null> {
  const src = collectExport(scope); if (!src) return null;
  const sections: LongImageSection[] = [];
  for (const it of src.items) sections.push(it.kind === "text" ? it : { kind: "image", heading: null, image: await imageRef(it.bytes) });
  const look = editorLook(); const fid = exportFontPref(); const custom = fid === "sans" ? null : await builtinFont(fid);
  look.family = `"${FONT_FAMILY[fid]}", ${isPixelFont(fid) ? `"${PIXEL_TOFU_FAMILY}", ` : ""}"${FONT_FAMILY.sans}", ${look.family}`;   // 导出的字体不看编辑器此刻是哪一款（导出可以另选）；这款字体里没有的字落回黑体 / 系统字体
  const pin = custom && custom.font.contextual ? custom : null;   // 注音字体（按词选读音）才要标注
  // canvas 画字不做「按词选读音」那一步（实测）→ 用自己的排字结果把读音写成变体选择符，canvas 认这个
  const ctxOf = pin ? { annotate: (before: string, line: string, after: string): string => pin.font.annotate(line, before, after) } : {};
  return { title: src.title, date: src.date, cover: src.cover ? await imageRef(src.cover) : null, front: src.front, ...(src.coverTitle ? { coverTitle: src.coverTitle } : {}), stamp: exportStamp(), ...(exportEmbedPref() ? { embedText: plainTextOf(src) } : {}), coverLook: { ink: coverLook("book").ink, paper: coverLook("book").paper }, ruby: !!pin, ...ctxOf, sections, look, typeset: longImageTypeset(), sliceLabel: (i: number, n: number): string => t("export.sliceLabel", { i, n }) };
}
/** 文件尺寸（user 2026-09-30「用高压」「默认jpg行吗…是否用jpg你可以pushback」）：按内容定不按阈值猜——纯文字的那张 = 调色板 PNG（256 色；纸底大面积同色，比 JPEG 更小也更锐，微信再压一次也不糊）；有照片（封面 / 插图页）的那张 = JPEG q82。 */
const LONG_IMAGE_JPEG_QUALITY = 82;
async function encodeSlices(spec: LongImageSpec, plan: LongImagePlan): Promise<File[]> {
  const base = (spec.title || "export").replace(/[\\/:*?"<>|]/g, "-");
  const files: File[] = [];
  for (let i = 0; i < plan.slices.length; i++) {
    const sl = plan.slices[i]!;
    const img = await paintScene(sl.w, sl.h, spec.look.paper, sl.ops);
    let bytes = sl.hasImage ? await encodeJpeg(img.data, img.w, img.h, LONG_IMAGE_JPEG_QUALITY) : await encodePng(img.data, img.w, img.h, 256);
    // 文字藏进第一张的文件里（PNG = iTXt，JPEG = 注释段）：拿到原图的人能把字取出来；平台转存会剥掉
    if (i === 0 && spec.embedText) bytes = sl.hasImage ? embedTextJpeg(bytes, spec.embedText) : embedTextPng(bytes, [{ keyword: "Title", text: spec.title }, { keyword: "Software", text: `WebXiaoHeiWu ${APP_VERSION}` }, { keyword: "Description", text: spec.embedText }]);
    const ext = sl.hasImage ? "jpg" : "png";
    files.push(new File([bytes as unknown as BlobPart], plan.slices.length > 1 ? `${base}-${i + 1}.${ext}` : `${base}.${ext}`, { type: sl.hasImage ? "image/jpeg" : "image/png" }));
  }
  return files;
}
/** 无交互路（探针 / 脚本）：超过单张上限就按上限切。opts.family / pxPerChar / charsPerLine = 试字体用的覆盖（2026-09-30 字体试样：像素字要按格子的整数倍画才不糊；不进产品 UI）。 */
async function renderLongImageFiles(scope: LongImageScope, opts: { maxSliceHeight?: number; family?: string; pxPerChar?: number; charsPerLine?: number; rubyBand?: number } = {}): Promise<{ files: File[]; plan: LongImagePlan } | null> {
  if (!(await ensureExportFont())) return null;   // 量字宽之前字体要到位，否则按系统字体折行、画的时候又换了字体
  const spec = await collectLongImage(scope); if (!spec) return null;
  if (opts.family) spec.look = { ...spec.look, family: opts.family };
  if (opts.pxPerChar || opts.charsPerLine || opts.rubyBand != null) spec.typeset = { ...typesetFor(opts.charsPerLine ?? spec.typeset.charsPerLine), ...(opts.pxPerChar ? { pxPerChar: opts.pxPerChar } : {}), ...(opts.rubyBand != null ? { rubyBand: opts.rubyBand } : {}) };
  const m = createTextMeasurer();
  let plan = planLongImage(spec, m, opts);
  if (opts.maxSliceHeight == null && plan.totalHeight > SINGLE_IMAGE_MAX_HEIGHT) plan = planLongImage(spec, m, { maxSliceHeight: SINGLE_IMAGE_MAX_HEIGHT });
  return { files: await encodeSlices(spec, plan), plan };
}
async function exportLongImageFlow(scope: LongImageScope): Promise<void> {
  let spec: LongImageSpec | null;
  if (!(await ensureExportFont())) return;
  try { spec = await collectLongImage(scope); }
  catch (e) { reportError(e, "warning"); setStatus(t("export.failed", { e: errText(e) }), { error: true }); return; }
  if (!spec) { setStatus(t("export.empty")); return; }
  // 尽量一张（user「三屏太难受了」）：只有超过单张上限才问切法
  const m = createTextMeasurer(); let plan = planLongImage(spec, m);
  if (plan.totalHeight > SINGLE_IMAGE_MAX_HEIGHT) {
    const W = plan.width, screen = screenHeightFor(W), maxScreens = Math.floor(SINGLE_IMAGE_MAX_HEIGHT / screen);
    const nCap = planLongImage(spec, m, { maxSliceHeight: SINGLE_IMAGE_MAX_HEIGHT }).slices.length, nSocial = planLongImage(spec, m, { maxSliceHeight: socialSliceHeightFor(W) }).slices.length;
    const v = await openChoiceSheet(t("export.tooTallTitle"), t("export.tooTallMsg", { screens: Math.round(plan.totalHeight / screen), cjk: plan.cjk, max: SINGLE_IMAGE_MAX_HEIGHT, maxScreens }), [
      { label: t("export.sliceCap", { n: nCap, s: maxScreens }), value: "cap" as const, primary: true }, { label: t("export.sliceSocial", { n: nSocial }), value: "social" as const }]);
    if (v == null) return;
    plan = planLongImage(spec, m, { maxSliceHeight: v === "cap" ? SINGLE_IMAGE_MAX_HEIGHT : socialSliceHeightFor(W) });
  }
  let files: File[];
  try { const s = spec, p = plan; files = await withBusy(t("export.making"), () => encodeSlices(s, p)); }
  catch (e) { reportError(e, "warning"); setStatus(t("export.failed", { e: errText(e) }), { error: true }); return; }
  await offerFiles(files, t("export.readyTitle", { n: files.length }), t("export.readyMsg", { cjk: plan.cjk, en: plan.en, pages: plan.textPages, images: plan.imagePages, size: humanSize(files.reduce((a, f) => a + f.size, 0)) }), { copyPng: true });
}
const activeEncrypted = (): boolean => (project.active() ? project.encrypted() : !editor.isParked() && editor.state.encrypted);
/** 加密副本（规则书 §1 第 5 条出门规则，user 11-03 选 b，F-181）：另存到磁盘的默认。容器字节原样出门（和库里、云上那份同一种），带口令可导回；整份，不分范围。 */
async function exportSealedCopyFlow(): Promise<void> {
  try {
    await flushLocalAny();
    if (project.active() ? project.session()?.dirty : editor.hasUnsavedText()) { setStatus(t("export.sealedNotSaved"), { error: true }); return; }   // 容器是落盘那一版：差着没存上的字就不假装是最新的
    const name = activeName(), blob = name ? await sealedBlobOf(name) : null;
    if (!name) { setStatus(t("export.empty")); return; }
    if (!blob) { setStatus(t("export.sealedFailed"), { error: true }); return; }
    const file = new File([blob], `${parseDocName(name).stem}.encrypted.zip`, { type: "application/zip" });
    await offerFiles([file], t("export.sealedReadyTitle"), t("export.sealedReadyMsg", { size: humanSize(file.size) }), { sealed: true });
  } catch (e) { reportError(e, "warning"); setStatus(t("export.failed", { e: errText(e) }), { error: true }); }
}
/** 加密副本导回：先试现在的口令，不对再问这个文件的口令。进库 = 一篇新稿 / 一本新书，用现在的口令封（先封再存）。 */
async function importSealedFile(f: Blob, fileName: string): Promise<void> {
  if (!(await ensureUnlocked())) { setStatus(t("project.encryptSkipped"), { error: true }); return; }
  const tryPw = async (pw: string) => { try { return await appEncryption.unpackContainer(f, pw); } catch { return null; } };
  let r = await tryPw(currentPassword()!);
  if (!r) {
    const tmp = `import-${crypto.randomUUID()}`;
    const ok = await cryptoEnsureFileUnlocked(tmp, { title: t("import.sealedPwTitle"), hint: t("import.sealedPwHint", { name: fileName }), wrong: t("pw.wrong"), ok: t("import.sealedPwOk") }, async (pw) => { r = await tryPw(pw); return r != null; });
    forgetFilePassword(tmp);
    if (!ok || !r) return;
  }
  const got = r!;
  try {
    const metaName = typeof got.meta?.name === "string" ? got.meta.name : "";
    const stem = (metaName ? parseDocName(metaName).stem : "") || fileName.replace(/\.encrypted\.zip$/i, "").replace(/\.zip$/i, "") || formatDate(Date.now());
    const head = new Uint8Array(await got.dataBlob.slice(0, 4).arrayBuffer());
    const isBook = head.length === 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
    const dir = project.active() ? parseDocName(project.name() ?? "").dir : editor.currentDir();
    const created = isBook
      ? await createProjectDoc(stem, got.dataBlob, formatDate(Date.now()), dir, { encrypted: true })
      : await createDoc(stem, decodeTextBytes(new Uint8Array(await got.dataBlob.arrayBuffer())).text, formatDate(Date.now()), dir, { encrypted: true, kind: textKind(metaName) });   // 种类照容器里记的原名（.md / .txt）
    await openAny(created);
    setStatus(t("import.sealedDone", { name: parseDocName(created).stem }));
  } catch (e) { reportError(e); setStatus(t("export.failed", { e: errText(e) }), { error: true }); }
}
/** 「好了」sheet：分享（系统分享面板，要在用户手势里调）/ 下载 /（单张 PNG 时）进剪贴板。长图、PDF、TXT 共用。 */
async function offerFiles(files: File[], title: string, message: string, opts: { copyPng?: boolean; sealed?: boolean } = {}): Promise<boolean> {   // true = 交出去了（分享 / 下载 / 进剪贴板）
  if (!opts.sealed && activeEncrypted()) message += "\n" + t("export.plainNote");   // 出门规则：加密稿的明文格式，下载前明说一句
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const canShare = typeof navigator.share === "function" && !!nav.canShare?.({ files });
  const canCopy = !!opts.copyPng && files.length === 1 && files[0]!.type === "image/png" && typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
  const choices: Choice<"share" | "download" | "copy">[] = [];
  if (canShare) choices.push({ label: t("export.share"), value: "share", primary: true });
  choices.push({ label: t("export.download"), value: "download", primary: !canShare });
  if (canCopy) choices.push({ label: t("export.copyPng"), value: "copy" });
  const v = await openChoiceSheet(title, message, choices);
  if (v == null) return false;
  try {
    if (v === "share") { await navigator.share({ files, title: files[0]!.name }); setStatus(t("export.shared")); }
    else if (v === "copy") { await navigator.clipboard.write([new ClipboardItem({ "image/png": files[0]! })]); setStatus(t("export.copied")); }
    else {
      for (let i = 0; i < files.length; i++) { triggerDownload(files[i]!, files[i]!.name); if (i < files.length - 1) await new Promise((res) => setTimeout(res, 350)); }
      setStatus(files.length === 1 && !files[0]!.type.startsWith("image/") ? t("export.downloadedName", { name: files[0]!.name }) : t("export.downloaded", { n: files.length }));   // PDF / TXT 不按「张」数
    }
    return true;
  } catch (e) { if ((e as { name?: string })?.name === "AbortError") return false; reportError(e, "log"); setStatus(t("export.deliverFailed", { e: errText(e) }), { error: true }); return false; }
}
/** 离开一篇时没存上的字存不进去、另存一份也没成（v3.0.19 出口；user 2026-11-10「同意，挽留，加出口，这时候应该有导出对吧」）：
 *  默认留下（先留着它）；导出 = 屏上这一篇的全文交成一个 .txt（走「好了」那张面：分享 / 下载；不经过库，库正写不进去），交出去了才走，取消回到这三选；
 *  丢掉 = 这一篇停在上一次存上的样子，走。别的面 / 遮罩正开着 = 不弹（弹了会把那一张顶掉），按留下算。 */
async function cannotKeepFlow(o: { name: string; text: string; error: string }): Promise<"go" | "stay" | "not-asked"> {
  if (isSheetOpen() || isBusyActive() || gateIsUp()) return "not-asked";   // v3.0.21：锁屏位上有面（冲突面 / 罩）也算——弹了会被它盖住
  const stem = parseDocName(o.name).stem;
  for (;;) {
    const v = await openChoiceSheet(t("leave.cannotKeepTitle"), t("leave.cannotKeepMsg", { name: stem, e: o.error }), [
      { label: t("leave.stay"), value: "stay" as const, primary: true },
      { label: t("leave.exportThenGo"), value: "export" as const },
      { label: t("leave.discardThenGo"), value: "discard" as const, danger: true },
    ]);
    if (v === "discard") return "go";
    if (v !== "export") return "stay";   // 先留着它 / 取消
    const file = new File([o.text], `${stem.replace(/[\\/:*?"<>|]/g, "-") || "draft"}.txt`, { type: "text/plain" });
    if (await offerFiles([file], t("leave.exportTitle"), t("leave.exportMsg", { name: stem, n: o.text.length }))) return "go";
  }
}
// ── PDF 导出（v2.3.14，user 2026-09-30「只要比高考作文和童话长一点的，导出长图都很费劲。老老实实做 pdf 吧」「先把 pdf 导出给做出来」）：
//   引擎 = src/export/{ttf,pdf,pdf-book}.ts（纯函数）：行宽三档 + 行距跟档（同长图），嵌一款 TrueType 字体的子集，可搜索可复制，带书签。
//   字体来源：内置字体（vendor/fonts/sans.ttf.gz = 思源黑体全量，v2.3.15 进仓）→ 拿不到（离线且没缓存）才让用户选一个本机的 .ttf（只在这次会话的内存里，不落盘、不上传）。
//   页面几何在 pdf-book.ts（v2.3.16：1 : √2、9 pt 实体字号、每页行数由比例推出；user 2026-09-30「同意sqrt2」，提案 §10.5）。
//   图片页 / 封面：JPEG 原字节直塞；别的格式经 codec 解码、拍平白底、转 JPEG q88。
type LoadedFont = { font: TtfFont; label: string };
/** 解析好的内置字体（PDF 嵌字、长图判断哪一行要带前后文）。这次打开期间留着：TtfFont 攥着整份字节（黑体 10 MB / 拼音 20 MB）。 */
const builtinFonts = new Map<FontId, Promise<LoadedFont | null>>();
function builtinFont(id: FontId): Promise<LoadedFont | null> {
  let p = builtinFonts.get(id);
  if (!p) {
    p = (async () => {
      try { const b = await loadFontBytes(id); if (!b) return null; const font = parseTtf(b); return { font, label: font.psName }; }
      catch (e) { reportError(e, "log"); return null; }
    })();
    builtinFonts.set(id, p);
    void p.then((f) => { if (!f) builtinFonts.delete(id); });   // 没拿到的下次重试
  }
  return p;
}
let pickedPdfFont: LoadedFont | null = null;   // 黑体拿不到时用户选的本机字体（只在内存）
const pdfFontInput = $<HTMLInputElement>("pdfFontInput");
function pickOneFile(input: HTMLInputElement): Promise<File | null> {
  return new Promise((resolve) => {
    const done = (f: File | null) => { input.removeEventListener("change", onChange); input.removeEventListener("cancel", onCancel); resolve(f); };
    const onChange = () => done(input.files?.[0] ?? null), onCancel = () => done(null);
    input.addEventListener("change", onChange); input.addEventListener("cancel", onCancel);
    input.value = ""; input.click();
  });
}
async function loadPdfFont(): Promise<LoadedFont | null> {
  const id = exportFontPref();
  const f = await builtinFont(id); if (f) return f;
  if (id !== "sans") { setStatus(t("export.fontFailed"), { error: true }); return null; }   // 另选的字体没有「选本机文件」这条退路：选它就是要它
  if (pickedPdfFont) return pickedPdfFont;
  if (!(await openConfirmSheet(t("pdf.fontTitle"), t("pdf.fontMsg"), { okLabel: t("pdf.fontPick") }))) return null;
  const file = await pickOneFile(pdfFontInput); if (!file) return null;
  try { pickedPdfFont = { font: parseTtf(new Uint8Array(await file.arrayBuffer())), label: file.name.replace(/\.[A-Za-z0-9]+$/, "") }; return pickedPdfFont; }
  catch (e) { if (!(e instanceof NotTrueTypeError)) reportError(e, "log"); setStatus(t("pdf.fontBad"), { error: true }); return null; }
}
async function pdfImage(bytes: Uint8Array): Promise<PdfImage> {
  const info = jpegInfo(bytes); if (info) return { jpeg: bytes, ...info };
  const img = await decodeToRgba(new Blob([bytes as unknown as BlobPart])); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]! / 255; if (a < 1) { d[i] = d[i]! * a + 255 * (1 - a); d[i + 1] = d[i + 1]! * a + 255 * (1 - a); d[i + 2] = d[i + 2]! * a + 255 * (1 - a); d[i + 3] = 255; } }   // 拍平白底（JPEG 没有透明）
  return { jpeg: await encodeJpeg(d, img.w, img.h, 88), w: img.w, h: img.h, components: 3 };
}
/** 无交互路（探针 / 脚本）：opts.font = 字体字节（不给就走 loadPdfFont）。 */
async function renderPdfFile(scope: LongImageScope, opts: { font?: Uint8Array } = {}): Promise<{ file: File; pages: number; cjk: number; en: number; missing: string[]; fontLabel: string; shapeSkipped: boolean; /** 页内链接条数（子节目录） */ links: number } | null> {
  const src = collectExport(scope); if (!src) return null;
  const f = opts.font ? { font: parseTtf(opts.font), label: "(probe)" } : await loadPdfFont(); if (!f) return null;
  const sections: PdfSection[] = [];
  for (const it of src.items) sections.push(it.kind === "text" ? it : { kind: "image", heading: null, image: await pdfImage(it.bytes) });
  const lk = editorLook();
  const plan = planPdfBook({ title: src.title, date: src.date, cover: src.cover ? await pdfImage(src.cover) : null, front: src.front, ...(src.coverTitle ? { coverTitle: src.coverTitle } : {}), stamp: exportStamp(), coverLook: coverLook(src.kind), coverKind: src.kind, titleSoft: src.soft, sections, look: { paper: lk.paper, ink: lk.ink, inkSoft: lk.inkSoft, muted: lk.muted, marks: lk.marks, ...(lk.link ? { link: lk.link } : {}) }, typeset: currentTypeset(), font: f.font });
  plan.doc.producer = `WebXiaoHeiWu ${APP_VERSION}`; plan.doc.created = new Date();
  const stats: PdfStats = { glyphs: 0, missing: [], fontBytes: 0 };
  const bytes = writePdf(plan.doc, f.font, { stats });
  const name = (src.title || "export").replace(/[\\/:*?"<>|]/g, "-") + ".pdf";
  return { file: new File([bytes as unknown as BlobPart], name, { type: "application/pdf" }), pages: plan.pageCount, cjk: plan.cjk, en: plan.en, missing: stats.missing, fontLabel: f.label, shapeSkipped: f.font.shapeSkipped.length > 0, links: plan.doc.pages.reduce((a, p) => a + (p.links?.length ?? 0), 0) };
}
async function exportPdfFlow(scope: LongImageScope): Promise<void> {
  if (!collectExport(scope)) { setStatus(t("export.empty")); return; }
  if (!(await ensureExportFont()) || !(await loadPdfFont())) return;   // 选字体的 sheet / 文件框不能盖在 busy 层底下：先把字体拿到手
  let r: Awaited<ReturnType<typeof renderPdfFile>>;
  try { r = await withBusy(t("pdf.making"), () => renderPdfFile(scope)); }
  catch (e) { reportError(e, "warning"); setStatus(t("pdf.failed", { e: errText(e) }), { error: true }); return; }
  if (!r) return;
  const miss = (r.missing.length ? "\n" + t("pdf.readyMissing", { n: r.missing.length, chars: r.missing.slice(0, 20).join("") }) : "") + (r.shapeSkipped ? "\n" + t("pdf.readyShapeSkipped") : "");
  await offerFiles([r.file], t("pdf.readyTitle", { pages: r.pages }), t("pdf.readyMsg", { cjk: r.cjk, en: r.en, size: humanSize(r.file.size), font: r.fontLabel }) + miss);
}
// ── 图片页（2.1，ADR-0012/0013）：单一漏斗 importImageFiles（文件选择 / 多选 / 拖放 / 粘贴 / 替换都走 slimImage）──
const imageFileInput = $<HTMLInputElement>("imageFileInput"), imageReplaceInput = $<HTMLInputElement>("imageReplaceInput");
let pendingHd = false;   // 「保留高清」勾（sheet 里选，跟着这一次选择）
let pendingAs: "sibling" | "child" | "text" = "child";   // 「从图片…」的落点（名字框里先选位置再选来源；user 2026-09-10「加图片没说清楚是兄弟还是孩子」）；拖放 / 粘贴没选位置 → 子节（散页上 mode 退成链出）
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const bytesEqual = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
/** 「从图片…」：一个 sheet（说明 + 保留高清勾）→ 系统文件选择器（多选）。 */
async function pickImagesFlow(replace = false, as: "sibling" | "child" = "child"): Promise<void> {
  if (!project.active()) { setStatus(t("img.dropTxtMode"), { error: true }); return; }
  if (!project.canEdit()) { setStatus(t("edge.lockedHint"), { error: true }); return; }
  const r = await openConfirmSheetEx(t(replace ? "img.replace" : "img.pickTitle"), t("img.pickHint"), { okLabel: t("img.pick"), checkbox: { label: t("img.hd"), checked: pendingHd } });
  if (!r.ok) return;
  pendingHd = r.checked; if (!replace) pendingAs = as;
  const input = replace ? imageReplaceInput : imageFileInput; input.value = ""; input.click();
}
imageFileInput.addEventListener("change", () => { const files = [...(imageFileInput.files ?? [])]; imageFileInput.value = ""; if (!files.length) return; if (pendingAs === "text") { pendingAs = "child"; if (project.active()) void figures.insert(files); else void liftForFigures(files); } else void importImageFiles(files, { hd: pendingHd }); });
imageReplaceInput.addEventListener("change", () => { const f = imageReplaceInput.files?.[0]; imageReplaceInput.value = ""; if (f) void replaceImageFlow(f, { hd: pendingHd }); });
/** 正文里的贴图（v4.0.25，figure-desk.ts）：Markdown 页上粘贴、拖进来、「正文里插图…」都走它。别的页照旧加成图片页。 */
const bodyField = (): Field | null => (adv?.active ? fieldAt(advInput) : mdPage?.formulaField() ? null : mdPage?.field() ?? fieldAt(editorEl));
const figures = createFigureDesk({ project, body: bodyField, focusBody: () => focusWriting(), setStatus, humanSize, added: () => edgeSidebar.render() });
/** 正文里的白板（v4.0.26，whiteboard/desk.ts）。单篇稿里没有放它的地方：先变成书。 */
boards = createBoardDesk({
  root: $("board"), project, figures, body: bodyField, focusBody: () => focusWriting(), setStatus, covered: keyboardHeight,
  redrawn: (path) => { if (project.coverPage() === path) void refreshCover(path).catch((e: unknown) => reportError(e, "warning")); },
});
async function insertBoard(): Promise<void> {
  closePipIfOpen();
  if (!project.active() && !(await liftForPictures(t("board.lift")))) return;
  await boards!.show(null);
}
/** 封面就是这一页、这一页的图换过了：封面照新的重做，腰封上的字留着。 */
async function refreshCover(path: string): Promise<void> {
  const bytes = project.session()?.bytesOf(path), thumb = project.thumbnail();
  if (!bytes || !thumb) return;
  const png = await makeCoverPng(bytes, readPngText(thumb)[PNG_BLURB_KEYWORD] ?? null);
  if (project.coverPage() === path && project.setThumbnail(png, path)) galleryHost.invalidateThumb(project.name() ?? "");
}
function pickFigures(): void { pendingAs = "text"; imageFileInput.value = ""; imageFileInput.click(); }
async function importImageFiles(files: File[], opts: { hd: boolean; unnamed?: boolean }): Promise<void> {   // unnamed：粘贴的位图浏览器一律叫 image.png，不算有名 → 日期码
  if (!project.active()) { setStatus(t("img.dropTxtMode"), { error: true }); return; }
  if (!project.canEdit()) { setStatus(t("edge.lockedHint"), { error: true }); return; }
  const as = pendingAs === "sibling" ? "sibling" : "child"; pendingAs = "child";   // 消费这一次的落点；拖放 / 粘贴走默认（子节；散页上 mode 退成链出）
  const date = formatDate(Date.now());
  const results: { name: string; r: SlimResult }[] = []; const bad: string[] = [];
  await withBusy(t("img.making"), async () => {
    for (const f of files) {
      try { const r = await slimImage(f, { hd: opts.hd }); results.push({ r, name: importPageName(opts.unnamed ? null : (f.name || null), r.ext, `${date}-${hex4()}`) }); }
      catch (e) { if (!(e instanceof NotAnImageError)) reportError(e, "warning"); bad.push(f.name || "?"); }
    }
  });
  const keep: typeof results = [];
  for (const it of results) {   // 胖动图二次确认（user「不设线只提示体重二次确认，2MB 就胖」）——sheet 必须在 busy 外
    if (it.r.fatGif && !(await openConfirmSheet(t("img.fatGifTitle"), t("img.fatGifMsg", { name: it.name, size: humanSize(it.r.bytes.length) }), { okLabel: t("img.fatGifOk") }))) continue;
    keep.push(it);
  }
  const anchor = project.current();
  if (keep.length && project.addImagePages(keep.map((k) => ({ name: k.name, bytes: k.r.bytes })), { as })) {
    const from = keep.reduce((a, k) => a + k.r.from, 0), to = keep.reduce((a, k) => a + k.r.to, 0);
    const placed = project.lastPlaced();
    const where = t(placed === "sibling" ? "img.addedSibling" : placed === "child" ? "img.addedChild" : "img.addedLinked", { n: keep.length, name: nodeDisplayName(anchor ?? "") });   // 状态行说进了哪（user「加图片没说清楚是兄弟还是孩子」）
    setStatus(where + (keep.some((k) => k.r.reencoded) ? t("img.compressedSuffix", { from: humanSize(from), to: humanSize(to) }) : ""));   // 只状态行不弹框（抄 WeebPaint 参考图）
    edgeSidebar.render();
  }
  if (bad.length) setStatus(t("img.notImage", { name: bad.join(", ") }), { error: true });
}
/** 设为封面：当前图片页 → Thumbnails/thumbnail.png（ADR-0012：封面就是这个 entry；腰封文本若已有则保留）+ graph.json `cover` 记下来源页（2026-09-30 修订，user「加 cover 字段」：导出长图 / PDF 要取高清图）。 */
async function setCoverFlow(): Promise<void> {
  const bytes = project.pageBytes(); if (!bytes || project.currentKind() !== "image") return;
  if (!project.canEdit()) { setStatus(t("edge.lockedHint"), { error: true }); return; }
  try {
    const old = project.thumbnail(); const blurb = old ? (readPngText(old)[PNG_BLURB_KEYWORD] ?? null) : null;
    const png = await withBusy(t("img.making"), () => makeCoverPng(bytes, blurb));
    if (project.setThumbnail(png, project.current())) { setStatus(t("img.coverSet")); galleryHost.invalidateThumb(project.name() ?? ""); renderCoverButton(); }
  } catch (e) { reportError(e, "warning"); setStatus(t("img.failed", { e: errText(e) }), { error: true }); }
}
/** 「设为封面」钮的状态：这一页已是封面来源（graph.json cover）→ 灰 + 「当前封面」。 */
function renderCoverButton(): void {
  if (!project.active() || project.currentKind() !== "image") return;
  const b = $<HTMLButtonElement>("pageImageCover"); const cur = project.current();
  const isCover = !!cur && project.coverPage() === cur;
  b.disabled = isCover; b.textContent = t(isCover ? "img.isCover" : "img.setCover");
  const isBackdrop = !!cur && advBackdropPage() === cur;
  const bytes = project.pageBytes(); $<HTMLButtonElement>("pageImageBoard").hidden = !bytes || !readBoard(bytes);
  $("pageImageAdvBackdrop").textContent = t(isBackdrop ? "img.unsetAdvBackdrop" : "img.setAdvBackdrop");
}
/** 替换图片：保名保边（字节类型变了扩展名跟着变）；它若正是封面（重算 thumb 比对字节，零字段）→ 封面跟着换。 */
async function replaceImageFlow(file: File, opts: { hd: boolean }): Promise<void> {
  if (project.currentKind() !== "image") return;
  if (!project.canEdit()) { setStatus(t("edge.lockedHint"), { error: true }); return; }
  try {
    const r = await withBusy(t("img.making"), () => slimImage(file, { hd: opts.hd }));
    if (r.fatGif && !(await openConfirmSheet(t("img.fatGifTitle"), t("img.fatGifMsg", { name: file.name, size: humanSize(r.bytes.length) }), { okLabel: t("img.fatGifOk") }))) return;
    const oldBytes = project.pageBytes(), thumb = project.thumbnail(), cur0 = project.current();
    const blurb: string | null = thumb ? (readPngText(thumb)[PNG_BLURB_KEYWORD] ?? null) : null;
    let wasCover = !!cur0 && project.coverPage() === cur0;   // graph.json cover（2026-09-30）
    if (!wasCover && !project.coverPage() && oldBytes && thumb) wasCover = bytesEqual(await makeCoverPng(oldBytes, null), withPngText(thumb, PNG_BLURB_KEYWORD, null));   // 老书没有 cover 字段：退回字节比对（ADR-0012 §5）
    if (!project.replaceImage(r.bytes, r.ext)) return;
    if (wasCover) { project.setThumbnail(await makeCoverPng(r.bytes, blurb), project.current()); galleryHost.invalidateThumb(project.name() ?? ""); renderCoverButton(); }
    setStatus(wasCover ? t("img.replacedCover") : t("img.replaced"));
  } catch (e) { if (e instanceof NotAnImageError) setStatus(t("img.notImage", { name: file.name }), { error: true }); else { reportError(e, "warning"); setStatus(t("img.failed", { e: errText(e) }), { error: true }); } }
}
$("pageImageCover").addEventListener("click", () => { void setCoverFlow(); });
$("pageImageBoard").addEventListener("click", () => { const cur = project.current(); if (cur) void boards!.show(cur); });
// 对话框模式的背景（v3.0.0，user 2026-10-25「背景可以配置一张图片页引用」「做成视图层全书配置，只是用来cue」「反正嫌麻烦可以不配置」）：
//   全书一张 = 这本书 editor-state `advBackdrop`（图片页名；改名跟着改、页没了跟着没，graph.ts）。在图片页下方设 / 取消；台上右上角收起 / 露出（本机记住，device-kv `advBackdropHidden`）。
//   不做每页一张、不做「读自己第一个孩子的插图」、不做每段带元数据（user 同日「应该用不着」「不太想滑坡成每段都有元数据的galge编辑器」）。
function advBackdropPage(): string | null { return project.active() ? project.session()?.project.editorState.advBackdrop ?? null : null; }
$("pageImageAdvBackdrop").addEventListener("click", () => {
  const cur = project.current();
  if (!cur || project.currentKind() !== "image") return;
  if (!project.canEdit()) { setStatus(t("edge.lockedHint"), { error: true }); return; }
  const off = advBackdropPage() === cur;
  project.setBookPrefs({ advBackdrop: off ? undefined : cur });   // 书的属性：标脏、走落盘节律
  renderCoverButton(); renderAdvStage();
  setStatus(t(off ? "img.advBackdropOff" : "img.advBackdropOn"));
});
let advStage: { bytes: Uint8Array; url: string } | null = null;   // 台上那张图的 blob URL（字节对象没换就不重做）
function renderAdvStage(): void {
  const img = $<HTMLImageElement>("advStageImg"), tog = $<HTMLButtonElement>("advBackdropToggle");
  const name = advBackdropPage(), bytes = name ? project.session()?.bytesOf(name) ?? null : null;
  tog.hidden = !bytes;
  if (!bytes) { if (advStage) { URL.revokeObjectURL(advStage.url); advStage = null; } img.removeAttribute("src"); img.hidden = true; return; }
  if (advStage?.bytes !== bytes) {
    if (advStage) URL.revokeObjectURL(advStage.url);
    advStage = { bytes, url: URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: IMAGE_MIME[nodeExt(name!)] ?? "application/octet-stream" })) };
    img.src = advStage.url;
  }
  const hidden = deviceKvGet("advBackdropHidden") === "1";
  img.hidden = hidden;
  tog.setAttribute("aria-pressed", hidden ? "true" : "false");
  useIcon(tog, hidden ? "visibility-show" : "visibility-hide");
  tog.title = t(hidden ? "adv.showBackdrop" : "adv.hideBackdrop"); tog.setAttribute("aria-label", tog.title);
}
$("advBackdropToggle").addEventListener("click", () => { deviceKvSet("advBackdropHidden", deviceKvGet("advBackdropHidden") === "1" ? null : "1"); renderAdvStage(); adv?.focus(); });
$("pageImageReplace").addEventListener("click", () => { void pickImagesFlow(true); });
/** 拖放 / 粘贴同一漏斗（user 2026-09-10 Q8 同意）：书模式 txt / md = 新页、图 = 图片页；单篇稿模式 txt / md = 同一种的新稿、图 = 提示先变成书；粘贴位图无名 → 日期码。 */
/** 粘贴 / 拖放的图片要加成新页 → 先问一句（user 2026-09-30「复制图片 as new page 需要弹框确认。不然的话不小心按一下太坑了」）；「从图片…」那条路自己有 sheet，不经这里。 */
async function confirmAddImagePages(files: File[]): Promise<boolean> {
  if (!project.active() || !project.canEdit()) return true;   // 不在书里 / 锁着：让 importImageFiles 自己报那句
  return openConfirmSheet(t("img.pasteAddTitle", { n: files.length }), t("img.pasteAddMsg"), { okLabel: t("img.pasteAddOk") });
}
async function importDroppedFiles(all: File[]): Promise<void> {
  const files: File[] = [];
  for (const f of all) { if (await appEncryption.looksEncryptedContainer(f)) await importSealedFile(f, f.name); else files.push(f); }
  if (!files.length) return;
  const isTxt = (f: File) => /\.(txt|md)$/i.test(f.name) || f.type === "text/plain";
  const txts = files.filter(isTxt), imgs = files.filter((f) => !isTxt(f));
  if (project.active()) {
    for (const f of txts) {
      const text = decodeTextBytes(new Uint8Array(await f.arrayBuffer())).text;
      const name = normalizeNodeName(f.name) ?? `${formatDate(Date.now())}-${hex4()}.${/\.md$/i.test(f.name) ? "md" : "txt"}`;   // 自己的扩展名留着：.txt = 纯文本页，.md = Markdown 页
      if (project.newNode(name, text)) setStatus(t("img.txtAdded", { name: nodeDisplayName(name) }));
    }
    if (imgs.length && figures.takes()) await figures.insert(imgs);   // Markdown 页：放进正文，不用先问（一下撤销就退掉）
    else if (imgs.length && await confirmAddImagePages(imgs)) await importImageFiles(imgs, { hd: false });
    return;
  }
  if (imgs.length) { if (!txts.length && await liftForFigures(imgs)) return; setStatus(t("img.dropTxtMode"), { error: true }); }
  const f = txts[0]; if (!f) return;
  const text = decodeTextBytes(new Uint8Array(await f.arrayBuffer())).text;
  const { title: stem, kind } = splitTypedKind(f.name);
  if (!(await openNewDraft({ kind: kind ?? "txt" }))) return;   // 没换成新稿（v3.0.18 起可能：被另一次换稿接管 / 旧稿没存上也没能另存）：别把文件内容写进原来那一篇
  editor.state.pendingTitle = stem || null;
  editorEl.value = text; editorEl.dispatchEvent(new Event("input", { bubbles: true }));
  setStatus(t("img.dropDraft", { name: stem || f.name }));
}
{
  const paperEl = document.querySelector<HTMLElement>(".page")!;
  paperEl.addEventListener("dragover", (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  paperEl.addEventListener("drop", (e) => { const files = [...(e.dataTransfer?.files ?? [])]; if (!files.length) return; e.preventDefault(); if (figures.takes() && files.some((f) => f.type.startsWith("image/"))) mdPage?.selectAt(e.clientX, e.clientY); void importDroppedFiles(files); });   // 图落在松手的地方
  for (const el of [editorEl, advInput, $("markdownPage")]) {   // 对话框里贴图同正文；抢在编辑面自己的粘贴前面
    const inBody = (): boolean => el !== $("markdownPage") || !!mdPage?.editing();
    el.addEventListener("keydown", (ev) => { const e = ev as KeyboardEvent; if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.code === "KeyV") askSizeAt = performance.now(); }, { capture: true });
    for (const type of ["copy", "cut"] as const) el.addEventListener(type, () => { if (inBody()) noteCopied(); }, { capture: true });
    el.addEventListener("paste", (e) => { if (inBody() && pasteIntoBody(e as ClipboardEvent)) { e.preventDefault(); e.stopPropagation(); } }, { capture: true });
  }
}
let askSizeAt = -Infinity;   // 刚按了 Ctrl+Shift+V：这一次贴图不管多大都问放多大
let copied: { text: string; book: string | null; page: string } | null = null;   // 从书里哪一页的正文拷的
function noteCopied(): void {
  const f = bodyField(), page = project.active() ? project.current() : null, text = f ? f.slice(...f.range()) : "";
  copied = page && text ? { text, book: project.name(), page } : null;
}
/** 正文里粘贴。true = 这里接了；false = 照浏览器、编辑面自己的来。 */
function pasteIntoBody(e: ClipboardEvent): boolean {
  const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/")), text = e.clipboardData?.getData("text/plain") ?? "";
  const ask = performance.now() - askSizeAt < 1000; askSizeAt = -Infinity;
  if (files.length) {
    if (figures.takes()) void figures.insert(files, { ask });
    else if (!project.active()) void liftForFigures(files, ask).then((ok) => { if (!ok) setStatus(t("img.dropTxtMode"), { error: true }); });
    else void confirmAddImagePages(files).then((ok) => { if (ok) return importImageFiles(files, { hd: false, unnamed: true }); });
    return true;
  }
  if (ask && !text && figures.takes()) { void clipboardPictures().then((got) => { if (got.length) void figures.insert(got, { ask }); }); return true; }   // 「只贴文字」的粘贴，浏览器不把图交给页面：自己去剪贴板拿
  const here = project.active() ? project.current() : null;
  if (!copied || !here || copied.page === here || copied.book !== project.name() || text.replace(/\r\n?/g, "\n") !== copied.text || nodeKind(here) !== "md" || !project.canEdit()) return false;
  const pages = project.nodeNames(), moved = readdress(copied.text, { was: copied.page, now: here, moved: new Map(), before: pages, after: pages });   // 从别的文件夹里的页拷来的：图和链接的地址改成从这一页看过去的
  const f = moved.count ? bodyField() : null;
  if (!f) return false;
  f.insert(moved.text); return true;
}
async function clipboardPictures(): Promise<Blob[]> {
  try {
    const out: Blob[] = [];
    for (const item of await navigator.clipboard.read()) { const type = item.types.find((x) => x.startsWith("image/")); if (type) out.push(await item.getType(type)); }
    return out;
  } catch (e) { setStatus(t("fig.clipboard", { e: errText(e) }), { error: true }); return []; }
}
/** 单篇的 Markdown 稿里贴图：稿子放不下图，先变成书，再放在光标那儿。 */
async function liftForFigures(files: Blob[], ask = false): Promise<boolean> {
  if (project.active() || !editor.canEdit() || editor.kind() !== "md") return false;
  if (await liftForPictures(t("fig.lift"))) await figures.insert(files, { ask });   // 不然 = 取消了，或者没建成（已经说过为什么）
  return true;
}
/** 单篇的 Markdown 稿变成书，光标留在原处。 */
async function liftForPictures(message: string): Promise<boolean> {
  const { selectionStart: a, selectionEnd: b } = editorEl;
  if (!(await liftDraftToBook({ message, blank: true }))) return false;
  editorEl.setSelectionRange(a, b);
  return true;
}
/** 把当前这篇单篇稿变成书（user 2026-09-10「加一个把 draft lift 成书的机制（保留 draft?）」）：正文 → 新书第一页（页名 = 稿名，Markdown 稿 = Markdown 页），书名默认 = 稿名；
 *  原稿**保留**（非破坏；不要了自己送回收站）；原稿是加密的 → 新书立即加密（明文只在本地 IDB 停留一步，同「新建即加密」）。 */
async function liftDraftToBook({ message = t("lift.hint"), blank = false } = {}): Promise<boolean> {   // blank = 空稿也行（贴图带过来的）
  if (project.active() || !editor.canEdit()) return false;
  await editor.flushLocal();
  const text = editorEl.value;
  if (!blank && !text.trim()) { setStatus(t("lift.needText")); return false; }
  const stem = editor.displayName() ?? t("project.defaultName");
  const pageName = normalizeNodeName(stem, editor.kind()) ?? `${t("project.defaultName")}.${editor.kind()}`;
  const raw = await openInputSheet(t("lift.title"), { message, defaultValue: stem, placeholder: t("project.defaultName"), okLabel: t("common.ok") });
  if (raw == null) return false;
  const wasEncrypted = editor.state.encrypted;
  if (wasEncrypted && !(await ensureUnlocked())) { setStatus(t("project.encryptSkipped"), { error: true }); return false; }   // 新书要封：口令拿不到就不建（先问）
  try {
    const p = emptyProject(); seedBook(p, pageName, text);   // 第一页入树（user 2026-09-10 真机「加兄弟怎么没了」：以前这里没 tree → 升上来的书第一页是散页）
    const name = await createProjectDoc(raw.trim() || stem, await packProject(p), formatDate(Date.now()), editor.currentDir(), { encrypted: wasEncrypted });   // 原稿加密 → 新书也封（先封再存；名字不动：2026-09-26 user「加密不改名同意」）
    const ok = await openAny(name);
    if (!ok) return false;
    edgeSidebar.render();
    setStatus(t(wasEncrypted ? "lift.doneEncrypted" : "lift.done", { name: project.displayName() ?? name }));
    return true;
  } catch (e) { reportError(e); setStatus(t("lift.failed", { e: e instanceof Error ? e.message : String(e) }), { error: true }); return false; }
}
const addPageButton = $<HTMLButtonElement>("addPageButton");
/** 顶栏「+」（书模式，☰ 左边）：菜单 = 加兄弟页（树里才有）/ 加子节（ADR-0014 把「+」拆成兄弟 / 子节）；「从图片…」住名字框里（先选位置再选来源）。 */
addPageButton.addEventListener("click", (e) => {
  e.stopPropagation();
  const cur = project.current(); const inTree = !!cur && project.isInTree(cur);
  if (!project.active()) {   // 单篇的 Markdown 稿：只有往正文里放的两样（v4.0.26）
    togglePopupMenu({ anchor: addPageButton, align: "right", items: () => [{ id: "figure", label: t("fig.insert"), icon: "image" }, { id: "board", label: t("board.insert"), icon: "pen" }], onPick: (id) => { if (id === "figure") pickFigures(); else void insertBoard(); } });
    return;
  }
  togglePopupMenu({ anchor: addPageButton, align: "right", items: () => [
    { id: "sibling", label: t("edge.addSibling"), icon: "new", hidden: !inTree },
    { id: "child", label: t("edge.addChild"), icon: "new" },
    { id: "figure", label: t("fig.insert"), icon: "image", hidden: !cur || nodeKind(cur) !== "md", disabled: !project.canEdit(), separatorBefore: true },   // 正文里插图（v4.0.25）：没有键盘的设备靠它
    { id: "board", label: t("board.insert"), icon: "pen", hidden: !cur || nodeKind(cur) !== "md", disabled: !project.canEdit() },
    { id: "move", label: t("edge.moveTo"), icon: "move-to-file", separatorBefore: true },   // 挪到…（pick sheet；书的末尾 = 空树唯一入口，v2.1.6 归入主干并入）
    { id: "toRef", label: t("ref.sendToRef"), icon: "picture-in-picture", separatorBefore: true, disabled: !project.canEdit() },   // 这一页 → 参考窗（链接卡；ADR-0016）
    { id: "hide", separatorBefore: true, label: t(cur && project.isHidden(cur) ? "edge.unhide" : "edge.hide"), icon: cur && project.isHidden(cur) ? "visibility-show" : "visibility-hide", disabled: !project.canEdit() },   // 隐藏 = 不出门（导出 / 长图 / 字数），连同子节（Unity 语义；user 2026-09-30）
    { id: "convert", label: t(cur && nodeKind(cur) === "md" ? "edge.toPlain" : "edge.toMarkdown"), hidden: !cur || !isTextPage(cur), disabled: !project.canEdit() },   // 换成另一种正文页（v4.0.1）：只换扩展名，字不动
  ], onPick: (id) => { if (id === "move") { if (cur) void movePageFlow(cur); } else if (id === "toRef") { if (cur) refHost.sendPage(cur); } else if (id === "hide") { if (cur) toggleHiddenFlow(cur); } else if (id === "convert") { if (cur) convertPageFlow(cur); } else if (id === "figure") pickFigures(); else if (id === "board") void insertBoard(); else void addPageFlow(id === "sibling" ? "sibling" : "child"); } });
});
/** 纯文本页 ↔ Markdown 页（v4.0.1）。 */
function convertPageFlow(name: string): void {
  const toMd = nodeKind(name) !== "md";
  if (project.convertTextPage(name, toMd ? "md" : "txt")) { edgeSidebar.render(); setStatus(t(toMd ? "edge.toMarkdownDone" : "edge.toPlainDone", { name: nodeDisplayName(name) })); }
}
/** 隐藏 / 取消隐藏这一页（自己的旗子）；侧栏与纸上的眼睛跟着重画。 */
function toggleHiddenFlow(name: string): void {
  const v = !project.isHidden(name);
  if (project.setHidden(name, v)) { edgeSidebar.render(); renderHiddenBadge(); setStatus(t(v ? "edge.hiddenDone" : "edge.unhiddenDone", { name: nodeDisplayName(name) })); }
}
/** 纸上章节名旁的眼睛（2026-09-30）：这一页在树上「不出门」才露；自己藏的 → 点了取消；被祖先藏的 → 点了说是谁藏的（去那一页取消）。 */
function renderHiddenBadge(): void {
  const b = $<HTMLButtonElement>("pageHiddenBadge"); const cur = project.active() ? project.current() : null;
  const on = !!cur && project.isHiddenInTree(cur);
  b.hidden = !on; if (!on) return;
  const self = project.isHidden(cur!); const by = self ? null : project.hiddenAncestor(cur!);
  b.title = self ? t("edge.hiddenTip") : t("edge.hiddenBy", { name: nodeDisplayName(by ?? "") }); b.setAttribute("aria-label", b.title);
}
$("pageHiddenBadge").addEventListener("click", () => {
  const cur = project.current(); if (!cur) return;
  if (project.isHidden(cur)) toggleHiddenFlow(cur);
  else setStatus(t("edge.hiddenBy", { name: nodeDisplayName(project.hiddenAncestor(cur) ?? "") }));
});
const activeName = (): string | null => (project.active() ? project.name() : editor.state.name);
const syncKindAny = () => (project.active() ? project.syncKind() : editor.syncKind());
const canEditNow = () => (project.active() ? project.canEdit() : editor.canEdit());
const noteExternalEditAny = () => (project.active() ? project.noteExternalEdit() : editor.noteExternalEdit());
const flushLocalAny = () => { input.flushText(); return project.active() ? project.flushLocal() : editor.flushLocal(); };   // 软键盘 app 道里排着的改字先落（v2.3.32 两条道）
const pushNowAny = () => (project.active() ? project.pushNow() : editor.pushNow());
let refreshShared: Promise<string | undefined> | null = null;   // 2026-11-03 闸门：同一时刻只问一次云端，后来的人拿同一个答案（编辑器自己的 refreshInFlight 对后来者回「没去问」，闸门会把它当放行）
const refreshIfCleanAny = (): Promise<string | undefined> => (refreshShared ??= (project.active() ? project.refreshIfClean() : editor.refreshIfClean()).finally(() => { refreshShared = null; }));   // 2026-09-26：书也快进（以前书这一面是空操作 → 别的设备改了书这台永远看不到）
const stateAny = () => (project.active() ? project.stateText() : editor.statusForDoc());   // 顶栏粘性稿态也是「谁活着问谁」（以前 boot 末尾拿 parked 的 txt 编辑器状态 → 工程一开就显「本地没有缓存」）
const isDirtyAny = () => (project.active() ? (project.session()?.dirty ?? false) : editor.isDirty());
async function leaveProject(): Promise<void> {
  if (!project.active()) { project.abandonOpen(); return; }   // 书还在读（还没开着）：那一次作废，读回来不接管编辑框（v3.0.19 丁）
  await project.close(); delete document.body.dataset.project; edgeSidebar.render(); editor.resume();
}
/** 书这一次真的开着的是不是它（v3.0.19 丁）：开书被放弃时 openStore 返回 true（「被更新的 open 抢先，不算失败」），不核这一句就会把界面切成书的样子。 */
const bookIsOpen = (name: string): boolean => project.active() && project.name() === name;
/** 打开任一身份：工程 → 工程模式（txt 编辑器 park）；txt → txt 编辑器（工程模式关）。 */
async function openAny(name: string, opts: { promptUnlock?: boolean } = {}): Promise<boolean> {
  input.flushText();   // 软键盘 app 道里排着的改字先落进**现在这一篇**（v3.0.18：换稿那一刻起编辑框冻结，排着的改字做的时候问 canEdit 会被丢掉）
  libraryReturn = "replaced";   // 换了文档：书库返回时不再重开旧的
  if (docKind(name) === "project") {
    const parkNow = !editor.isParked();
    if (parkNow && !(await editor.park())) return false;   // 没放下（存不上、另存不了，人选了留下）：人留在这一篇上
    const ok = await project.openStore(name, { promptUnlock: opts.promptUnlock });
    if (!bookIsOpen(name)) return false;                    // 这一次被放弃了（又换了别的）：界面不切成书，编辑框归后来那一次
    if (!ok) { await openNewDraft(); return false; }   // 打不开（本地无、坏、旧格式）→ 退出书模式、开一张新稿（park 过的 txt 编辑器没有身份，不能就那么留着）
    document.body.dataset.project = "1";
    const note = parkNow ? editor.takeLeaveNote() : null; if (note) setStatus(note);   // 离开前另存成功的提示：开书的「加载中…」盖掉了它
    return ok;
  }
  await leaveProject();
  if (editor.isParked()) editor.resume();   // 进书库时 park 过（见 releaseForLibrary）
  return editor.open(name, opts);
}
/** 换成一张空新稿——**任何入口都走这里**（书库 / 抽屉的「新建…」、锁卡、拖进 txt、打不开时退回、书库返回无处可回、开机）。
 *  v2.3.30 以前各处直接调 `editor.newDoc`（user 2026-10-04「新建稿为什么会跳到上一本书。出了故障」），三个洞：
 *    ① 新稿没打字前没有名字，书库返回（`returnFromLibrary`）拿「有没有名字」猜「书库里换没换文档」→ 猜成没换 → 重开上一本，之后打的字写进上一本；
 *    ② 书库里编辑器是 park 着的，`newDoc` 不解 park；③ 书开着时（锁卡「新建稿」）书不关。
 *  encrypted 要先有密码：取消 = 什么都不换、返回 false（调用方别关书库）。 */
async function openNewDraft(opts: { encrypted?: boolean; dir?: string; kind?: TextDocKind } = {}): Promise<boolean> {
  if (opts.encrypted && !(await ensureUnlocked())) return false;
  input.flushText();   // 同 openAny
  const dir = opts.dir ?? (project.active() ? parseDocName(project.name() ?? "").dir : editor.currentDir());
  libraryReturn = "replaced";
  await leaveProject();
  if (editor.isParked()) editor.resume();
  return editor.newDoc({ ...opts, dir });
}
// ── 进书库即关书（v2.1.34，user 2026-09-30「进书库关书同意」；起因「退出到图库之后还显示打开中」）：书库是文件管理器视角，进去就把手上的文档放下
//   （落盘 + 释放），卡片上不再有「打开中」、随便删 / 改名、`galx.openActive` 那条路不再触发；「返回编辑器」= 重开刚才那篇（本地 IDB，快）。
//   从书库里点开别的 / 新建 → 换文档的那条路（openAny / openNewDraft / newProjectFlow / openLocalHome）记一笔 "replaced"，返回时什么都不做。
//   v2.3.30：以前返回时拿「现在有没有打开的文档名」去猜换没换——新稿没打字前没有名字，猜错 → 重开上一本（user 2026-10-04「新建稿为什么会跳到上一本书」）。现在是显式的。
let libraryReturn: { reopen: string | null } | "replaced" = { reopen: null };
async function releaseForLibrary(): Promise<void> {
  input.flushText();
  libraryReturn = { reopen: activeName() };
  if (project.active()) { await project.close(); delete document.body.dataset.project; edgeSidebar.render(); }
  else project.abandonOpen();   // 书还在读：那一次作废（v3.0.19 丁）
  if (!editor.isParked() && !(await editor.park())) { libraryReturn = "replaced"; return; }   // park = 离开这一篇（保存全部做完）再静默、身份清空；没放下 = 稿留在书库底下原样，回来时什么都不换
  editor.takeLeaveNote();   // 书库里没有「加载中…」盖它：提示已经露过了
  editorEl.value = ""; textLoaded();   // 纸面别留上一篇的字（parked 期间 input 不算数）
  renderTopbar(); setState(stateAny());
  galleryHost.refresh();   // 「打开中」标签 / 可删性按「没有打开的」重算
}
async function returnFromLibrary(): Promise<void> {
  const r = libraryReturn; libraryReturn = { reopen: null };
  if (r === "replaced") { focusWriting(); return; }   // 书库里已经换了文档（点卡片 / 新建稿 / 新建书 / 本机的书）
  if (r.reopen && await openAny(r.reopen)) { focusWriting(); return; }
  await openNewDraft(); focusWriting();
}
async function newProjectFlow(): Promise<void> {
  // 默认名「作品」（user 2026-09-10「default 还是叫“作品”吧」；撞名由 createProjectDoc 加序号）；首节点「第一章」按语言生成
  const r = await openInputSheetEx(t("project.newTitle"), { message: t("project.newHint"), defaultValue: t("project.defaultName"), placeholder: t("project.defaultName"), okLabel: t("common.ok"), checkbox: { label: t("project.newEncrypt") } });   // 「加密」勾 = 建完即封（user 2026-09-26「加密勾勾同意」；明文只在本地 IDB 停留一步，同 txt 升书）
  if (r == null) return;
  const raw = r.value, wantEncrypt = r.checked;
  if (wantEncrypt && !(await ensureUnlocked())) { setStatus(t("project.encryptSkipped"), { error: true }); return; }   // 勾了加密：口令拿不到就不建（先问；2026-11-03 起不再先建一本明文的）
  const date = formatDate(Date.now());
  const firstNode = `${t("project.firstPage")}.txt`;   // 唯一的默认页名 =「目录」及各语言对应词（user 2026-09-30「书创建的第一页叫目录吧，不叫作品」；此前 2026-09-10 =「作品」）
  try {
    const empty = await packProject(emptyProject());
    const name = await createProjectDoc(raw.trim() || t("project.defaultName"), empty, date, galleryHost.isOpen() ? galleryHost.currentFolder() : drawer.currentFolder(), { encrypted: wantEncrypt });
    const parkNow = !editor.isParked();
    if (parkNow && !(await editor.park())) return;   // 没放下（存不上、另存不了，人选了留下）：书建好了留在书库里，人留在这一篇上
    await project.createInStore(name, firstNode, { encrypted: wantEncrypt });
    if (!bookIsOpen(name)) return;   // 建的那一下里又换了别的（v3.0.19 丁）：书在书库里，界面不切
    document.body.dataset.project = "1";
    libraryReturn = "replaced";
    if (galleryHost.isOpen()) galleryHost.close(); else drawer.close();
    setStatus((parkNow ? editor.takeLeaveNote() : null) ?? t("project.created", { name: parseDocName(name).stem }));
  } catch (e) { reportError(e); setStatus(t("project.createFailed", { e: e instanceof Error ? e.message : String(e) }), { error: true }); }
}
async function openLocalProjectFlow(): Promise<void> {
  const lh = await pickLocalProject();
  if (!lh) return;
  const blob = await lh.read();
  if (blob && (await appEncryption.looksEncryptedContainer(blob))) { await importSealedFile(blob, lh.fileName); return; }   // 加密副本：导回库里，不当本机的书开
  await openLocalHome(lh);
}
/** 开一个本机的书（LocalHome 已在手；也给 ui-audit 直接喂夹具用）。 */
async function openLocalHome(lh: LocalHome): Promise<void> {
  const parkNow = !editor.isParked();
  if (parkNow && !(await editor.park())) return;
  const ok = await project.openLocal(lh);
  const h = project.home();
  if (!(project.active() && h?.kind === "local" && h.home === lh)) return;   // 读的那一下里又换了别的（v3.0.19 丁）
  document.body.dataset.project = "1";
  libraryReturn = "replaced";
  if (galleryHost.isOpen()) galleryHost.close(); else drawer.close();
  const note = parkNow ? editor.takeLeaveNote() : null;
  if (note) setStatus(note); else if (ok) setStatus(lh.canWriteBack ? t("project.localWriteBack") : t("project.localDownloadOnly"));
}
// ── 2.0 图库屏（@internal/gallery）：☰ 打开独立一屏；抽屉只剩设置。──
const galleryHost = initGalleryHost({
  mountEl: $("galleryMount"), fullEl: $("galleryFull"),
  activeName: () => activeName(), isDirty: () => isDirtyAny(),
  openAny, renameActive: () => renameCurrentDoc(), pushNow: () => pushNowAny(), flushLocal: () => flushLocalAny(),
  ensureUnlocked, setStatus, currentDir: () => (project.active() ? parseDocName(project.name() ?? "").dir : editor.currentDir()),
  onOpened: () => { closePipIfOpen(); showLibraryView("files"); void releaseForLibrary(); },   // 进书库 = 放下手上的稿：纸先从小窗收回来
  onClosed: () => { void returnFromLibrary(); },
});
$("galleryBack").addEventListener("click", () => galleryHost.close());
$("gallerySettingsBtn").addEventListener("click", () => openDrawerSettings());
// 书库的回收站 / 备份箱：同一条栏上的两个页签（图库包里它们是同一种视图的两个 kind）。列表、恢复、彻底删、清空全是图库包的；
//   这里只有外壳：哪个页签亮着、清空钮上写什么。备份箱 = 同步冲突里被换下的那一版（store 留的底）。
function showLibraryView(v: GalleryView): void {
  const bar = $("galleryAsideBar");
  bar.classList.toggle("hidden", v === "files");
  for (const tab of bar.querySelectorAll<HTMLElement>(".gallery-aside-tab")) { const on = tab.dataset.aside === v; tab.classList.toggle("is-on", on); tab.setAttribute("aria-selected", on ? "true" : "false"); }
}
function openLibraryView(v: GalleryView): void { galleryHost.setView(v); showLibraryView(v); }
$("galleryTrashBtn").addEventListener("click", () => openLibraryView("trash"));
$("galleryTabTrash").addEventListener("click", () => openLibraryView("trash"));
$("galleryTabBackup").addEventListener("click", () => openLibraryView("backup"));
$("galleryAsideBack").addEventListener("click", () => openLibraryView("files"));
$("galleryAsideEmpty").addEventListener("click", () => {
  const v = galleryHost.getView();
  if (v === "files") return;
  void openChoiceSheet<"local" | "cloud" | "both">(t(v === "trash" ? "gal.emptyTrash" : "gal.emptyBackup"), t("gal.emptyWhich"), [
    { label: t("gal.emptyLocal"), value: "local" }, { label: t("gal.emptyCloud"), value: "cloud" }, { label: t("gal.emptyBoth"), value: "both" },
  ]).then((scope) => { if (scope) galleryHost.emptyAside(v, scope); });
});
const drawer = createDrawer({
  drawer: $("drawer"), backdrop: $("drawerBackdrop"), title: $("drawerTitle"), backButton: $("drawerBackButton"),
  docList: $("docList"), docListEmpty: $("docListEmpty"), docActions: $("drawerActions"), trashActions: $("trashActions"), settingsView: $("settingsView"),
  breadcrumb: $("docBreadcrumb"),
  activeName: () => activeName(),
  currentDir: () => editor.currentDir(),
  onMoveDoc: async (name, toDir) => {
    if (editor.state.name === name) { await editor.moveTo(toDir); return; }
    try {
      const r = await moveDoc(name, toDir);
      if (!r) { setStatus(t("st.moveFailed"), { error: true }); return; }
      if (r.cancelled) { setStatus(t("st.renameCancelled")); return; }
      setStatus(r.oldKeptByUser ? t("st.renameOldKeptByUser") : r.oldKept ? t("st.renameOldKept") : t("st.moved", { dir: toDir || t("list.root") }), { error: !!r.oldKept && !r.oldKeptByUser });
    } catch (e) { reportError(e); setStatus(t("st.moveFailed"), { error: true }); }
  },
  onOpenDoc: async (name) => { await openAny(name, { promptUnlock: true }); },
  onRenameDoc: async (name) => { if (name === editor.state.name) await renameCurrentDoc(); else await renameOtherDoc(name); },   // 2026-09-09 审计 #6
  onActiveTrashed: async () => {   // 抽屉先调它、再把这一篇挪进回收站；返回 false = 别扔
    if (project.active()) { await leaveProject(); editor.clear(); return true; }
    project.abandonOpen(); input.flushText();
    if (!(await editor.leave())) return false;   // leave 不只等在飞的那一轮：排着的、改名中的也等完，不会在挪进回收站之后把字写回旧名字（v3.0.18）；存不上、另存不了，人选了留着（v3.0.19）= 不扔
    editor.clear(); return true;
  },
  onSettingsShown: () => renderSettings(),
  focusEditor: () => focusWriting(),
  setStatus,
});

// ── 顶栏（文件名 / 加密钮 / 只读钮）──
const cryptoToggle = $<HTMLButtonElement>("cryptoToggle");
const lockToggle = $<HTMLButtonElement>("lockToggle");
const docNameButton = $<HTMLButtonElement>("docNameButton");   // 文件名 = 管理句柄不是标题（ADR-0007）：住顶栏，点了改名
const useIcon = (btn: HTMLElement, id: string) => { btn.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`; };
// ── 对话框模式（v3.0.0；取代 v2.3.59 打字机模式 / 只看几行；设计记录 ai-docs/20261026-adv-dialog-box.md）──
//   user 2026-10-25「aha就是galgame/adv」「对话框的话的单位不是行，而是段」「一次写一段。写多长就可以。回车就发」「adv的时候就三行，多了滚」；
//   「我不太喜欢突然调成nvl，这样反而是judge」→ 段写长了不自动切整页，切换只靠钮 / Alt+T / 台上右上角的「回到整页」。框的行为全在 src/adv/box.ts；这里只管开关、显隐、焦点。
//   钮只在能写字的页上露（锁着 / 图片页 / 没稿不露）；body.adv 跟着「开着 ∧ 这页能写」走。开 = 落在正文光标所在的那一段（user 2026-10-26「切换框的时候应该根据光标的位置，而不是跳到最后」；
//   v3.0.0–3.0.1 照打字机跳最后一段，撤）；关 = 回到整页、光标留在框里的那个位置（「还原之后光标不动」）；开着时换页 = 照旧落在开头（「打开落在开头」）。
const advPrev = $<HTMLButtonElement>("advPrev"), advNext = $<HTMLButtonElement>("advNext");
let pageWritable = false;   // 这页能不能写字：有稿、没锁、不是图片页（对话框钮 / 小窗共用；renderTopbar 写）
// 说话人识别 → 名字牌（v3.0.5，user 2026-10-26「帮我想一下要不要自动识别说话人然后弹到（你知道galgame里面人名放哪里），也是文字照样打」
//   「可展开的选项里面是可以勾选不同的说话人识别规则。然后还有一个整体的开关。默认关」）：跟人走——synced prefs `advSpeaker`（缺 = 关）、`advSpeakerRules`（勾上的规则；缺 = 全勾）。
//   名字牌贴在框左上角（galgame 名字栏的位置），只看光标那一行；正文一个字都不改。规则本身在 src/adv/speaker.ts。
const speakerOn = (): boolean => prefs.getItem<boolean>("advSpeaker") === true;
function speakerRules(): Set<SpeakerRule> {
  const v = prefs.getItem<string[]>("advSpeakerRules");
  return new Set(Array.isArray(v) ? SPEAKER_RULES.filter((r) => v.includes(r)) : SPEAKER_RULES);
}
/** 动作规则（v3.0.9，user「b，但不要动作标」「以及我一直以为大家用的是*号」）：和说话人规则同一张勾选清单（advSpeakerRules，id 不重；缺 = 全勾）。 */
function actionRules(): Set<ActionRule> {
  const v = prefs.getItem<string[]>("advSpeakerRules");
  return new Set(Array.isArray(v) ? ACTION_RULES.filter((r) => v.includes(r)) : ACTION_RULES);
}
let advLine = "";   // 光标那一行（框报来的）
// 启动时就记住引用：纸搬进 / 搬出小窗的那一瞬间它两边都不在，框这时失焦也会报一行，按 id 现查会扑空（无头假小窗抓到）
const advNameEl = $("advName"), advBoxEl = $("advBox"), advPrevEl = $("advPrevText");
// 框上方淡淡地显示前文（v3.0.8，user 2026-10-26「我在想是要不要上面的空的地方显示前文，就用那种淡的色？可以toggle，默认开」）：跟人走（synced prefs advContext，缺 = 开）
function hideDatePrefixOn(): boolean { return prefs.getItem<boolean>("hideDatePrefix") !== false; }
const advContextOn = (): boolean => prefs.getItem<boolean>("advContext") !== false;
function renderSpeaker(): void {
  const name = speakerOn() ? detectSpeaker(advLine, speakerRules()) : null;
  advNameEl.textContent = name ?? ""; advNameEl.hidden = !name;
  // 动作：框里这一段整段都是动作 → 字变灰，不写「动作」字样（框是一个文本框，没法只灰其中一行：单回车分段一段 = 一行，正好一句一判）
  const lines = advInput.value.split("\n").filter((l) => l.trim());
  const acts = speakerOn() ? actionRules() : null;
  advInput.classList.toggle("is-action", !!acts && lines.length > 0 && lines.every((l) => isActionLine(l, acts)));
}
adv = createAdvBox({
  editor: editorEl, input: advInput, canEdit: () => canEditNow(), split: advSplit, pageKey,
  onPosition: (i, n, beat) => { advPrev.disabled = i <= 0; advNext.disabled = i >= n - 1; advBoxEl.classList.toggle("beat-start", beat); },
  onLine: (line) => { advLine = line; renderSpeaker(); },
  onContext: (before) => { if (advPrevEl.textContent !== before) advPrevEl.textContent = before; },
  // 段首的说话人标记收进名字牌、不进框（v3.0.6，user「小月：  不进文本框啊」）；小窗里也一样（v3.0.8 起小窗顶上有一窄条放名字牌）
  tagLength: (line) => (speakerOn() ? speakerTag(line, speakerRules())?.length ?? 0 : 0),
});
/** 对话框开不开 = （主窗口开着 ∨ 小窗开着）∧ 这页能写。小窗就是对话框模式（user 2026-10-26「小窗不应该是adv模式吗」），收回小窗 = 回到主窗口自己的开关。
 *  开关住 ☰ 侧栏顶行（v3.0.2，user「adv模式我建议也收到汉堡里面」）：这页不能写 = 入口藏；开着 = 强调色。 */
function applyAdv(): void {
  const on = (advOn || !!pip?.active) && pageWritable;
  document.body.classList.toggle("adv", on);
  const entry = document.getElementById("edgeAdv");   // 侧栏建好之前 boot 早期也可能被调
  if (entry) { entry.hidden = !pageWritable; entry.setAttribute("aria-pressed", advOn ? "true" : "false"); }
  adv!.setActive(on);
  syncMarkdown();   // 逐段 / 小窗里照原文，出来再换回成品 / 所见即所得
}
/** 侧栏顶行的切换钮：Markdown 页才有，锁着也能按；按下 = 现在正用着。 */
function renderWysiwygEntry(): void {
  const entry = document.getElementById("edgeWysiwyg");   // 侧栏建好之前也可能被调
  if (entry) { entry.hidden = !markdownOpen(); entry.setAttribute("aria-pressed", mdEditOn && !wysiwygBlocked() ? "true" : "false"); }
}
/** Markdown 页：所见即所得 ⇄ 原文（v4.0.9）。字、光标、停在哪都不变，只换显示。 */
function setMdEdit(on: boolean): void {
  const open = markdownOpen();
  if (!open) return;
  const blocked = wysiwygBlocked();
  if (blocked) { setStatus(t(blocked === "pixel" ? "md.wysiwygNoPixel" : "md.wysiwygNoAdv"), { error: true }); return; }
  mdEditOn = on; deviceKvSet("mdEdit", on ? null : "source");
  if (open === "write") focusWriting({ preventScroll: true });   // 先在这一边拿到焦点，换过去的时候跟着走
  applyAdv();
}
function setAdv(on: boolean): void {
  if (on && !pageWritable) return;
  advOn = on; deviceKvSet("adv", on ? "1" : null);
  applyAdv();   // 落在正文光标所在的那一段
  focusWriting({ preventScroll: true });
  if (!on) followCaret();
}
// ‹ ›：按下不抢框的焦点（软键盘 / 光标留在框里）；点了换段
for (const [b, go] of [[advPrev, () => adv!.prev()], [advNext, () => adv!.next()]] as const) {
  b.addEventListener("pointerdown", (e) => e.preventDefault());
  b.addEventListener("click", () => { go(); adv!.focus(); });
}
// ── 小窗（老板键，v2.3.60；设计稿 ai-docs/20261024-mini-window-proposal.md）：Alt+P / 侧栏顶行「小窗」→ 纸搬进置顶、没地址栏的小窗，四行高（三行字 + 一行空的）。
//   user 2026-10-24「我要的老板键其实就是小窗口」「小窗就是非常borderless精简的」「一行空的，三行字，我看了之后调」「不放，都不放，盲人。说出去的话泼出去的水」。
//   只有能写字的页能开（同对话框钮的条件）；要弹面板（setBeforeModal）/ 闲置锁屏 / 进书库 / 变成锁着或图片页 → 先收回。翻页用已有的 Alt+↑ / Alt+↓（快捷键也挂在小窗上）。
const PIP_PAD_TOP = 8, PIP_PAD_BOTTOM = 8, PIP_PAD_LEFT = 14, PIP_PAD_RIGHT = 32, PIP_NAME_ROW = 16;   // PIP_NAME_ROW：说话人识别开着时框顶上多留的那一窄条（放名字牌，v3.0.8，user 选 A），和 styles.css 同值   // 和 styles.css「小窗」那节同值：上下 = 光标跟随的边距（scroll-padding），右边留给状态小图标
let pipCleanup: Array<() => void> = [];
// 小窗里是一个固定大小的框（v3.0.7，user「你里面可以放一个固定大小的box不就行了」「而不是依赖小窗的宽高来排版」「如果小窗太小的话ui和字体相应一起放缩」「小窗应该是弹出来之后就不要改宽高了」）：
//   宽 = 打开那一刻主窗口正文的宽（写在框自己身上：小窗的 body 的 style 会被 mirrorRoot 用主页面的抄掉）；小窗比框小 → 整体等比缩小，大了不放大
let pipTextW = 0;
function pipFit(win: Window): void {
  const w = advBoxEl.offsetWidth, h = advBoxEl.offsetHeight;   // 排版尺寸（transform 不影响）
  const s = w > 0 && h > 0 ? Math.min(1, win.innerWidth / w, win.innerHeight / h) : 1;
  advBoxEl.style.transform = s < 0.999 ? `scale(${s})` : "";
}
function pipEligible(): boolean { return pageWritable; }   // 和对话框钮同一个条件：有稿、没锁、不是图片页
function closePipIfOpen(): void { if (pip?.active) pip.close(); }
function listen(t: EventTarget, type: string, fn: EventListener, capture = false): () => void { t.addEventListener(type, fn, capture); return () => t.removeEventListener(type, fn, capture); }
/** 小窗开着时关 / 刷新主页面 = 小窗跟着没了：挂浏览器自带的离开确认（user 2026-10-24「开着小窗的时候弹挽留窗口不就得了？」；不是 app 弹框，KudsRocket 同款）。字照样已经落在本机。 */
function onPipBeforeUnload(e: BeforeUnloadEvent): void { e.preventDefault(); e.returnValue = ""; }
function enterPip(win: Window): void {
  const doc = win.document;
  // 两枚状态小图标：照抄顶栏加密钮 / 云钮里的图标（user 09-30「加密状态和云状态必须可见！」），开着时跟着变
  const status = doc.createElement("div"); status.className = "pip-status"; status.setAttribute("aria-hidden", "true");
  const lockIco = doc.createElement("span"), cloudIco = doc.createElement("span"), micIco = doc.createElement("span");
  micIco.className = "pip-mic";   // 按住说话正在听：话筒钮在小窗里藏着，麦克风开着必须看得见（v2.3.61）
  status.append(lockIco, cloudIco, micIco); doc.body.append(status);
  const syncStatus = (): void => {
    lockIco.innerHTML = cryptoToggle.hidden ? "" : cryptoToggle.innerHTML; cloudIco.innerHTML = saveButton.hidden ? "" : saveButton.innerHTML;
    const st = micButton.getAttribute("data-state");
    micIco.innerHTML = st === "listening" || st === "recording" || st === "transcribing" ? `<svg class="ico" aria-hidden="true"><use href="#microphone"/></svg>` : "";
    micIco.dataset.state = st ?? "";
  };
  syncStatus();
  const mo = new MutationObserver(syncStatus);
  for (const b of [cryptoToggle, saveButton, micButton]) mo.observe(b, { attributes: true, childList: true, subtree: true });
  const onResize = (): void => { paper.refresh(); syncBodyHeight(); followCaret(); pipFit(win); };
  advBoxEl.style.setProperty("--pip-text-w", `${pipTextW}px`);
  pipCleanup = [
    input.attachWindow(win), imeDock.attachDocument(doc),
    listen(doc, "keydown", onAppKeydown as EventListener), listen(win, "resize", onResize),
    listen(doc, "keydown", onPttKeydown as EventListener, true), listen(doc, "keyup", onPttKeyup as EventListener),   // 按住说话（Left Ctrl / CapsLock）
    listen(window, "beforeunload", onPipBeforeUnload as EventListener),
    () => mo.disconnect(),
  ];
  paper.refresh(); syncBodyHeight();
  applyAdv();   // 小窗 = 对话框模式（v3.0.2）：框落在正文光标那一段
  doc.body.classList.toggle("adv", document.body.classList.contains("adv"));   // 别等 mirrorRoot 的下一拍：class 没到之前框在小窗里是 display:none，焦点给不进去
  focusWriting({ preventScroll: true });
  followCaret(true);
  win.requestAnimationFrame(() => { if (pip?.active) { paper.refresh(); syncBodyHeight(); followCaret(true); pipFit(win); } });   // 小窗第一帧排好版再钉一次：刚开窗时窗口尺寸 / 样式还没落定，上面那次量不准
  imeDock.render();
  void installFontsInto(doc).then(() => { if (pip?.active) onResize(); });   // 内置字体到了再量一遍（没到之前落系统字体，行高差一点）
}
function leavePip(): void {
  for (const f of pipCleanup.splice(0)) f();
  advBoxEl.style.removeProperty("--pip-text-w"); advBoxEl.style.transform = "";
  applyAdv();   // 回到主窗口自己的开关（关着 = 回整页，光标留在框里那个位置）
  paper.refresh(); syncBodyHeight();
  if (!idle.isShown()) { focusWriting({ preventScroll: true }); followCaret(); }   // 闲置锁屏收回的：锁屏刚拿走焦点，别还回去（不然隔着遮罩还能打字）
  imeDock.render();
}
/** Alt+P / 侧栏「小窗」：开着就收回；没开就开（要在用户手势里：pip.open() 在第一个 await 之前就调 requestWindow）。 */
async function togglePip(): Promise<void> {
  if (!pip) return;
  if (pip.active) { pip.close(); return; }
  if (!pip.supported) { setStatus(t("pip.unsupported")); return; }
  if (!pipEligible()) return;
  try { await pip.open(); } catch (e) { console.warn("[pip] open failed", e); setStatus(t("pip.failed")); }
}
pip = createPip(pageEl, [$("candidateBar")], {
  placeholder: () => {
    const el = document.createElement("div"); el.className = "pip-placeholder";
    const p = document.createElement("p"); p.textContent = t("pip.placeholder");
    const b = document.createElement("button"); b.type = "button"; b.className = "auth-action"; b.textContent = t("pip.restore");
    b.addEventListener("click", () => closePipIfOpen());
    el.append(p, b);
    return el;
  },
  // 小窗就是逐段（v3.0.2）：几行 = 设置的行数；宽 = 这一刻主窗口正文的宽，记下来给小窗里那个固定大小的框（v3.0.7）
  size: () => { pipTextW = Math.ceil(editorEl.getBoundingClientRect().width); return { width: pipTextW + PIP_PAD_LEFT + PIP_PAD_RIGHT, height: advLines() * paper.lineHeight() + PIP_PAD_TOP + PIP_PAD_BOTTOM + (speakerOn() ? PIP_NAME_ROW : 0) }; },
  // 不收整行（v3.0.7，user 2026-10-26「小窗的时候我在最后一格动左右键窗口长度会变长，好奇怪」）：小窗永远是逐段、框自己会滚，用不着；
  //   v2.3.60 起每次按键松开 / 点一下就 resizeBy 收成整行，窗口单位对不上时（缩放 / 浏览器的最小尺寸）会一按一变。fitToRows 留在 pip.ts（单测钉着）
  onEnter: enterPip,
  onLeave: leavePip,
});
setBeforeModal(closePipIfOpen);
function renderTopbar(): void {
  syncImeMemoryOnly();
  if (project.active()) {   // 工程模式：顶栏 = 工程名（节点名住纸面顶部的章节名框）；加密/只读钮属于 txt 稿
    docNameButton.hidden = false; docNameButton.textContent = project.displayName() ?? ""; docNameButton.classList.remove("pending");
    docNameButton.title = t("top.docName"); docNameButton.setAttribute("aria-label", t("top.docName"));
    cryptoToggle.hidden = project.home()?.kind !== "store";   // 本机工程不走 store 加密
    useIcon(cryptoToggle, project.encrypted() ? "lock" : "unlock");
    cryptoToggle.setAttribute("data-encrypted", project.encrypted() ? "true" : "false");
    cryptoToggle.title = project.encrypted() ? (project.locked() ? t("top.unlockDoc") : t("top.decryptDoc")) : t("top.encryptDoc");
    cryptoToggle.setAttribute("aria-label", cryptoToggle.title);
    addPageButton.hidden = !project.canEdit();   // 书模式 ☰ 左边的「+」= 加页（user 2026-09-10）
    lockToggle.hidden = project.locked() || project.home()?.kind !== "store";   // 0.x 的只读保护（per-device）工程也有
    useIcon(lockToggle, project.readOnly() ? "edit-disabled" : "edit-enabled");
    lockToggle.title = project.readOnly() ? t("top.readOnlyOff") : t("top.readOnlyOn"); lockToggle.setAttribute("aria-label", lockToggle.title);
    keyBanner.hidden = true;
    pageWritable = !project.locked() && project.currentKind() !== "image";
    applyAdv();
    if (!pipEligible()) closePipIfOpen();
    renderMicVisibility();
    return;
  }
  addPageButton.hidden = editor.kind() !== "md" || !editor.canEdit();
  const st = editor.state;
  const hasDoc = !!st.name || !!st.pendingDate;
  const dn = editor.displayName();
  docNameButton.hidden = !hasDoc;
  docNameButton.textContent = dn ?? t("top.newDocName");
  if (hasDoc && editor.kind() === "md") { const x = document.createElement("small"); x.className = "doc-ext"; x.textContent = ".md"; docNameButton.append(x); }   // Markdown 稿：名字后面淡淡一个 .md（v4.0.3，同侧栏里的页）
  docNameButton.classList.toggle("pending", !dn);
  docNameButton.title = t("top.docName"); docNameButton.setAttribute("aria-label", t("top.docName"));
  cryptoToggle.hidden = !hasDoc;
  useIcon(cryptoToggle, st.encrypted ? "lock" : "unlock");
  cryptoToggle.setAttribute("data-encrypted", st.encrypted ? "true" : "false");
  cryptoToggle.title = st.encrypted ? (st.locked ? t("top.unlockDoc") : t("top.decryptDoc")) : t("top.encryptDoc");
  cryptoToggle.setAttribute("aria-label", cryptoToggle.title);
  lockToggle.hidden = true;   // txt 没有修改锁（2026-09-10 user：锁跟着作品进 zip，txt 不支持）
  keyBanner.hidden = !(st.name && st.encrypted && !st.locked && fileUsesOtherPassword(st.name));
  pageWritable = hasDoc && !st.locked && !st.unavailable;
  applyAdv();
  if (!pipEligible()) closePipIfOpen();
  renderMicVisibility();
}
const keyBanner = $("keyBanner");
// ── 侧栏开关（☰ 唯一入口；user 2026-09-10「侧栏不应默认开」）：body[data-edges]，默认关；宽屏停靠、窄屏浮层（CSS 分派）──
const NARROW_MQ = matchMedia("(max-width: 900px)");
const menuButton = $<HTMLButtonElement>("menuButton");
const sidebarOpen = () => document.body.dataset.edges === "1";
// 设置住在侧栏里（v2.1.18，user 2026-09-29「进设置的时候，关闭设置，还要关一次侧条，麻烦。不如设置和侧条都是同一个侧条里面？」）：
//   侧栏里点「设置」= 侧栏这块面板自己换成设置（#settingsView 整个挪进来，面板加宽）；☰ / 遮罩 / Esc 关一次就全关了；面板头的返回 = 回到导航。
//   书库那一屏的扳手仍然开抽屉（书库盖在侧栏上面，侧栏够不着）；#settingsView 只有一份，谁要用挪到谁那里。
const settingsView = $("settingsView"), drawerEl = $("drawer"), edgeSidebarEl = $("edgeSidebar");
const sidebarSettingsShown = (): boolean => edgeSidebarEl.dataset.view === "settings";
const settingsShown = (): boolean => sidebarSettingsShown() || drawer.currentView() === "settings";
function showSidebarSettings(): void {
  if (drawer.currentView() !== "closed") drawer.close();
  $("edgeSettingsMount").appendChild(settingsView);
  settingsView.hidden = false;
  edgeSidebarEl.dataset.view = "settings";
  renderSettings();
}
function hideSidebarSettings(): void {
  if (!sidebarSettingsShown()) return;
  delete edgeSidebarEl.dataset.view;
  settingsView.hidden = true;
  drawerEl.insertBefore(settingsView, $("drawerActions"));   // 放回抽屉里原来的位置（书库的扳手还要用）
}
function openDrawerSettings(): void { hideSidebarSettings(); drawer.open("settings"); }
function setSidebar(on: boolean): void {
  if (!on) hideSidebarSettings();
  document.body.dataset.edges = on ? "1" : "0";
  menuButton.setAttribute("aria-expanded", on ? "true" : "false");
  if (on) edgeSidebar.render();
}
setSidebar(false);
$("edgeBackdrop").addEventListener("click", () => setSidebar(false));
docNameButton.addEventListener("click", () => { void renameCurrentDoc(); });
$("libraryButton").addEventListener("click", () => { void galleryHost.open(); });   // 顶栏最左 = 回书库（user 2026-09-10「标题左边放书库图标。标题还是改名」）
/** 顶栏改名 sheet：文件名只是管理句柄，OneDrive 上可见（加密稿也一样）——文案里说清，别把标题写进来。空 = 不改。 */
async function renameCurrentDoc(): Promise<void> {
  if (project.active()) { await renameProjectFile(); return; }
  const st = editor.state;
  if (!st.name && !st.pendingDate) return;
  // 2026-09-09 审计 #6：失败不再一次性——保留输入再问（最多三轮），别让用户重打。
  let typed = editor.displayName() ?? "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const v = await openInputSheet(t("fn.title"), { message: attempt ? t("fn.retryHint") : t(st.encrypted ? "fn.hintEnc" : "fn.hint"), defaultValue: typed, placeholder: t("fn.ph"), okLabel: t("fn.ok") });
    if (v == null || !v.trim()) return;
    if (await editor.renameTo(v)) return;
    typed = v;
  }
}
/** 工程文件改名（文件名 = 管理句柄，ADR-0007；工程内节点改名在边栏）。本机工程不在这改（文件在磁盘上）。 */
async function renameProjectFile(): Promise<void> {
  const name = project.name();
  if (!name) { setStatus(t("project.localRenameHint")); return; }
  let typed = parseDocName(name).stem;
  for (let attempt = 0; attempt < 3; attempt++) {
    const v = await openInputSheet(t("fn.title"), { message: attempt ? t("fn.retryHint") : t("fn.hint"), defaultValue: typed, placeholder: t("fn.ph"), okLabel: t("fn.ok") });
    if (v == null || !v.trim()) return;
    typed = v;
    try {
      await project.flushLocal();
      const rr = await renameDoc(name, v);
      if (!rr) { setStatus(t("st.renameFailed"), { error: true }); continue; }
      if (rr.cancelled) { setStatus(t("st.renameCancelled")); return; }   // 「旧的怎么办」面里选了取消：这次没动，不算失败、不再追问
      if (rr.oldKeptByUser) setStatus(t("st.renameOldKeptByUser")); else if (rr.oldKept) setStatus(t("st.renameOldKept"), { error: true }); else if (rr.cloudDeferred) setStatus(t("st.renameCloudDeferred"), { unsynced: true }); else setStatus(t("st.renamed", { name: parseDocName(rr.name).stem }));
      project.adoptName(rr.name);   // 只换身份：不整包重开（重开走 store open()，慢或失败就等于「改名后得刷新」）
      rememberLastActive();
      return;
    } catch (e) { reportError(e); setStatus(t("st.renameFailed"), { error: true }); }
  }
}
/** 抽屉行改名（不是当前稿）：docs.renameDoc（tryMove；撞名加后缀）→ 状态行 + 列表重拉。文件名只是管理句柄（ADR-0007），文案同顶栏。 */
async function renameOtherDoc(name: string): Promise<void> {
  const enc = drawer.findByName(name)?.encrypted === true;
  let typed = parseDocName(name).stem;
  for (let attempt = 0; attempt < 3; attempt++) {
    const v = await openInputSheet(t("fn.title"), { message: attempt ? t("fn.retryHint") : t(enc ? "fn.hintEnc" : "fn.hint"), defaultValue: typed, placeholder: t("fn.ph"), okLabel: t("fn.ok") });
    if (v == null || !v.trim()) return;
    typed = v;
    try {
      const rr = await renameDoc(name, v);
      if (!rr) { setStatus(t("st.renameFailed"), { error: true }); continue; }
      if (rr.cancelled) { setStatus(t("st.renameCancelled")); return; }
      if (rr.oldKeptByUser) setStatus(t("st.renameOldKeptByUser"));
      else if (rr.oldKept) setStatus(t("st.renameOldKept"), { error: true });
      else if (rr.cloudDeferred) setStatus(t("st.renameCloudDeferred"), { unsynced: true });
      else setStatus(t("st.renamed", { name: parseDocName(rr.name).stem }));
      drawer.subscribe();
      return;
    } catch (e) { reportError(e); setStatus(t("st.renameFailed"), { error: true }); }
  }
}
$("rekeyButton").addEventListener("click", () => { void editor.rekeyToCurrent(withBusy); });
cryptoToggle.addEventListener("click", () => {
  if (project.active()) { void project.toggleEncryption(() => openConfirmSheet(t("enc.decryptTitle"), t("enc.decryptWarning"), { danger: true, okLabel: t("enc.decryptAction"), warning: true }), withBusy); return; }
  void editor.toggleEncryption(
    () => openConfirmSheet(t("enc.decryptTitle"), t("enc.decryptWarning"), { danger: true, okLabel: t("enc.decryptAction"), warning: true }),
    withBusy,
  );
});
lockToggle.addEventListener("click", () => { if (project.active()) void project.toggleReadOnly(); });

// ── 跨设备 lastActive 指针（Separated 模式：只在冷启动尊重远端，不在 session 中途切）──
let booted = false;
// ── 锁卡（0.2 护栏，user 2026-09-04「0.2 还是先做个护栏吧，不然坑人」）：锁着 / 不可用的稿不再假装是编辑器——纸面盖卡说明 + 三个出口；根治 = 0.3 懒空白稿 ──
const lockCard = $("lockCard"), lockCardText = $("lockCardText"), lockCardUnlock = $<HTMLButtonElement>("lockCardUnlock"), lockCardRetry = $<HTMLButtonElement>("lockCardRetry");
function renderLockCard(): void {
  if (project.active()) {   // 工程锁态：同一张锁卡，解锁 = 手势重开
    lockCard.hidden = !project.locked();
    if (project.locked()) { lockCardText.textContent = t("lock.locked", { name: project.displayName() ?? "" }) + unpushedHint(project.name()); lockCardUnlock.hidden = false; lockCardRetry.hidden = true; }
    return;
  }
  const st = editor.state;
  const kind = st.locked && st.name ? (fileUsesOtherPassword(st.name) ? "other" : "locked") : st.unavailable && booted && st.name ? "unavailable" : null;
  lockCard.hidden = !kind;
  if (!kind) return;
  lockCardText.textContent = t(kind === "other" ? "lock.otherPw" : kind === "locked" ? "lock.locked" : "lock.unavailable", { name: parseDocName(st.name!).title }) + (kind === "unavailable" ? "" : unpushedHint(st.name));
  lockCardUnlock.hidden = kind === "unavailable"; lockCardRetry.hidden = kind !== "unavailable";
}
/** 锁着的稿 / 书有没有未推字节（drawer 当前帧的 per-item dirty，best-effort：不在帧里 = 不说）→ 锁卡多一句「解锁后会自动上传」（2026-09-26：别让人对着「上传」角标干等）。 */
const unpushedHint = (name: string | null): string => (name && drawer.findByName(name)?.dirty ? " " + t("lock.unpushedHint") : "");
const reopenWithPrompt = () => { if (project.active()) { void project.unlock(); return; } const n = editor.state.name; if (n) void editor.open(n, { promptUnlock: true }); };
lockCardUnlock.addEventListener("click", reopenWithPrompt);
lockCardRetry.addEventListener("click", reopenWithPrompt);
$("lockCardNew").addEventListener("click", () => { void openNewDraft(); });   // 锁着的是书时书要先关（v2.3.30 以前书留着、只换了底下 park 着的编辑器）
function rememberLastActive(): void {
  if (!booted || !activeName() || !auth.isSignedIn() || !cloudOnline()) return;   // 冷启动 open(last) 不写云端指针——别盖掉别的设备最后写的那篇；选了离线也不写（库的 collection 不看 isOnline，写了就上网，2026-11-03）
  appState.setItem("lastActive", { name: activeName()!, savedAt: Date.now(), device: deviceLabel() });
}
function deviceLabel(): string {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("quest") || ua.includes("oculusbrowser")) return "Quest";
  if (ua.includes("ipad")) return "iPad"; if (ua.includes("iphone")) return "iPhone"; if (ua.includes("android")) return "Android";
  return "PC";
}

// ── 输入法接线（输入管线 / 软键盘 / 候选 = src/input/；这里只有 app 的策略）──
const kbToggle = $<HTMLButtonElement>("kbToggle");
// 方案跟人走（synced prefs：肌肉记忆换设备不该变）；逃生开关跟设备走（device-kv：取决于这台机器有没有实体键盘）。user 2026-09-03 问「持久化跟谁走」→ 此定。
const imeSchemaPref = (): ImeSchema => { const v = prefs.getItem<string>("imeSchema"); return isImeSchema(v) ? v : DEFAULT_SCHEMA; };
const SCHEMA_NAME_KEY = { luna_pinyin: "ime.schema.luna", luna_pinyin_fluency: "ime.schema.fluency", double_pinyin_mspy: "ime.schema.mspy", double_pinyin: "ime.schema.ziranma", double_pinyin_flypy: "ime.schema.flypy", double_pinyin_abc: "ime.schema.abc", double_pinyin_pyjj: "ime.schema.pyjj", wubi86: "ime.schema.wubi" } as const;
const schemaName = (s: ImeSchema) => t(SCHEMA_NAME_KEY[s]);
const imeSimplifiedPref = (): boolean => prefs.getItem<boolean>("imeSimplified") !== false;   // 简/繁跟人走（synced prefs）；缺省简体
const imeFuzzyPref = (): FuzzyPair[] => normalizeFuzzy(prefs.getItem<unknown>("imeFuzzy"));   // 模糊音跟人走（synced prefs，user 2026-10-19「用synced-user-preference」）；缺省全关
const reportFuzzyError = (): void => { if (ime.fuzzyError) setStatus(t("ime.fuzzyFailed", { e: ime.fuzzyError }), { error: true }); };
const quoteStylePref = (): "curly" | "corner" => (prefs.getItem<string>("quoteStyle") === "corner" ? "corner" : "curly");   // 引号样式跟人走
function applyQuoteStyle(v: "curly" | "corner"): void { ime.quoteStyle = v; setQuoteStyle(v); imeDock?.keyboard.refresh(); }   // 软键盘符号层的引号跟着换（v2.1.33）
/** 系统输入法下打字时自动规整（v2.3.58，user 2026-10-23「引号正则之类的有一个总体的开关，以后别的正则也一起控制。只有在用系统输入法的时候才有这个选项」）：跟人走（synced prefs），缺省开。 */
const autoTidyPref = (): boolean => prefs.getItem<boolean>("autoTidy") !== false;
let voiceMode = false;   // 语音模式 = 上一次输入来自语音、之后没敲过实体键——只有纯鼠标/手柄口述的人看得到退格钮（user 2026-09-04「纯鼠标语音模式可能需要一个退格键」）
/** 这个框就是正文：照原文写的那个，或者所见即所得（连同里面正在改的公式）。 */
const isBody = (f: Field | null): boolean => !!f && (f.el === editorEl || !!mdPage?.owns(f));
const input = createInputPipeline({
  ime,
  canEdit: (f) => (isBody(f) || f.el === advInput ? canEditNow() : true),   // 对话框写的就是正文：同一把锁
  onActivity: () => { lastTypingAt = Date.now(); idlePoke(); },
  onCommit: () => { scheduleUserDictPush(); },
  onChange: () => renderImeState(),
  onKeydown: (f, e) => {
    if (voiceMode && isBody(f) && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter")) { voiceMode = false; renderMicVisibility(); }   // 敲了实体键 = 不是纯口述
    formulaPanel.keydown(f, e);   // 公式键面先接（希腊字母、换字体只有它懂），再看软键盘要不要让位：让位会把还按着的键作废
    if (!e.isTrusted || softKeyboardPref() !== "auto") return;   // 只有真的实体键盘才让软键盘让位（探针 / 合成事件不算）
    if (!ime.enabled) return;   // 用系统输入法时，系统软键盘敲出来的键和实体键盘的分不开：不据此记「有实体键盘」（内置的开着，系统软键盘不会出来）
    if (TOUCH_PRIMARY) { if (kbHiddenBy !== "hardware") { kbHiddenBy = "hardware"; deviceKvSet("softKeyboardHidden", "hw"); renderImeState(); } }   // 实体键盘在：软键盘让位，候选回到 PC 式悬浮
    else if (kbSummoned) { kbSummoned = false; renderImeState(); }
  },
});
// ── 内置键盘：新键盘 / wxhw 原版（工单 keyboard 第 5、10 刀）──
//   新键盘：打中文和原版一样，多出来的跟着光标所在的地方走，不用人选模式。小说那种 .txt 页一个键都不多；Markdown 页候选条空着时摆出半角记号键和缩进、公式；
//   所见即所得里公式在排好的样子上改，改的时候屏幕底下换成公式键面。原版 = 以前那一套，到哪都一个键不多。改用系统输入法 = 内置键盘整套不用，公式也照旧露原文。
//   缺省新键盘（仓主 2026-12-25「默认我们都是支持 Markdown 键盘」）。device-kv `keyboardFace` = "builtin" 才是原版；`formulaKeys` = "open"：有实体键盘的时候人把键面留在展开，缺 = 收着。
const formulaKeyboardOn = (): boolean => deviceKvGet("keyboardFace") !== "builtin" && ime.enabled;
const formulaFieldNow = (): Field | null => { const f = mdPage?.formulaField() ?? null; return f && input.focused() === f ? f : null; };
const formulaPanel = createFormulaPanel({
  enabled: formulaKeyboardOn, desk: () => mdPage?.formula() ?? null, field: formulaFieldNow,
  softKeys: keyboardWanted, hidden: () => softKeyboardPref() === "off",
  kept: () => deviceKvGet("formulaKeys") === "open", keep: (open) => deviceKvSet("formulaKeys", open ? "open" : null),
  foldCaps: () => pttKeyPref() === "CapsLock",
  copyText: async (text) => { if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable"); await navigator.clipboard.writeText(text); },
  readText: async () => await navigator.clipboard?.readText?.() ?? "",
  tell: (what) => setStatus(t(({ none: "fk.pasteNone", unread: "fk.pasteUnread", copied: "fk.copied", failed: "fk.copyFailed", empty: "fk.sourceEmpty" } as const)[what]), { error: what === "unread" || what === "none" }),
});
window.addEventListener("keyup", (e) => formulaPanel.keyup(e), true);
let formulaApplied = false;
/** 设置改了、内置输入法开了关了：公式在哪改跟上。开着的那条公式当场收好，字和撤销都不动。 */
function applyFormulaKeyboard(): void {
  const on = formulaKeyboardOn();
  if (on !== formulaApplied) { formulaApplied = on; mdPage?.enableFormula(on); warmFormula(); }
}
let formulaWarm = false;
/** 公式引擎和键帽要的字体先取好：第一次点「公式」不用等，键帽也不会先落在系统字体上。 */
function warmFormula(): void {
  if (formulaWarm || !formulaApplied || !mdPage?.formula()) return;
  formulaWarm = true;
  const go = (): void => { void loadKatex().then(() => Promise.all(["KaTeX_Main", "bold KaTeX_Main", "italic KaTeX_Math", "KaTeX_AMS", "KaTeX_Caligraphic", "KaTeX_Fraktur"].map((face) => document.fonts.load(face.replace(/(KaTeX_\w+)$/, "20px $1"))))).catch((e: unknown) => { formulaWarm = false; reportError(e, "log"); }); };
  if (typeof requestIdleCallback === "function") requestIdleCallback(go); else setTimeout(go, 1);
}
/** 候选条上的记号键和正文工具：能写的 Markdown 页才有；照原文写的页没有公式那两个。 */
function dockTools(): readonly (Mark | DockTool)[] {
  if (!formulaKeyboardOn() || markdownOpen() !== "write") return [];
  const f = input.focused();
  if (!f || !isBody(f) || !canEditNow()) return [];
  return mdPage?.editing() ? [...MARKS, "indent", "outdent", "formula", "formulaBlock"] : [...MARKS, "indent", "outdent"];
}
const sameLanguage = (a: string, b: string): boolean => languageOf(a) === languageOf(b);
/** 光标在代码块里：换写代码的键面。所见即所得的 Markdown 页才有；照原文写的页还没接。 */
function codeNow(): { lang: Language; text: string; at: number } | null {
  const f = formulaKeyboardOn() && markdownOpen() === "write" && canEditNow() ? input.focused() : null;
  const code = f && f === mdPage?.field() ? mdPage.code(sameLanguage) : null;
  return code && { ...code, lang: languageOf(code.lang) };
}
/** 在光标处插一条公式，光标进去。手上还没处理完的键先做完；拼音没选完就不插，也不替人选。 */
async function insertFormula(display: boolean): Promise<void> {
  if (!formulaKeyboardOn() || !mdPage?.editing() || mdPage.formula()?.state()) return;
  await input.settled();
  if (ime.isComposing()) { setStatus(t("fk.composing")); return; }
  if (!mdPage.focused()) focusWriting();
  const desk = mdPage.formula();
  if (!desk || desk.state()) return;
  if (!(await desk.insert(display))) setStatus(t("fk.cantInsert"), { error: true });
}
const imeDock = createImeDock({
  ime, pipeline: input, dock: $("imeDock"), floating: $("candidateBar"),
  labels: { space: t("kb.space"), symbols: t("kb.symbols"), letters: t("kb.letters"), more: t("kb.more"), zh: t("ime.modeZh"), en: t("ime.modeEn"), enter: t("kb.enter"), backspace: t("ui.voiceBackspace"), shift: t("kb.shift"), hide: t("kb.hide"), tab: t("kb.tab"), tabBack: t("kb.tabBack"), mic: t("voice.mic"), confirm: t("kb.confirm"), prevPage: t("kb.prevPage"), nextPage: t("kb.nextPage"), toggleMode: t("ime.clickToToggle"),
    formula: t("fk.tool.formula"), formulaBlock: t("fk.tool.block"), outdent: t("fk.tool.outdent"), indent: t("fk.tool.indent"),
    marks: { "-": t("kb.mark.dash"), "*": t("kb.mark.star"), ">": t("kb.mark.quote"), "#": t("kb.mark.hash"), "`": t("kb.mark.tick") } },
  formulaKeys: () => formulaPanel.sync(), tools: dockTools, code: codeNow,
  onTool: (tool) => { if (tool === "indent" || tool === "outdent") void input.press(tool === "indent" ? "Tab" : "Shift+Tab"); else void insertFormula(tool === "formulaBlock"); },
  keyboardWanted,
  onHideRequest: () => { kbHiddenBy = "user"; kbSummoned = false; },
  onMic: () => toggleMic(),   // 手机键盘底排的话筒键（v2.3.31）= 纸面话筒钮同一个动作
  onLayout: () => {
    paper.refresh(); syncBodyHeight(); renderMicVisibility(); followCaret(); refHost.relayout(); boards?.relayout();   // renderMicVisibility 里含 renderKbToggle；键盘露 / 收 = 话筒在键盘里还是在纸上
    const f = input.focused()?.el; if (f?.closest(".crypto-modal")) f.scrollIntoView({ block: "nearest" });   // sheet 里的框：键盘露出来之后别被它挡住
  },
});
imeDockReady = true;
// 光标挪了（点别处、方向键、点了候选）：进没进代码块、正在打的词跟着变。一帧一次，只在所见即所得的页里
let caretLook = 0;
document.addEventListener("selectionchange", () => { if (!caretLook && imeDock.keyboardShown() && mdPage?.editing()) caretLook = requestAnimationFrame(() => { caretLook = 0; imeDock.render(); }); });
// 触屏点文本框：按「收起」收掉的键盘回来（实体键盘让位的不回来，见 kbHiddenBy）
onTap(document, (e) => e.pointerType !== "mouse" && kbHiddenBy === "user" && !!fieldAt(e.target), () => {   // 划动滚动不算「点」（v2.1.34）
  // 等这一下点完、光标落好了再露：键盘一露纸就滚去光标那一行，露早了这一点会落到别的行上（v4.0.11）。没有 click 来（长按、手势被系统拿走）就到点再露
  const show = (): void => { clearTimeout(late); document.removeEventListener("click", clicked, true); kbHiddenBy = null; renderImeState(); };
  const clicked = (): void => { clearTimeout(late); late = setTimeout(show, 30); };
  let late = setTimeout(show, 400);
  document.addEventListener("click", clicked, true);
}, { capture: true });
/** 纸面左下角的键盘钮：软键盘没露着、而这台设备可能用得上（触屏为主 / Quest）时才在。点 = 召出软键盘并把焦点放回文本框。 */
function renderKbToggle(): void {
  const usable = ime.enabled && softKeyboardPref() !== "off" && (TOUCH_PRIMARY || IS_QUEST_BROWSER) && !imeDock.keyboardShown();
  kbToggle.hidden = !usable || micButton.hidden;   // 纸面上没法打字的时候（锁着 / 图片页 / 没有稿）话筒不在，键盘钮也不在
}
kbToggle.addEventListener("mousedown", (e) => e.preventDefault());
kbToggle.addEventListener("click", () => {
  kbHiddenBy = null; kbSummoned = true; deviceKvSet("softKeyboardHidden", null);
  if (!input.target()) focusWriting();
  renderImeState();
});
let lastAsciiMode: boolean | null = null;
function renderImeState(): void {
  const s = ime.getState();
  // zen（v2.1.26，user 2026-09-30「输入法也许可以收到悬浮框里面」）：顶栏不再有「中 / 英」；它是悬浮候选条左端的芯片（dock.ts 画），切中 / 英时空着也闪一下让人看见。
  //   手机式软键盘露着时键盘自己的中 / 英键就是状态。方案名只在设置页；改用系统输入法只在设置页。
  if (lastAsciiMode != null && lastAsciiMode !== s.asciiMode && s.enabled) imeDock.flashMode();
  lastAsciiMode = s.enabled ? s.asciiMode : null;
  imeDock.keyboard.setExtraLetters(ime.schema === "double_pinyin_mspy" ? [";"] : []);   // 微软双拼把 ; 当韵母键
  applyFormulaKeyboard();
  imeDock.render();
  renderKbToggle();
}
async function setImeEnabled(on: boolean): Promise<void> {
  if (on) {
    if (!ime.initialized) {
      setStatus(t("ime.loading")); ime.simplified = imeSimplifiedPref(); ime.fuzzy = imeFuzzyPref(); await ime.initialize(imeSchemaPref()); if (ime.initializeError) setStatus(t("ime.fallback", { e: ime.initializeError }), { error: true }); else reportFuzzyError();
      // 跟上同步的词库（2026-11-04 D4 补，和开机那条路一样）：别的设备 / 这台在系统输入法时「清空用户词库」过 = 先清本机，不等第一次推词库才发现
      void pullUserDict().catch((e) => reportError(e, "log"));
    }
    ime.enabled = true;
  } else { ime.enabled = false; ime.resetComposition(); }
  deviceKvSet("imeEnabled", ime.enabled ? "1" : "0");   // 默认开：键缺省 = 开；"0" = 逃生开关「用系统输入法」
  applyInputModeAll();
  renderImeState();
}
async function toggleIme(): Promise<void> { await setImeEnabled(!ime.enabled); }

// RIME 用户词库 ↔ collection（事件驱动节流；idle/unload 无条件 flush）
let lastDictPushAt = 0, dictPushInFlight = false;
const KV_DICT_CLEARED = "rimeClearedAt";   // 这台设备跟上过的「清空用户词库」时刻
const dictClearedAt = (): number => Number(deviceKvGet(KV_DICT_CLEARED) ?? 0) || 0;
async function pushUserDict(): Promise<void> {
  if (dictPushInFlight || !ime.initialized || ime.memoryOnly) return;   // 开着加密稿：内存层里有不许出门的词（2026-11-03，家族规则书 §1 第 5 条）
  if ((rimeDict.getItem<UserDictDump>("dump")?.clearedAt ?? 0) > dictClearedAt()) { await pullUserDict(); return; }   // 别的设备清过、这台还没跟上：先跟上，别把旧词又传上去
  dictPushInFlight = true;
  try {
    const dump = await ime.dumpUserDir();
    if (ime.memoryOnly) return;   // 导的时候开了加密稿
    if (dump?.files?.length) { const savedAt = Date.now(); const clearedAt = dictClearedAt(); dictRestoredSavedAt = savedAt; rimeDict.setItem("dump", { ...dump, savedAt, device: deviceLabel(), ...(clearedAt ? { clearedAt } : {}) }); lastDictPushAt = savedAt; }   // 先记 savedAt：自己推的不当别人推的
  }
  finally { dictPushInFlight = false; }
}
function maybePushUserDict(): Promise<void> { return Date.now() - lastDictPushAt < USER_DICT_PUSH_INTERVAL_MS ? Promise.resolve() : pushUserDict(); }
/** 上屏后的词库导出等停手 3 s 再做（v2.3.31）：导出是一串 worker 文件读（实测一次 19 个往返），和按键共用一条串行通道——打字途中跑会插在下一个字母前面。 */
let dictPushTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleUserDictPush(): void {
  if (Date.now() - lastDictPushAt < USER_DICT_PUSH_INTERVAL_MS) return;
  if (dictPushTimer) clearTimeout(dictPushTimer);
  dictPushTimer = setTimeout(() => { dictPushTimer = null; void maybePushUserDict(); }, 3000);
}
let dictRestoredSavedAt = 0;
async function pullUserDict(): Promise<void> {
  const dump = rimeDict.getItem<UserDictDump>("dump");
  if (!dump || !ime.initialized || ime.memoryOnly) return;   // 开着加密稿不往内存层混（关稿时会一起丢）；关稿后 syncImeMemoryOnly 再拉一次
  if ((dump.clearedAt ?? 0) > dictClearedAt()) { await ime.clearUserDict(); deviceKvSet(KV_DICT_CLEARED, String(dump.clearedAt)); diagNote("ime", "user dict cleared (asked by another device)"); }
  if (!dump.files?.length) return;
  if ((dump.savedAt ?? 0) <= dictRestoredSavedAt) return;
  dictRestoredSavedAt = dump.savedAt ?? Date.now();
  await ime.restoreUserDir(dump);
}
// 加密稿里学到的词只进内存（家族规则书 §1 第 5 条：加密稿的一切副产品只存密文；Fable 11-03 裁定）：本次会话能联想，关稿即忘，不落 /rime、不进同步文件。明文稿照旧。
function syncImeMemoryOnly(): void {
  const on = project.active() ? project.encrypted() : (!editor.isParked() && editor.state.encrypted);
  if (on !== ime.memoryOnly) {
    diagNote("ime", `learned words: ${on ? "memory only (encrypted doc open)" : "saved again (encrypted doc closed)"}`);
    const done = ime.setMemoryOnly(on, !on && encDict.loaded());
    if (on) done.catch((e) => reportError(e));
    else void encDict.leave(done).then(() => pullUserDict()).catch((e) => reportError(e));
  }
  if (on && ime.initialized) encDict.ensureLoaded();
}
/** 设置 →「清空用户词库（明文）…」（2026-11-03；v3.0.16 两种输入法都露着，user 11-04「加」）：以前在加密稿里学到的词可能已经在词库里（从哪篇学的分不出来），给人一个清的入口；默认不自动清。
 *  别的设备看到 clearedAt 也会清。加密词库不动（它有自己的「清空加密词库…」）。
 *  内置输入法没加载（这台用系统输入法）：先清网盘那一份（写 clearedAt），这台的 rimeClearedAt 故意不动 → 下次内置输入法加载后 pullUserDict 看到更新的 clearedAt 先清本机；
 *  pushUserDict 也先跟上再推（不会把旧词传回去）。为了清一下就去载几 MB 的 RIME 不值得（家规「重资源等人有意图」：人的意图是清，不是用内置输入法）。 */
async function clearUserDictFlow(): Promise<void> {
  const loaded = ime.initialized;
  if (!loaded && ime.enabled) { setStatus(t("ime.clearDictNotReady")); return; }   // 内置输入法正在加载
  const msg = t("ime.clearDictMsg") + (loaded ? "" : "\n\n" + t("ime.clearDictDeferred"));
  if (!(await openConfirmSheet(t("ime.clearDictTitle"), msg, { okLabel: t("ime.clearDictOk"), cancelLabel: t("common.cancel") }))) return;
  if (!loaded) {
    const now = Date.now();
    rimeDict.setItem("dump", { files: [], savedAt: now, clearedAt: now, device: deviceLabel() });
    diagNote("ime", "user dict cleared (asked here; built-in IME not loaded → this device follows on next load)");
    setStatus(t("ime.clearDictDoneDeferred"));
    return;
  }
  try {
    const inLayer = encDict.loaded();
    if (inLayer) await encDict.sealNow(true);   // 明文词库清空会把内存层一起换掉：先封，清完再灌
    await ime.clearUserDict();
    if (inLayer) await encDict.reload();
    const now = Date.now();
    deviceKvSet(KV_DICT_CLEARED, String(now)); dictRestoredSavedAt = now; lastDictPushAt = now;
    rimeDict.setItem("dump", { files: [], savedAt: now, clearedAt: now, device: deviceLabel() });
    diagNote("ime", "user dict cleared (asked here)");
    setStatus(t("ime.clearDictDone"));
  } catch (e) { reportError(e); setStatus(t("ime.clearDictFailed", { e: e instanceof Error ? e.message : String(e) }), { error: true }); }
}
$("clearUserDictButton").addEventListener("click", () => { void clearUserDictFlow(); });
/** 设置 →「清空加密词库…」：要口令（值是封着的）。别的设备下次打开加密稿时跟着清（enc-dict.ts）。 */
async function clearEncDictFlow(): Promise<void> {
  if (encDict.isEmpty()) { setStatus(t("ime.clearEncDictEmpty")); return; }
  if (!(await ensureUnlocked())) return;
  if (!(await openConfirmSheet(t("ime.clearEncDictTitle"), t("ime.clearEncDictMsg"), { okLabel: t("ime.clearDictOk"), cancelLabel: t("common.cancel") }))) return;
  const ok = await encDict.clear();
  setStatus(ok ? t("ime.clearEncDictDone") : t("ime.clearDictFailed", { e: "locked" }), ok ? undefined : { error: true });
}
$("clearEncDictButton").addEventListener("click", () => { void clearEncDictFlow(); });
rimeDict.onChange("dump", () => { void pullUserDict(); });

// ── 本机听写（当前实现，语音规则沿革见 ai-docs/adr/0020-voice-policy.md）──
//   默认开、无开关（user 2026-09-03「无须 consent 默认开」）：consent = 下载语音包那一下点击（体积明摆着）。没包：话筒常驻，点了给下载 sheet；
//   按 Ctrl 只在状态栏提一句、绝不碰 getUserMedia（Ctrl+S 永远安静）。有包：第一次真用才弹麦克风权限。
const micButton = $<HTMLButtonElement>("micButton");
const voiceBackspaceButton = $<HTMLButtonElement>("voiceBackspaceButton");
const voiceModel = (): ModelKey => modelKeyFrom(prefs.getItem<string>("voiceProvider"));   // 旧值 webspeech/groq/openai → 默认 SenseVoice
const voiceSource = (): string => (deviceKvGet("voiceModelSource") || MODEL_SOURCE_DEFAULT).replace(/\/+$/, "");
const onVoiceInsert = () => { noteExternalEditAny(); if (mdPage?.editing()) followCaret(); idle.poke(); if (!voiceMode) { voiceMode = true; renderMicVisibility(); } };
function idlePoke(): void { idle.poke(); }   // 输入管线在 idle 之前创建：晚绑定
const voiceErrorText = (error: unknown): string => {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw === "pack-missing") return t("voice.pack.missing");
  if (/NotAllowedError|Permission|denied/i.test(raw)) return t("voice.micDenied");
  return t("voice.failed", { e: raw });
};
const onVoiceState = (next: VoiceState, error?: unknown) => {
  if (next === "recording" && pttBackend && !pttCommitted) return;   // PTT 250ms 门没过就不画「录音中」（Ctrl 和弦不闪）
  micButton.setAttribute("data-state", next);
  if (!micButton.hidden || imeDock.micInKeyboard()) imeDock.keyboard.setMic(micButton.classList.contains("disabled") ? "disabled" : next);
  if (next === "recording" || next === "listening") setStatus(t("voice.recording"));
  else if (next === "transcribing") setStatus(t("voice.transcribing"));
  else if (next === "error" && error) setStatus(voiceErrorText(error), { error: true });
  else if (next === "idle") { const txt = toastEl.textContent; if (txt === t("voice.recording") || txt === t("voice.transcribing") || txt === t("voice.loadingModel")) setStatus(""); }
};
const localSession: VoiceSession | null = isLocalVoiceSupported()
  ? new LocalSession({ target: editorEl, onChange: onVoiceInsert, onState: onVoiceState, getModel: () => MODELS[voiceModel()], onLoading: (on) => { if (on) setStatus(t("voice.loadingModel")); }, onPackMissing: () => setStatus(t("voice.pack.missingHint")) })
  : null;
function activeVoiceBackend(): VoiceSession | null { return localSession; }
/** 点话筒但没包：下载即同意——一个带体积的 sheet，点「下载」就地跑进度（状态栏），不进设置页。 */
async function offerVoicePack(): Promise<void> {
  const m = MODELS[voiceModel()];
  if (!(await openConfirmSheet(t("voice.pack.offerTitle"), t("voice.pack.offerMsg", { name: t(m.nameKey), mb: mbOf(m.bytes) }), { okLabel: t("ui.voice.download") }))) return;
  await runPackJob((p) => asr.download(m.slug, voiceSource(), p), t("voice.pack.readyHint"));
}
voiceAbortHook = () => { if (localSession && (localSession.state === "recording" || localSession.state === "transcribing")) localSession.abort(); };
function pickSpeechLang(): string { const s = ime.getState(); return s.enabled && !s.asciiMode ? "zh-CN" : "en-US"; }
function renderMicVisibility(): void {
  const st = editor.state;
  const absent = !activeVoiceBackend() || pttKeyPref() === "none" || (project.active() ? (project.locked() || project.currentKind() === "image") : (!st.name && !st.pendingDate) || st.locked || (st.unavailable && booted));   // 锁着/不可用：锁卡盖着纸面，话筒收起；图片页没有正文可口述
  const blocked = project.active() ? !project.canEdit() : st.readOnly;   // 只读：可见但灰，点了 toast 说原因——别让钮凭空消失（user 2026-09-04「麦克风按钮怎么不见了」）
  const inKb = imeDockReady && imeDock.micInKeyboard();   // 手机键盘露着：话筒在键盘底排（v2.3.31「语音也收进来」），纸上的悬浮钮让位
  micButton.hidden = absent || inKb;
  micButton.classList.toggle("disabled", blocked);
  if (imeDockReady) imeDock.keyboard.setMic(absent ? "absent" : blocked ? "disabled" : ((micButton.getAttribute("data-state") as MicKeyState | null) ?? "idle"));
  micButton.title = blocked ? t("voice.blockedReadOnly") : t("voice.mic");
  voiceBackspaceButton.hidden = absent || blocked || !voiceMode || inKb;   // 键盘露着 = 键盘自己有退格
  renderKbToggle();
}
/** 语音模式退格：删光标前一个字（整个 emoji 算一个）/ 选区；组字中则删拼音。按住连删。走输入管线（同软键盘的退格键一条路）。 */
function deleteBeforeCaret(): Promise<void> {
  if (!canEditNow()) return Promise.resolve();
  if (!writingFocused()) focusWriting();
  return input.press("Backspace").then(() => { localSession?.notifyExternalInput(); });
}
let bsRepeat: ReturnType<typeof setTimeout> | null = null;
const stopBsRepeat = () => { if (bsRepeat) { clearTimeout(bsRepeat); bsRepeat = null; } };
voiceBackspaceButton.addEventListener("pointerdown", (e) => {
  e.preventDefault();   // 别抢编辑器焦点
  void deleteBeforeCaret(); stopBsRepeat();
  const tick = () => { void deleteBeforeCaret(); bsRepeat = setTimeout(tick, 60); };
  bsRepeat = setTimeout(tick, 450);
});
for (const ev of ["pointerup", "pointercancel", "pointerleave"]) voiceBackspaceButton.addEventListener(ev, stopBsRepeat);
micButton.addEventListener("click", () => toggleMic());
/** 语音从正文的光标起录：对话框开着时先把框里的光标写回正文；正在改公式就先回正文，说的话落在公式后面。 */
function voiceToBody(): void { adv?.pushCaret(); mdPage?.formula()?.leave(); }
/** 话筒：开 / 停口述（纸面悬浮钮与手机键盘的话筒键共用）。没包 = 下载 sheet。 */
function toggleMic(): void {
  void (async () => {
    if (!canEditNow()) { setStatus(micButton.title, { error: true }); return; }
    const backend = activeVoiceBackend(); if (!backend) return;
    const m = MODELS[voiceModel()];
    let ready = asr.isKnownReady(m.slug);
    if (ready === undefined) { try { ready = (await asr.status(m.slug)).ready; } catch { ready = false; } }
    if (!ready) { await offerVoicePack(); return; }
    if (ime.isComposing()) { ime.resetComposition(); renderImeState(); }
    focusWriting();
    voiceToBody();
    backend.toggle(pickSpeechLang());
  })();
}
editorEl.addEventListener("input", () => { localSession?.notifyExternalInput(); });
for (const el of [editorEl, advInput, $("markdownPage")]) el.addEventListener("pointerdown", () => { if (localSession?.state === "recording") localSession.abort(); });   // 录着音点了正在写的框 = 光标要挪，这一句不落

// 语音键（docs/20260524-push-to-talk.md 终形：左 Ctrl keydown 立即起录，250ms 门决定留/丢，其它键 = 和弦 → 弃）。
//   v2.3.6（user 2026-09-30「语音键能用 caps 吗，左 ctrl 和 ctrl c 撞车了」）：device-kv `pttKey` 可选 **CapsLock**——它是**切换式**（按一下开始、再按一下停），不是按住：
//   macOS / iPadOS 上 CapsLock 的 keydown 只在切亮时发、keyup 只在切灭时发（按住不发连发），按住式在那边根本站不住；Windows 正常，但切换式两边一致。
//   CapsLock 同时会翻系统大小写锁：用它当语音键时，实体键盘打进内置输入法的字母一律折回小写（pipeline foldCapsLock），不然拼音全变大写。
type PttKey = "ControlLeft" | "CapsLock" | "none";   // none = 这台设备语音整个禁用：不起录、不提示、话筒钮也收（user 2026-09-30「再加一个禁用的选项」「禁用就是话筒也没有啦，是第一个选项」）
const pttKeyPref = (): PttKey => { const v = deviceKvGet("pttKey"); return v === "CapsLock" || v === "none" ? v : "ControlLeft"; };
let pttBackend: VoiceSession | null = null, pttCommitted = false, pttTimer: ReturnType<typeof setTimeout> | null = null;
let pttArmedNoPack = false;   // 没包 + 按住式：keydown 不提示（Ctrl+C 之类和弦天天弹「要先下载语音包」——user 2026-09-30「按 ctrl 的时候为什么还是显示需要下载语音包」），干净松键才提一句
const isPttKey = (e: KeyboardEvent) => { const k = pttKeyPref(); return k !== "none" && e.code === k; };
const pttIsToggle = (): boolean => pttKeyPref() === "CapsLock";
function pttAbort(): void { if (pttTimer) { clearTimeout(pttTimer); pttTimer = null; } pttBackend?.abort(); pttBackend = null; pttCommitted = false; }
function pttStop(): void { if (!pttBackend) return; if (pttTimer) { clearTimeout(pttTimer); pttTimer = null; } if (pttCommitted) pttBackend.stop(); else pttBackend.abort(); pttBackend = null; pttCommitted = false; }
// 按住说话的按键（具名：小窗开着时也挂在小窗的 document 上，v2.3.61，user 2026-10-24「按住说话…在小窗里…能用」）
function onPttKeydown(event: KeyboardEvent): void {
  if (pttBackend && !isPttKey(event)) { if (!pttIsToggle()) pttAbort(); return; }   // 按住式：别的键 = 和弦（Ctrl+C）→ 弃；切换式：手是空的，打字不打断（1s 静音自动停）
  if (pttArmedNoPack && !isPttKey(event)) { pttArmedNoPack = false; return; }   // 没包时的和弦：不提示
  if (!isPttKey(event) || event.repeat || event.shiftKey || event.altKey || event.metaKey) return;
  if (pttBackend) { if (pttIsToggle()) pttStop(); return; }   // 切换式：再按一下 = 停
  if (!writingFocused() || !canEditNow()) return;   // 纸在小窗里时焦点在小窗的 document 上；对话框也算
  const backend = activeVoiceBackend();
  if (!backend || backend.state !== "idle") return;
  // 没包：按住式等干净松键再提；切换式按了就是要说 → 立刻提。首次不知道有没有包 → 暖一下缓存，这一下不提示不起录
  const slug = MODELS[voiceModel()].slug; const known = asr.isKnownReady(slug);
  if (known === undefined) { void asr.status(slug).catch(() => { /* 下次再判 */ }); return; }
  if (known === false) { if (pttIsToggle()) setStatus(t("voice.pack.missingHint")); else pttArmedNoPack = true; return; }
  pttBackend = backend; pttCommitted = pttIsToggle();   // 切换式没有 250ms 门：按了就是要说
  voiceToBody();
  void backend.start(pickSpeechLang());
  if (pttIsToggle()) { if (pttBackend.state === "recording") onVoiceState("recording"); }
  else pttTimer = setTimeout(() => { pttTimer = null; pttCommitted = true; if (pttBackend?.state === "recording") onVoiceState("recording"); }, PTT_HOLD_MS);
}
function onPttKeyup(event: KeyboardEvent): void {
  if (isPttKey(event) && pttArmedNoPack) { pttArmedNoPack = false; setStatus(t("voice.pack.missingHint")); return; }   // 干净按了一下语音键、没包 → 提一句（和弦已在 keydown 里解除）
  if (!isPttKey(event) || !pttBackend || pttIsToggle()) return;   // 切换式不看 keyup（macOS 只在切灭时发）
  pttStop();
}
document.addEventListener("keydown", onPttKeydown, { capture: true });
document.addEventListener("keyup", onPttKeyup);
const pttKeySelect = $<HTMLSelectElement>("pttKeySelect");
function applyPttKey(): void { pttKeySelect.value = pttKeyPref(); input.foldCapsLock = pttIsToggle(); renderMicVisibility(); }   // 禁用 = 话筒钮也收（user 2026-09-30「禁用就是话筒也没有啦」）
pttKeySelect.addEventListener("change", () => { pttAbort(); pttArmedNoPack = false; const v = pttKeySelect.value; deviceKvSet("pttKey", v === "CapsLock" || v === "none" ? v : null); applyPttKey(); });
applyPttKey();

// ── 行宽（每行几个字；v2.3.11 user「现在阅读节奏为什么还是只有两档，而且你不是说去语义化吗」「editor state 里面的行宽是跟着书走的吧。这个语义上确实是书的属性」）：
//   三档 14 / 20 / 28 与导出同一张表，行距跟档（styles.css body[data-chars]）。**书的属性**：书开着 → 读 / 写这本书的 editor-state `lineWidth`（算正经改动、标脏——2026-10-21 F-23）；
//   没书（txt 稿）或这本书还没定过 → 账号默认（synced prefs charsPerLine）；旧「阅读节奏」两档（readingMode：novel / classic）只当迁移来源：classic → 28、其余 → 20。导出读同一个数。
const EDITOR_CHARS_TIERS: readonly number[] = CHARS_PRESETS;   // 与导出同一张表
function defaultCharsPref(): number {
  const v = prefs.getItem<number>("charsPerLine");
  if (typeof v === "number" && EDITOR_CHARS_TIERS.includes(v)) return v;
  return prefs.getItem<string>("readingMode") === "classic" ? 28 : 20;
}
function bookChars(): number | null { const v = project.active() ? project.session()?.project.editorState.lineWidth?.charsPerLine : undefined; return typeof v === "number" && EDITOR_CHARS_TIERS.includes(v) ? v : null; }
function editorCharsPref(): number { return bookChars() ?? defaultCharsPref(); }
function applyEditorChars(n: number): void {
  document.body.dataset.chars = String(n);
  fitTitle(); paper.refresh(); syncBodyHeight();   // 行宽变 = 纸宽变 = 章节名可能换了折行
  for (const opt of document.querySelectorAll<HTMLElement>("#readingModePicker .reading-mode-option")) {
    const sel = opt.dataset.chars === String(n); opt.classList.toggle("is-selected", sel);
    const input = opt.querySelector("input"); if (input) input.checked = sel;
  }
  $("readingModeHint").textContent = t(project.active() ? (bookChars() != null ? "ui.reading.hintBook" : "ui.reading.hintBookDefault") : "ui.reading.hint");
}
// ── 编辑器字体（v2.3.26，user 2026-10-01「编辑器换字体 做，书的属性，导出默认跟随」）：和行宽同形——书开着 = 这本书 editor-state 的 `font`，
//   没书 / 没定过 = 账号默认（synced prefs `font`）。styles.css body[data-font]；拼音字体选了才取，取到之后把稿纸几何重量一遍。
function defaultFontPref(): FontId { return asFontId(prefs.getItem<string>("font")) ?? "sans"; }
function bookFont(): FontId | null { return project.active() ? asFontId(project.session()?.project.editorState.font) : null; }
function editorFontPref(): FontId { return bookFont() ?? defaultFontPref(); }
let editorFontNow: FontId | null = null;
function applyEditorFont(id: FontId): void {
  editorFontNow = id;
  // 两款像素字体在 body 上都是 data-font="pixel"（样式、别处的判断只问「是不是像素字体」），哪一款另记在 data-pxw（3 / 5）
  document.body.dataset.font = isPixelFont(id) ? "pixel" : id;
  if (isPixelFont(id)) document.body.dataset.pxw = id === "pixel3w" ? "3" : "5"; else delete document.body.dataset.pxw;
  pixelGlyphs = pixelGlyphSets.get(id) ?? null;
  for (const opt of document.querySelectorAll<HTMLElement>("#editorFontPicker .reading-mode-option")) {
    const sel = opt.dataset.font === id; opt.classList.toggle("is-selected", sel);
    const input = opt.querySelector("input"); if (input) input.checked = sel;
  }
  applyLcdScreen();
  syncMarkdown();   // 像素屏照原文
  const relayout = (): void => { titleFitKey = ""; fitTitle(); paper.refresh(); syncBodyHeight(); };
  relayout();
  if (id !== "sans") void installFont(id).then(async (ok) => {
    if (!ok) { setStatus(t("export.fontFailed"), { error: true }); return; }
    if (isPixelFont(id) && !pixelGlyphSets.has(id)) {   // 液晶屏要的点阵和字宽：从同一份字体里取（解析好的字体和 PDF 导出共用）
      const f = await builtinFont(id);
      if (f) pixelGlyphSets.set(id, createPixelGlyphs(f.font));
    }
    if (editorFontNow !== id) return;   // 等字体的这一下里又换了一款
    if (isPixelFont(id)) pixelGlyphs = pixelGlyphSets.get(id) ?? null;
    relayout();
  });
}
/** 液晶屏开关落到 body 上（只有像素字体时才有这个 class）；设置里那一行只在像素字体时露。 */
function applyLcdScreen(): void {
  const pixel = document.body.dataset.font === "pixel", onNow = lcdScreenPref();
  document.body.classList.toggle("lcd-screen", pixel && onNow);
  lcdScreenToggle.checked = onNow; lcdScreenRow.hidden = !pixel;
  // 和当前模式无关的选项藏起来（user 2026-12-07「不relevant的选项在不同模式里面可以隐藏」）：液晶屏开着时纸上什么都不画
  $("paperGroup").hidden = pixel && onNow; $("rowAlignRow").hidden = pixel;   // 像素字体照原文显示，没有成品可对
}
const lcdScreenToggle = $<HTMLInputElement>("lcdScreenToggle"), lcdScreenRow = $("lcdScreenRow");
// ── 配色：白天 / 夜间 / 跟系统（v3.1.7，user 2026-12-07「昼夜在哪里」）。夜间配色 v0.2.1 就在 styles.css 里预留了（:root[data-theme="night"] / "auto"），一直没有入口。
//   跟设备走（device-kv `theme`：night / auto；没有 = 白天，和以前一样）。小窗由 pip.ts 抄 html 上的 data-theme。
type ThemePref = "day" | "night" | "auto";
const themePref = (): ThemePref => { const v = deviceKvGet("theme"); return v === "night" || v === "auto" ? v : "day"; };
function applyTheme(v: ThemePref): void {
  if (v === "day") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v;
  for (const opt of document.querySelectorAll<HTMLElement>("#themePicker .reading-mode-option")) {
    const on = opt.dataset.theme === v; opt.classList.toggle("is-selected", on);
    const input = opt.querySelector("input"); if (input) input.checked = on;
  }
  if (pixelNow) { paper.refresh(); syncBodyHeight(); }   // 液晶屏关着时像素字的颜色跟纸色走：重画
  boards?.refreshTheme();
}
$("themePicker").addEventListener("change", (event) => {
  const v = (event.target as HTMLInputElement | null)?.value;
  if (v !== "day" && v !== "night" && v !== "auto") return;
  deviceKvSet("theme", v === "day" ? null : v); applyTheme(v);
});
applyTheme(themePref());
window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if (themePref() !== "auto") return; boards?.refreshTheme(); if (pixelNow) { paper.refresh(); syncBodyHeight(); } });
lcdScreenToggle.addEventListener("change", () => { prefs.setItem("lcdScreen", lcdScreenToggle.checked); applyLcdScreen(); paper.refresh(); syncBodyHeight(); });
prefs.onChange("lcdScreen", () => { applyLcdScreen(); paper.refresh(); syncBodyHeight(); });
function syncEditorFont(): void { const id = editorFontPref(); if (editorFontNow !== id) applyEditorFont(id); }
$("editorFontPicker").addEventListener("change", (event) => {
  const v = asFontId((event.target as HTMLInputElement | null)?.value); if (!v) return;
  const s = project.active() ? project.session() : null;
  if (s) project.setBookPrefs({ font: v });   // 这本书的属性：标脏、走落盘节律（F-23）
  else prefs.setItem("font", v);            // 默认（txt 稿 / 新书）
  applyEditorFont(v);
});
prefs.onChange("font", () => syncEditorFont());
/** 换书 / 关书 / 打开 txt 后：行宽跟着当前文档走（值没变就不重排）。 */
function syncEditorChars(): void { const n = editorCharsPref(); if (document.body.dataset.chars !== String(n)) applyEditorChars(n); }
$("readingModePicker").addEventListener("change", (event) => {
  const v = Number((event.target as HTMLInputElement | null)?.value);
  if (!EDITOR_CHARS_TIERS.includes(v)) return;
  const s = project.active() ? project.session() : null;
  if (s) project.setBookPrefs({ lineWidth: { charsPerLine: v } });   // 同上
  else prefs.setItem("charsPerLine", v);                              // 默认（txt 稿 / 新书）
  applyEditorChars(v);
});
prefs.onChange("charsPerLine", () => syncEditorChars());
/** 对话框行数：设置那一排跟着当前文档走；--adv-h 由 syncAdvHeight 写。 */
function renderAdvLines(): void {
  const n = advLines();
  for (const opt of document.querySelectorAll<HTMLElement>("#advLinesPicker .reading-mode-option")) {
    const sel = opt.dataset.advLines === String(n); opt.classList.toggle("is-selected", sel);
    const input = opt.querySelector("input"); if (input) input.checked = sel;
  }
  syncAdvHeight();
}
$("advLinesPicker").addEventListener("change", (event) => {
  const v = Number((event.target as HTMLInputElement | null)?.value);
  if (!ADV_LINE_TIERS.includes(v)) return;
  if (project.active() && project.session()) project.setBookPrefs({ advLines: v });   // 书的属性：标脏、走落盘节律（同行宽）
  else prefs.setItem("advLines", v);                                                // 默认（txt 稿 / 新书）
  renderAdvLines();
});
prefs.onChange("advLines", () => renderAdvLines());
function renderAdvSplit(): void {
  const v = advSplit();
  for (const opt of document.querySelectorAll<HTMLElement>("#advSplitPicker .reading-mode-option")) {
    const sel = opt.dataset.advSplit === v; opt.classList.toggle("is-selected", sel);
    const input = opt.querySelector("input"); if (input) input.checked = sel;
  }
  adv?.sync();   // 分法改了：框按正文的光标重取
}
$("advSplitPicker").addEventListener("change", (event) => {
  const v = (event.target as HTMLInputElement | null)?.value;
  prefs.setItem("advSplit", v === "blank" ? "blank" : "line");
  renderAdvSplit();
});
prefs.onChange("advSplit", () => renderAdvSplit());
renderAdvSplit();
// 设置「说话人识别」：总开关 + 每条规则一个勾（v3.0.5）
const advSpeakerToggle = $<HTMLInputElement>("advSpeakerToggle");
function renderSpeakerSettings(): void {
  advSpeakerToggle.checked = speakerOn();
  const on = new Set<string>([...speakerRules(), ...actionRules()]);   // 说话人和动作同一张清单：两种都要算（只算说话人 = 一重画就把动作的勾清掉）
  for (const cb of document.querySelectorAll<HTMLInputElement>("#advSpeakerRules input[data-rule]")) { cb.checked = on.has(cb.dataset.rule ?? ""); cb.disabled = !advSpeakerToggle.checked; }
  document.body.classList.toggle("adv-speaker", speakerOn());   // 小窗里的框顶上留一窄条放名字牌（v3.0.8；body 的 class 会抄进小窗）
  adv?.sync();   // 标记收不收变了：框重取
  renderSpeaker();
}
advSpeakerToggle.addEventListener("change", () => { prefs.setItem("advSpeaker", advSpeakerToggle.checked); renderSpeakerSettings(); });
$("advSpeakerRules").addEventListener("change", () => {
  prefs.setItem("advSpeakerRules", [...document.querySelectorAll<HTMLInputElement>("#advSpeakerRules input[data-rule]")].filter((cb) => cb.checked).map((cb) => cb.dataset.rule!));
  renderSpeakerSettings();
});
prefs.onChange("advSpeaker", () => renderSpeakerSettings());
// 设置「框上方淡淡显示前文」（v3.0.8）
// 收起页名开头的日期（v3.1.1，user 2026-12-01「内部的yyyymmdd能不能隐藏显示」）：只管侧栏和正文底下子节目录的显示，页名一个字不动；跟人走（synced prefs hideDatePrefix，缺 = 开）
const hideDateToggle = $<HTMLInputElement>("hideDatePrefixToggle");
function renderHideDate(): void { hideDateToggle.checked = hideDatePrefixOn(); edgeSidebar.render(); renderPageKin(); project.syncTitle(); }
hideDateToggle.addEventListener("change", () => { prefs.setItem("hideDatePrefix", hideDateToggle.checked); renderHideDate(); });
prefs.onChange("hideDatePrefix", () => renderHideDate());
hideDateToggle.checked = hideDatePrefixOn();
const advContextToggle = $<HTMLInputElement>("advContextToggle");
function renderAdvContext(): void { const on = advContextOn(); advContextToggle.checked = on; document.body.classList.toggle("adv-context", on); }
advContextToggle.addEventListener("change", () => { prefs.setItem("advContext", advContextToggle.checked); renderAdvContext(); });
prefs.onChange("advContext", () => renderAdvContext());
renderAdvContext();
prefs.onChange("advSpeakerRules", () => renderSpeakerSettings());
renderSpeakerSettings();
// 字号档位（device-kv，每台设备各自存）：字号 = 设备基准（styles.css --editor-font-base：22px，手机 16px）× 这个档。和行宽互不相干（v2.3.17，user 2026-10-01「字号应该是绝对的，不是相对于行宽的」）；起因 = user 2026-09-04 iPhone「字好小啊」
const FONT_SCALES = ["0.85", "1", "1.15", "1.3", "1.5"];
const fontScaleSelect = $<HTMLSelectElement>("fontScaleSelect");
const fontScalePref = (): string => { const v = deviceKvGet("fontScale"); return v && FONT_SCALES.includes(v) ? v : "1"; };
function applyFontScale(v: string): void { document.documentElement.style.setProperty("--font-scale", v); fontScaleSelect.value = v; fitTitle(); paper.refresh(); syncBodyHeight(); }   // 嵌入态的正文高度随字号变
fontScaleSelect.addEventListener("change", () => { const v = FONT_SCALES.includes(fontScaleSelect.value) ? fontScaleSelect.value : "1"; deviceKvSet("fontScale", v === "1" ? null : v); applyFontScale(v); });
// 稿纸的样子（synced prefs，与行宽同席：视觉偏好跟人走）
//   v4.0.5 起四种样子（paperStyle，缺 = 横线）；以前那个开关的键 ruledLines 不读不删。纸只管画，和下面的上下对行互不牵连。
const paperStylePref = (): PaperStyle => asPaperStyle(prefs.getItem<string>("paperStyle"));
function applyPaperStyle(v: PaperStyle): void {
  document.body.dataset.paper = v;
  for (const opt of document.querySelectorAll<HTMLElement>("#paperPicker .reading-mode-option")) {
    const on = opt.dataset.paper === v; opt.classList.toggle("is-selected", on);
    const input = opt.querySelector("input"); if (input) input.checked = on;
  }
}
$("paperPicker").addEventListener("change", (event) => { const v = asPaperStyle((event.target as HTMLInputElement | null)?.value); prefs.setItem("paperStyle", v); applyPaperStyle(v); });
prefs.onChange("paperStyle", () => applyPaperStyle(paperStylePref()));
// 上下对行（synced prefs rowAlign，缺 = 开）：所见即所得的 Markdown 页，每一块占整数行（src/markdown/view.ts）。正文框天生每行一样高，不归它管。
const rowAlignToggle = $<HTMLInputElement>("rowAlignToggle");
const rowAlignPref = (): boolean => prefs.getItem<boolean>("rowAlign") !== false;
function applyRowAlign(): void { rowAlignToggle.checked = rowAlignPref(); mdPage?.sync(); }
rowAlignToggle.addEventListener("change", () => { prefs.setItem("rowAlign", rowAlignToggle.checked); applyRowAlign(); });
prefs.onChange("rowAlign", () => applyRowAlign());
// 页脚字数统计（user 2026-09-10「页脚可以开一个字数统计，xx 字 xx 词，可设置里面 toggle 关」）：CJK 按字、拉丁按词（doc-model.statsForText）；偏好跟云（prefs），默认开。
const wordCountToggle = $<HTMLInputElement>("wordCountToggle"), wordCountEl = $("wordCount");
const wordCountPref = (): boolean => prefs.getItem<boolean>("wordCount") !== false;
let wordCountTimer: ReturnType<typeof setTimeout> | null = null;
function renderWordCount(): void { if (wordCountEl.hidden) return; const s = statsForText(editorEl.value); wordCountEl.textContent = t("foot.wordCount", { cjk: s.cjk, en: s.en }); }
function scheduleWordCount(): void { if (wordCountEl.hidden) return; if (wordCountTimer) clearTimeout(wordCountTimer); wordCountTimer = setTimeout(() => { wordCountTimer = null; renderWordCount(); }, 300); }
function applyWordCount(on: boolean): void { wordCountEl.hidden = !on; wordCountToggle.checked = on; renderWordCount(); }
wordCountToggle.addEventListener("change", () => { prefs.setItem("wordCount", wordCountToggle.checked); applyWordCount(wordCountToggle.checked); });
prefs.onChange("wordCount", () => applyWordCount(wordCountPref()));
editorEl.addEventListener("input", scheduleWordCount);

// ── 设置视图 ──
const authRow = $("authRow");
function renderAuthRow(): void {
  renderCloudButton();
  const stt = auth.getAuthState();
  authRow.innerHTML = "";
  if (stt.signedIn && stt.account) {
    const label = (stt.account as { username?: string; name?: string }).username || (stt.account as { name?: string }).name || t("auth.signedIn");
    const span = document.createElement("span"); span.className = "auth-account"; span.title = label; span.textContent = t("auth.signedInAs", { name: label });
    authRow.appendChild(span);
    if (isUnlocked()) { const b = document.createElement("button"); b.className = "auth-action"; b.textContent = t("auth.lockCrypto"); b.title = t("auth.lockCryptoHint"); b.addEventListener("click", () => { void lockCryptoNow(); }); authRow.appendChild(b); }
    const out = document.createElement("button"); out.className = "auth-action"; out.textContent = t("auth.signOut"); out.addEventListener("click", () => { void onSignOut(); }); authRow.appendChild(out);
    return;
  }
  const btn = document.createElement("button"); btn.className = "auth-action primary"; btn.textContent = t("auth.signIn");
  btn.addEventListener("click", () => { void onSignIn(); });
  authRow.appendChild(btn);
}
/** 云状态钮 ×2 = 抽屉头 + 书库顶栏（user 2026-09-10「书库刷新和云状态不应跟藏扳手里面，而是外面和菜单里都有吧，当时 weebpaint 也是这么拍板的」——WeebPaint 图库 header 同款：云图标 + 刷新钮露在外面，菜单里照旧有）。 */
const cloudButton = $<HTMLButtonElement>("cloudButton"), galleryCloudBtn = $<HTMLButtonElement>("galleryCloudBtn"), galleryRefreshBtn = $<HTMLButtonElement>("galleryRefreshBtn");
const cloudWho = (): string => { const stt = auth.getAuthState(); return stt.signedIn ? ((stt.account as { username?: string; name?: string } | null)?.username || (stt.account as { name?: string } | null)?.name || t("auth.signedIn")) : ""; };
function renderCloudButton(): void {
  const stt = auth.getAuthState();
  const offline = !cloudOnline();
  const state = stt.signedIn ? (offline ? "offline" : "signedin") : "out";
  const who = cloudWho();
  const title = state === "signedin" ? t("cloud.titleIn", { who }) : state === "offline" ? t("cloud.titleOffline", { who }) : t("cloud.titleOut");
  for (const b of [cloudButton, galleryCloudBtn]) {
    b.dataset.cloudState = state;
    b.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#${state === "signedin" ? "cloud-synced" : state === "offline" ? "cloud-unavailable" : "cloud"}"/></svg>`;
    b.title = title; b.setAttribute("aria-label", title);
  }
  galleryRefreshBtn.hidden = state !== "signedin";   // 没登录 / 离线时藏刷新（按了没意义；WeebPaint cloudRefreshBtn 同款）
}
/** 刷新云端（云菜单项 + 书库顶栏刷新钮走同一条路）：离线→在线后第一次按、没登录但有缓存账号 → 先静默补登一次（WeebPaint 同款）；然后重订阅列表 + 书库重列 + 推 / 拉活稿。 */
async function refreshCloudNow(): Promise<void> {
  if (!auth.isSignedIn() && cloudOnline()) { await auth.retrySilentSignIn().catch((e) => reportError(e, "log")); renderCloudButton(); }
  drawer.subscribe(); galleryHost.refresh(); void resumeSync();
}
function openCloudMenu(anchor: HTMLElement): void {
  const stt = auth.getAuthState();
  const who = cloudWho();
  togglePopupMenu({
    anchor, align: "right",
    items: () => stt.signedIn
      ? [
          { id: "who", label: !cloudOnline() ? t("cloud.accountOffline", { who }) : t("cloud.account", { who }), icon: "cloud-synced", disabled: true },
          { id: "refresh", label: t("cloud.refresh"), icon: "refresh", hidden: !cloudOnline() },
          { id: "reconnect", label: t("gate.reconnect"), icon: "refresh", hidden: !(isUserOffline() && rawOnline()) },   // 选了「离线继续」、其实有网：别的路都等醒来，这里给一个手动的
          { id: "lock", label: t("auth.lockCrypto"), icon: "lock", hidden: !isUnlocked() },
          { id: "signout", label: t("cloud.disconnect"), icon: "cloud-unavailable", danger: true, separatorBefore: true },
        ]
      : [
          { id: "who", label: t("cloud.notConnected"), icon: "cloud", disabled: true },
          { id: "signin", label: t("cloud.connect"), icon: "cloud-upload" },
        ],
    onPick: (id) => {
      if (id === "refresh") void refreshCloudNow();
      else if (id === "reconnect") void gate.reconnect();
      else if (id === "lock") void lockCryptoNow();
      else if (id === "signout") void onSignOut();
      else if (id === "signin") void onSignIn();
    },
  });
}
cloudButton.addEventListener("click", () => openCloudMenu(cloudButton));
galleryCloudBtn.addEventListener("click", (e) => { e.stopPropagation(); openCloudMenu(galleryCloudBtn); });
galleryRefreshBtn.addEventListener("click", () => { void refreshCloudNow(); });
/** 登录（#60-C 两步手势，2026-09-09 对账 WeebPaint redirectAfterFlush）：先落盘（活稿 + collections），落盘失败不跳（响亮）；再弹「去登录」，
 *  onPick 在按钮 click 同步栈里起跳 redirect 登录起跳（手势纪律）。为什么：redirect 离场后 pagehide 里的写在 WebKit 上永远 commit 不了、只会把锁冻在旧页里。 */
/** 返回：true = 点了「去登录」（已起跳）；false = 点了「暂不」；null = 背板/Esc 取消或落盘失败没弹。 */
async function onSignIn(opts: { later?: boolean } = {}): Promise<boolean | null> {
  try { await flushLocalAny(); await flushCollections(); }
  catch (e) { reportError(new Error("[sign-in] flush before redirect failed — not navigating: " + String(e)), "error"); setStatus(t("auth.flushFailed"), { error: true }); return null; }
  const v = await openChoiceSheet<"go" | "later">(t("auth.readyTitle"), t("auth.readyMsg"), [
    {
      label: t("auth.go"), value: "go", primary: true,
      onPick: () => {
        setStatus(t("auth.redirecting"));
        void requestStoragePersistence();   // 手势里：persist 申请 + 账号选择器（user 2026-08-23 建议）
        auth.signIn({ prompt: "select_account" }).catch((e) => { reportError(e); setStatus(t("auth.signInFailed", { e: e instanceof Error ? e.message : String(e) }), { error: true }); });
      },
    },
    ...(opts.later ? [{ label: t("auth.later"), value: "later" as const }] : []),
  ]);
  return v === "go" ? true : v === "later" ? false : null;
}
async function onSignOut(): Promise<void> {
  if (!(await openConfirmSheet(t("auth.signOutTitle"), t("auth.signOutMsg")))) return;
  await flushLocalAny();
  await encDict.sealNow(true);   // 口令一丢就封不了了
  try { await flushCollections(); cryptoLock(); await forgetRemembered(); await auth.signOut(); setStatus(t("auth.signedOut")); }
  catch (e) { reportError(e); }
  renderAuthRow(); renderTopbar();
}
async function lockCryptoNow(): Promise<void> {
  await flushLocalAny();    // 先把最后几秒的字加密落盘，再丢密码（工程的锁态由 mode.onLockChange 接手）
  await encDict.sealNow(true);   // 同上：这段时间新学的词也先封好
  const wasRemembered = rememberedUntil() != null;
  cryptoLock();
  try { await forgetRemembered(); } catch (e) { reportError(e); }   // 锁定 = 这台设备也忘掉（订阅里已经在忘，这里等它落地）
  if (editor.state.name && editor.state.encrypted) await editor.reload(editor.state.name);
  renderAuthRow(); renderTopbar(); drawer.refresh();
  if (settingsShown()) renderPasswordSection();
  setStatus(t(wasRemembered ? "enc.lockedNowForgot" : "enc.lockedNow"));
}

const voiceModelSelect = $<HTMLSelectElement>("voiceModelSelect");
const voicePackStatus = $("voicePackStatus");
const voicePackProgress = $<HTMLProgressElement>("voicePackProgress");
const voicePackDownload = $<HTMLButtonElement>("voicePackDownload");
const voicePackImport = $<HTMLButtonElement>("voicePackImport");
const voicePackDelete = $<HTMLButtonElement>("voicePackDelete");
const voicePackFile = $<HTMLInputElement>("voicePackFile");
const voiceSourceInput = $<HTMLInputElement>("voiceSourceInput");
const mbOf = (n: number) => String(Math.round(n / 1048576));
let packBusy = false;
function renderVoiceConfig(): void {
  voiceModelSelect.value = voiceModel();
  voiceSourceInput.value = voiceSource();
  $("voiceAttribution").textContent = t(MODELS[voiceModel()].attrKey);
  void renderPackStatus();
}
async function renderPackStatus(): Promise<void> {
  const m = MODELS[voiceModel()];
  voicePackProgress.hidden = !packBusy;
  voicePackDownload.disabled = voicePackImport.disabled = voicePackDelete.disabled = packBusy;
  if (packBusy) return;
  try {
    const st = await asr.status(m.slug);
    voicePackStatus.textContent = st.ready ? t("voice.pack.ready", { mb: mbOf(st.bytesTotal) }) : st.bytesCached > 0 ? t("voice.pack.partial", { done: mbOf(st.bytesCached), total: mbOf(st.bytesTotal) }) : t("voice.pack.none", { mb: mbOf(st.bytesTotal) });
    voicePackDownload.hidden = st.ready; voicePackImport.hidden = st.ready; voicePackDelete.hidden = !st.ready && st.bytesCached === 0;
  } catch (e) { voicePackStatus.textContent = t("voice.pack.failed", { e: e instanceof Error ? e.message : String(e) }); }
}
async function runPackJob(job: (onProgress: (p: { done: number; total: number }) => void) => Promise<unknown>, doneText = t("voice.pack.readyToast")): Promise<void> {
  if (packBusy) return;
  packBusy = true; voicePackProgress.value = 0; void renderPackStatus();
  try {
    await job((p) => { voicePackProgress.value = p.total ? p.done / p.total : 0; const txt = t("voice.pack.downloading", { done: mbOf(p.done), total: mbOf(p.total) }); voicePackStatus.textContent = txt; if (drawer.currentView() === "closed") setStatus(txt); });
    setStatus(doneText);
  } catch (e) { reportError(e, "warning"); voicePackStatus.textContent = t("voice.pack.failed", { e: e instanceof Error ? e.message : String(e) }); }
  finally { packBusy = false; void renderPackStatus(); }
}
prefs.onChange("voiceProvider", () => { if (settingsShown()) renderVoiceConfig(); });
voiceModelSelect.addEventListener("change", () => { prefs.setItem("voiceProvider", modelKeyFrom(voiceModelSelect.value)); void asr.unload().catch(() => {}); renderVoiceConfig(); });
voiceSourceInput.addEventListener("change", () => { const v = voiceSourceInput.value.trim(); deviceKvSet("voiceModelSource", v && v !== MODEL_SOURCE_DEFAULT ? v : null); voiceSourceInput.value = voiceSource(); });
voicePackDownload.addEventListener("click", () => { const m = MODELS[voiceModel()]; void runPackJob((p) => asr.download(m.slug, voiceSource(), p)); });
voicePackImport.addEventListener("click", () => { voicePackFile.value = ""; voicePackFile.click(); });
voicePackFile.addEventListener("change", () => { const files = Array.from(voicePackFile.files ?? []); if (!files.length) return; const m = MODELS[voiceModel()]; void runPackJob((p) => asr.importFiles(m.slug, files, p)); });
voicePackDelete.addEventListener("click", () => {
  void (async () => {
    const m = MODELS[voiceModel()];
    if (!(await openConfirmSheet(t("voice.pack.deleteTitle"), t("voice.pack.deleteMsg", { mb: mbOf(m.bytes) }), { danger: true }))) return;
    await runPackJob(async () => { await asr.delete(m.slug); }, t("voice.pack.deleted"));
  })();
});

const langSelect = $<HTMLSelectElement>("langSelect");
for (const l of LANGS) { const o = document.createElement("option"); o.value = l; o.textContent = LANG_NAME[l]; langSelect.appendChild(o); }
langSelect.value = lang();
langSelect.addEventListener("change", () => { void (async () => { await flushLocalAny(); await flushCollections(); setLang(langSelect.value as Lang); })(); });

$("forceUpdateButton").addEventListener("click", () => {
  void (async () => { if (await openConfirmSheet(t("settings.forceUpdateTitle"), t("settings.forceUpdateMsg"))) { await withBusy(t("settings.forceUpdating"), () => shell.forceReset()); } })();   // flush 在 shell.onBeforeReload 里（带超时），遮罩留到导航发生
});
// ── 加密密码：更改（可迁移已有稿）/ 忘记重置 ──
async function changePasswordFlow(): Promise<void> {
  if (!(await ensureUnlocked())) return;
  const old = currentPassword()!;
  const next = await openInputSheet(t("cp.newTitle"), { message: t("cp.newHint"), password: true, confirmField: true, newPassword: true, okLabel: t("pw.set"), validate: (v, v2) => (v !== v2 ? t("pw.mismatch") : null) });
  if (next == null) return;
  if (next === old) { setStatus(t("cp.same")); return; }
  const mode = await openChoiceSheet<"migrate" | "keep">(t("cp.migrateTitle"), t("cp.migrateMsg"), [{ label: t("cp.migrate"), value: "migrate" }, { label: t("cp.keep"), value: "keep" }]);
  if (mode == null) return;
  await flushLocalAny();
  const openName = editor.state.name;
  let moved = 0, kept = 0;
  await withBusy(t("busy.migrating"), async () => {
    await setCurrentPassword(next);
    await encDict.rekey(old, next);   // 加密词库跟图库口令走，不管稿子换不换
    if (mode === "keep" && openName && editor.state.encrypted && !editor.state.locked) rememberFilePassword(openName, old);   // 正开着的这篇是用旧密码开的：登记，重载不用再问
    if (mode === "migrate") {
      for (const it of drawer.items()) {
        if (it.encrypted === false) continue;
        try {
          if (!(await verifyDocPassword(it.name, old))) { if (it.encrypted) kept++; continue; }   // 别的密码 / 其实不是加密件
          rememberFilePassword(it.name, old);                       // seam 对这篇给旧钥（解旧包用）
          const r = await rekeyDoc(it.name, next);                  // store 0.12.0：密文→密文，明文不上云（以前 decrypt→encrypt 把明文 push 上 OneDrive）
          if (r.status === "swapped" || r.status === "cloud-deferred" || r.status === "conflict") { forgetFilePassword(it.name); moved++; }   // 本地已是新钥容器；云端由 push 流接力
          else { kept++; reportError(new Error(`[change-password] rekey ${it.name}: ${r.status}`), "log"); }   // offline / locked / no-local：这篇仍是旧钥，表里保留
        } catch (e) { reportError(e, "warning"); kept++; }
      }
    }
  });
  if (openName && editor.state.name === openName) await editor.reload(openName);
  setStatus(mode === "migrate" ? t("cp.done", { n: String(moved), m: String(kept) }) : t("cp.doneKeep"));
  drawer.refresh();
}
async function resetPasswordFlow(): Promise<void> {
  if (!(await openConfirmSheet(t("rp.title"), t("rp.msg"), { danger: true, warning: true, okLabel: t("rp.action") }))) return;
  resetVerifier();
  try { await forgetRemembered(); } catch (e) { reportError(e); }
  if (editor.state.name && editor.state.encrypted) await editor.reload(editor.state.name);
  renderTopbar(); drawer.refresh();
  setStatus(t("rp.done"));
}
// ── 设置页：输入法（方案 per-device + 「用系统输入法」逃生开关）──
const imeSchemaSelect = $<HTMLSelectElement>("imeSchemaSelect");
const systemImeToggle = $<HTMLInputElement>("systemImeToggle");
const softKeyboardSelect = $<HTMLSelectElement>("softKeyboardSelect");
const keyboardFaceSelect = $<HTMLSelectElement>("keyboardFaceSelect");
keyboardFaceSelect.addEventListener("change", () => { deviceKvSet("keyboardFace", keyboardFaceSelect.value === "builtin" ? "builtin" : null); renderImeState(); });
const imeScriptSelect = $<HTMLSelectElement>("imeScriptSelect");
const quoteStyleSelect = $<HTMLSelectElement>("quoteStyleSelect");
const imeBuiltinOptions = $("imeBuiltinOptions"), imeSystemOptions = $("imeSystemOptions"), autoTidyToggle = $<HTMLInputElement>("autoTidyToggle");   // 输入法节的两组（index.html）
autoTidyToggle.addEventListener("change", () => { prefs.setItem("autoTidy", autoTidyToggle.checked); input.autoTidy = autoTidyToggle.checked; });
prefs.onChange("autoTidy", () => { input.autoTidy = autoTidyPref(); if (settingsShown()) renderImeSection(); });
const fuzzyBoxes = [...document.querySelectorAll<HTMLInputElement>("#imeFuzzyField input[data-fuzzy]")];
function renderImeSection(): void {
  // 用系统输入法时（v2.3.58，user 2026-10-23「然后系统输入法的时候其他选项能隐藏吗」）：只对内置输入法有用的（说明 / 方案 / 模糊音 / 字形 / 软键盘）藏起来；
  //   引号样式两边都用（内置输入法 / 系统输入法自动规整 / 规整标点）留着；自动规整的总开关只在这时露
  imeBuiltinOptions.hidden = !ime.enabled; imeSystemOptions.hidden = ime.enabled; autoTidyToggle.checked = autoTidyPref();
  imeSchemaSelect.value = imeSchemaPref(); systemImeToggle.checked = !ime.enabled; softKeyboardSelect.value = softKeyboardPref(); keyboardFaceSelect.value = deviceKvGet("keyboardFace") === "builtin" ? "builtin" : "new"; imeScriptSelect.value = imeSimplifiedPref() ? "simp" : "trad"; quoteStyleSelect.value = quoteStylePref();
  const fuzzy = imeFuzzyPref(); for (const box of fuzzyBoxes) box.checked = fuzzy.includes(box.dataset.fuzzy as FuzzyPair);
}
/** 模糊音：勾 / 取消 = 写 synced prefs + 让输入法重编（全量部署，PC 约 0.2 s）。编不成如实报。 */
function applyFuzzy(pairs: FuzzyPair[]): void {
  if (ime.initialized) setStatus(t("ime.fuzzyApplying"));
  void ime.setFuzzy(pairs).then(() => { if (ime.initialized) setStatus(t("ime.fuzzyApplied")); }, () => reportFuzzyError());
}
for (const box of fuzzyBoxes) box.addEventListener("change", () => {
  const pairs = normalizeFuzzy(fuzzyBoxes.filter((b) => b.checked).map((b) => b.dataset.fuzzy));
  prefs.setItem("imeFuzzy", pairs);
  applyFuzzy(pairs);
});
prefs.onChange("imeFuzzy", () => {   // 别的设备改了 → 本机跟上
  const pairs = imeFuzzyPref();
  if (pairs.join() !== ime.fuzzy.join()) applyFuzzy(pairs);
  if (settingsShown()) renderImeSection();
});
quoteStyleSelect.addEventListener("change", () => { const v = quoteStyleSelect.value === "corner" ? "corner" : "curly"; prefs.setItem("quoteStyle", v); applyQuoteStyle(v); });
prefs.onChange("quoteStyle", () => { applyQuoteStyle(quoteStylePref()); if (settingsShown()) renderImeSection(); });
imeScriptSelect.addEventListener("change", () => { const v = imeScriptSelect.value === "simp"; prefs.setItem("imeSimplified", v); void ime.setSimplified(v); });
prefs.onChange("imeSimplified", () => { void ime.setSimplified(imeSimplifiedPref()); if (settingsShown()) renderImeSection(); });
softKeyboardSelect.addEventListener("change", () => {
  const v = softKeyboardSelect.value;
  deviceKvSet("softKeyboard", v === "on" || v === "off" ? v : null);
  kbHiddenBy = null; kbSummoned = false; deviceKvSet("softKeyboardHidden", null);   // 改了设置 = 从头算
  renderImeState();
});
imeSchemaSelect.addEventListener("change", () => {
  const v = imeSchemaSelect.value; if (!isImeSchema(v)) return;
  prefs.setItem("imeSchema", v);
  void ime.setSchema(v).then(() => { renderImeState(); setStatus(t("ime.schemaSwitched", { name: schemaName(v) })); reportFuzzyError(); });
});
prefs.onChange("imeSchema", () => {   // 别的设备改了方案 → 本机跟上
  const v = imeSchemaPref();
  if (ime.schema !== v) void ime.setSchema(v).then(() => { renderImeState(); if (settingsShown()) renderImeSection(); reportFuzzyError(); });
});
systemImeToggle.addEventListener("change", () => { void setImeEnabled(!systemImeToggle.checked).then(renderImeSection); });
$("changePasswordButton").addEventListener("click", () => { void changePasswordFlow(); });
$("resetPasswordButton").addEventListener("click", () => { void resetPasswordFlow(); });
$("lockNowButton").addEventListener("click", () => { void lockCryptoNow(); });
$("forgetRememberedButton").addEventListener("click", () => {
  void forgetRemembered().then(() => setStatus(t("pw.forgotDevice")), (e) => reportError(e));
});
onRememberChange(() => { if (settingsShown()) renderPasswordSection(); });
function renderPasswordSection(): void {
  const until = rememberedUntil();
  $("passwordStatus").textContent = !hasVerifier() ? t("pw.status.none") : !isUnlocked() ? t("pw.status.locked") : until != null ? t("pw.status.remembered", { date: dayText(until) }) : t("pw.status.unlocked");
  $<HTMLButtonElement>("forgetRememberedButton").hidden = until == null;
  $<HTMLButtonElement>("lockNowButton").hidden = !isUnlocked();
  $<HTMLButtonElement>("changePasswordButton").hidden = !hasVerifier();
  $<HTMLButtonElement>("resetPasswordButton").hidden = !hasVerifier();
}

const wipeDeps = {
  setStatus,
  unsyncedCount: async () => { await flushLocalAny(); return (await dirtyDocCount()) + (isDirtyAny() ? 1 : 0); },   // 全库 dirty 标量（不只当前夹）
  beforeWipe: async () => { await flushLocalAny(); await flushCollections(); await leaveProject(); editor.clear(); ime.dispose(); await forgetRemembered(); },   // 记着的密码先删记录；库本身由 factory-reset.ts 删
};
const factoryReset = () => runFactoryReset(wipeDeps);
$("factoryResetButton").addEventListener("click", () => { void factoryReset(); });
initDiagLogUi({ status: (text) => setStatus(text) });   // 2026-09-09 黑匣子：看/复制/分享或下载 .txt/清空（数据源 diag-log）
function renderSettings(): void { renderAuthRow(); renderImeSection(); renderPasswordSection(); renderVoiceConfig(); }

// ── 抽屉按钮 ──
menuButton.addEventListener("click", () => { if (galleryHost.isOpen()) galleryHost.close(); else if (drawer.currentView() !== "closed") drawer.close(); else setSidebar(!sidebarOpen()); });   // 2.0：☰ = 侧栏（书库/设置入口 + 工程内导航）
$("drawerCloseButton").addEventListener("click", () => drawer.close());
$("drawerBackButton").addEventListener("click", () => drawer.open("active"));
$("drawerBackdrop").addEventListener("click", () => drawer.close());
// 「新建…」= 弹出菜单（WeebPaint 图库 ＋ 同形；user 2026-09-04「新建文件夹收到新建里面…新建菜单里面可以加新建加密文件」）
const newDocButton = $("newDocButton");
function openNewMenu(anchor: HTMLElement, currentFolder: () => string, afterNew: () => void): void {
  togglePopupMenu({
    anchor, align: "left",
    items: () => [
      { id: "doc", label: t("ui.newDoc"), icon: "new" },
      { id: "md", label: t("ui.newMdDoc"), icon: "new" },
      { id: "enc", label: t("ui.newEncDoc"), icon: "lock" },
      { id: "project", label: t("project.new"), icon: "new", separatorBefore: true },
      { id: "local", label: t("project.openLocal"), icon: "folder-open" },
      { id: "folder", label: t("ui.newFolder"), icon: "create-folder", separatorBefore: true, hidden: !!currentFolder() },   // 只一层：夹里不再建夹（ADR-0006）
    ],
    onPick: (id) => {
      if (id === "folder") { void drawer.newFolder(); return; }
      if (id === "project") { void newProjectFlow(); return; }
      if (id === "local") { void openLocalProjectFlow(); return; }
      void openNewDraft({ dir: currentFolder(), encrypted: id === "enc", kind: id === "md" ? "md" : "txt" }).then((ok) => { if (ok) afterNew(); });   // 加密稿取消密码 = 什么都没换，书库 / 抽屉留着
    },
  });
}
newDocButton.addEventListener("click", (e) => { e.stopPropagation(); openNewMenu(newDocButton, () => drawer.currentFolder(), () => drawer.close()); });
$("galleryNewBtn").addEventListener("click", (e) => { e.stopPropagation(); openNewMenu($("galleryNewBtn"), () => galleryHost.currentFolder(), () => galleryHost.close()); });
$("openTrashButton").addEventListener("click", () => drawer.open("trash"));
$("settingsButton").addEventListener("click", () => openDrawerSettings());   // 设置入口在抽屉头云图标旁（user 2026-09-04「扳手还是收到 gallery 里面吧…看看 weebpaint 的布局」）
$("emptyTrashButton").addEventListener("click", () => { void drawer.onEmptyTrash(); });
$("reloadButton").addEventListener("click", () => { void (async () => { await flushLocalAny(); await flushCollections(); setStatus(t("st.reloading")); location.reload(); })(); });
// app 快捷键（具名：小窗开着时也挂在小窗的 document 上，v2.3.60）
function onAppKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return;   // 系统输入法组字中的按键归输入法（v2.1.13；检索框 / sheet 里组字按 Esc 不该顺手把侧栏关了）
  if (event.key === "Escape" && !event.defaultPrevented && drawer.currentView() !== "closed") { drawer.close(); return; }
  if (event.key === "Escape" && !event.defaultPrevented && sidebarSettingsShown() && !galleryHost.isOpen()) { hideSidebarSettings(); return; }   // 设置面板里按 Esc = 回到侧栏导航
  if (event.key === "Escape" && !event.defaultPrevented && galleryHost.isOpen()) { galleryHost.close(); return; }
  if (event.key === "Escape" && !event.defaultPrevented && sidebarOpen() && NARROW_MQ.matches) { setSidebar(false); focusWriting(); return; }
  if ((event.ctrlKey || event.metaKey) && (event.key === "s" || event.key === "S")) { event.preventDefault(); void smartSave(); return; }
  // 对话框模式 Alt+T（打字机模式那颗键照搬，user 2026-10-24「你可以编一个」；Alt+P 留给小窗）。认物理键位：Mac 的 Option+T 出的是「†」；内置输入法不碰 Alt 组合
  if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === "KeyT" && pageWritable && !pip?.active) { event.preventDefault(); setAdv(!advOn); return; }   // 小窗里永远是对话框，不切
  // 小窗 Alt+P（和 KudsRocket 统一；user 2026-10-24「快捷键统一」）：开 / 收回
  if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === "KeyP") { event.preventDefault(); void togglePip(); return; }
  // 插公式 Alt+=（Word 的键），公式块再加 Shift。认物理键位，同上
  if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === "Equal" && formulaKeyboardOn() && mdPage?.editing() && writingFocused()) { event.preventDefault(); void insertFormula(event.shiftKey); return; }
  if (project.active() && event.altKey && event.key === "ArrowLeft") { event.preventDefault(); if (project.goBack()) edgeSidebar.render(); }
  if (project.active() && event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown") && !event.shiftKey) { event.preventDefault(); if (event.key === "ArrowUp" ? project.prevPage() : project.nextPage()) edgeSidebar.render(); }   // 上一页 / 下一页（DFS）
}
document.addEventListener("keydown", onAppKeydown);

// ── 回来（登录后 / 回线 / 解锁）时没传的稿：分三种（家族规则书 §1 第 15 条，11-03 夜改写；工单 D4；分法和理由见 src/cloud-return.ts）──
//   历史：v2.3.35 登录后静默 pushAll → v2.3.52（10-21）「问一次 → pushAll」→ v3.0.11（10-26）只问「去处理」、零 pushAll。现在：
//   (b) 传过的脏稿（写作 app：心跳保存 = 同意传）→ 直接续传，不问；(a) 从没传过的（float）→ 问一次「有 N 份只在这台设备，现在传上去？」，点了才传；
//   库的 pushAll 不分种类：有 (a) 时 (b) 跟着 (a) 的答案走，面上两样都说真话；「稍后」= 都不推、进书库「要处理的」。一页只问一次。
//   开着的那篇照旧在前面经 pushNowAny 推（正常 save 路径）；库的离线补推队列（登录着存的、推过没落地的新稿）在前面 drainOfflineQueue 排空。
//   pushAll 全 app 只有下面一处（push-consent 守卫核）：If-Match 守着，撞上别的设备改过的 / 云端同名的留在本机、不弹面、不覆盖——带名单给「去处理」，绝不替人选边。
let askedNeverUploaded = false;   // 这一页问过「只在这台设备」那一句（答什么都算）
let offeredAttention = false;     // 这一页给过「没传成的去处理」那张面
let returnRun: Promise<void> | null = null;
function offerPushLocalOnly(): Promise<void> { return (returnRun ??= settleReturn().finally(() => { returnRun = null; })); }
async function settleReturn(): Promise<void> {
  if (!auth.isSignedIn() || !cloudOnline() || gate.locked()) return;   // 闸门罩着：放行后 catchUp（= resumeSync）会再来
  // 开着的那篇归心跳：先推它，再数（CatsUp 同形）。登录后那条路的 pushNowAny 可能跑在「离线继续」还没放开的时候（推不出去），不先推这里就会把它数进「只在这台设备」，
  //   面说「稍后」它却被心跳推上去 = 面说了假话（e2e「回来 · 现在传」抓到）。只推 pending（编辑器 / 书各自的「不脏不推」门）。
  await pushNowAny().catch((e) => reportError(e, "log"));
  const dirty = await dirtyDocCount().catch((e) => { reportError(e, "log"); return 0; });
  if (dirty <= 0) return;
  let never: string[];
  try { never = await neverUploadedDocs(); } catch (e) { reportError(e, "log"); return; }
  const plan = planReturn(dirty, never.length, askedNeverUploaded);
  diagNote("sync", `back with unsynced: ${JSON.stringify(plan)}`);
  if (plan.kind === "none" || plan.kind === "hold") return;
  if (plan.kind === "ask") {
    if (isSheetOpen() || isBusyActive() || gateIsUp()) { diagNote("sync", "never-uploaded: sheet / busy / gate face open → ask later"); return; }   // 别盖住冲突面；下次回线 / 解锁再问（v3.0.21：锁屏位上有面也算，否则这张会被它盖住，施工单第 6 条）
    askedNeverUploaded = true;
    const msg = (plan.others > 0 ? t("pushAll.askAlso", { m: String(plan.others) }) + "\n\n" : "") + t("pushAll.askNote");
    let go = false;
    try { go = await openConfirmSheet(t("pushAll.askOnly", { n: String(plan.neverUploaded) }), msg, { okLabel: t("pushAll.now"), cancelLabel: t("pushAll.later") }); }
    catch (e) { askedNeverUploaded = false; reportError(e, "log"); return; }   // 和别的 sheet 撞了 → 这次没问成，下次再问
    diagNote("sync", `never-uploaded ask → ${go ? "now" : "later"}`);
    if (!go) { setStatus(t("pushAll.inList", { n: String(dirty) })); return; }   // 稍后 = 什么都不推，书库「要处理的」里看得见
    if (!auth.isSignedIn() || !cloudOnline()) return;   // 问的时候断了 / 登出了：下次回来再说
  }
  const r = await requireStore().files.dirty.pushAll().catch((e) => { reportError(e, "warning"); return null; });
  const left = await dirtyDocCount().catch(() => dirty);
  diagNote("sync", `push all (${plan.kind}): pushed=${r?.pushed ?? "-"} failed=${r ? r.failures.map((f) => f.reason).join(",") || "0" : "-"} left=${left}`);
  galleryHost.refresh(); setState(stateAny());
  const after = afterPushAll(r, left);
  if (after.kind === "done") { if (plan.kind === "ask") setStatus(t("pushAll.allDone", { n: String(after.pushed) })); return; }
  if (after.kind === "retryLater") { setStatus(t("pushAll.retryLater", { n: String(after.left) })); return; }
  const names = after.names.slice(0, 3).map((x) => parseDocName(x).stem).join("、");
  if (offeredAttention || isSheetOpen() || isBusyActive() || gateIsUp()) { setStatus(t("pushAll.inList", { n: String(after.left) })); return; }   // v3.0.21：锁屏位上有面也不弹（会被盖住；施工单第 6 条）
  offeredAttention = true;
  const go = await openConfirmSheet(t("pushAll.partialTitle", { n: String(after.left) }),
    t("pushAll.partialMsg", { pushed: String(after.pushed), names: names ? t("pushAll.partialNames", { names: after.names.length > 3 ? names + " …" : names }) : "" }),
    { okLabel: t("pushAll.ok"), cancelLabel: t("pushAll.later") }).catch((e) => { reportError(e, "log"); return false; });
  if (go) await galleryHost.openAttention();
}
// ── 闲置锁屏 / 前台复查 / 隐藏推送 ──
//   顺序（v2.3.35，2026-10-16；10-08 handoff 第 3 节）：**先快进、再推**。这台干净而别的设备改过 → 静默接云端新版；脏 → 库的快进是空操作、推送撞 412 才弹面。
//   以前反过来（先推再快进）+ 推送不看脏，干净的这台也把旧版推一遍 → 412 → 弹「本地覆盖云端」= user 2026-10-16「挂机之后还是有…bug」。
async function resumeSync(): Promise<void> {
  if (!auth.isSignedIn()) return;
  setStatus(t("st.syncing"));
  await refreshIfCleanAny();   // 干净快进在前
  await pushNowAny();          // 只推 pending（编辑器 / 书各自的「不脏不推」门）
  await requireStore().files.drainOfflineQueue().catch((e) => reportError(e, "log"));
  await reconcileCollections();
  drawer.subscribe();   // 2026-09-09 审计 #8：refresh 只重画缓存帧，回线/复查要重拉
  setState(stateAny());
  void offerPushLocalOnly();   // 2026-09-26：开着的推完再问库还有谁没推（顺序保证开着的那篇不会被推两遍）。2026-11-03 不等人答（工单 D3 核 F-182）：这条路是闸门的「正在同步」，等人 = 条一直亮着、词库偏好也对不齐
}
onLockChange((unlocked) => { if (unlocked) syncImeMemoryOnly(); else void encDict.onLocked(); });   // 锁定 = 灌进内存层的词立刻丢（2026-11-03，D3）
onLockChange((unlocked) => { if (unlocked) void offerPushLocalOnly(); });   // v2.3.52：也走「回来」那条路（D4 起：传过的续传、从没传过的问一次）   // 2026-09-26：解锁 = 加密文件的推送第一次有钥匙；登录 / 回前台那两下如果当时锁着都推不动（库 locked 算失败留 dirty）
// ── 闸门：网盘掉登录 / 没网（家族设计稿 ai-docs/20261103-cloud-gate-design.md；状态机 src/cloud-gate.ts，界面 src/cloud-gate-ui.ts）──
let homeKnown = false;   // 这台设备的 MSAL 里有账号 = 有家。从 initAuth / onAuthChanged 来，不新增存储（账号本来就在 MSAL 缓存里）
let hiddenAt = 0;        // 这次藏到后台的时刻（0 = 没藏）：判「醒来 + 离开多久」
let _bootDocReady: () => void = () => {};
const bootDocReady = new Promise<void>((r) => { _bootDocReady = r; });   // 开机：稿摆好了才问云端（不然 refreshIfClean 没东西可问，直接放行）
const gateTune = { offlineRetryMs: OFFLINE_RETRY_MS };   // 探针调（__xhw.gateTune）；不是偏好
const gate = createCloudGate({
  ui: createGateUi({ dirtyCount: dirtyDocCount, openList: () => { void galleryHost.openAttention(); }, afterRelease: () => { if (!gate.locked()) recoverEditorFocus(); } }),
  hasHome: () => homeKnown,
  signedIn: () => auth.isSignedIn(),
  renew: async () => {
    if (document.readyState !== "complete") await new Promise((r) => window.addEventListener("load", r, { once: true }));   // 库自己的探测也等 load：load 之前开续签的隐藏 iframe 会吊住 load（库 auth.js 注释）
    return auth.retrySilentSignIn();
  },
  check: async () => {
    await bootDocReady;
    const s = await refreshIfCleanAny();
    if (s && s !== "dirty-skip" && s !== "offline") return s;
    // 这一下库没真去问云端（没开稿 / 稿锁着 / 刚改了字）：另问一次，不然云端挂了也会放行（库的探针，「不知道」绝不当没有）
    return (await requireStore().collectionPeek(COLLECTIONS.appState)) === "unknown" ? "cloud-error" : "asked";
  },
  catchUp: resumeSync,
  signIn: () => onSignIn({ later: true }),
  reachable: cloudReachable,   // 「离线继续」之后：续签成了还要真问云端一次（不经库）才放开离线（设计稿 §3，11-04）
  pageVisible: () => document.visibilityState !== "hidden",
  offlineRetryMs: () => gateTune.offlineRetryMs,
  note: (line) => diagNote("gate", line),
});
attachGate(gate);
onUserOfflineChange(() => { renderCloudButton(); renderSaveButton(); });

const idle = initIdleGate({
  overlay: $("idleOverlay"),
  onIdle: () => { closePipIfOpen(); boards?.rest(); if (auth.isSignedIn()) { void pushNowAny(); void pushUserDict(); rememberLastActive(); } else void flushLocalAny(); },   // 闲置锁屏先收回小窗：加密稿的明文不留在置顶窗里（设计稿 §3）
  onResume: async () => { hiddenAt = 0; await gate.wake(true); if (!gate.locked() && cloudOnline()) await resumeSync(); },   // 闲置锁屏醒来 = 离开得久：先罩住核一遍（核不上 = 闸，不走后面那轮）
  focusEditor: () => focusWriting(),
});
// ── Quest：放下手柄时系统键盘焦点会跑去别的 app（空格在 VRChat 里跳起来）——拦不住，能做的 = 焦点回来 / 页内任意处敲键时
//   静默回到编辑器，第一击不丢（user 2026-09-04）。「键盘不在本页」提示条 + 压暗同日撤：光标失踪本身看得见，没有煤气灯疑惑。
function modalOpen(): boolean { return gate.locked() || !!document.querySelector('[role="dialog"]:not(.hidden)') || !!currentPopupMenu() || drawer.currentView() !== "closed" || idle.isShown(); }
function recoverEditorFocus(): boolean {
  const a = document.activeElement;
  if (a && a !== document.body && a !== document.documentElement) return writingFocused();
  if (modalOpen() || !canEditNow()) return false;
  focusWriting();
  return writingFocused();
}
window.addEventListener("focus", () => { recoverEditorFocus(); });
document.addEventListener("keydown", (event: KeyboardEvent) => {
  if (event.defaultPrevented || (event.target !== document.body && event.target !== document.documentElement)) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key.length !== 1 && event.key !== "Backspace" && event.key !== "Enter") return;
  if (!recoverEditorFocus()) return;
  const f = input.focused();
  if (f) void input.routeHardwareKey(f, event);   // 这一击不丢：直接走输入法的路（放行键的默认动作会落进刚拿到焦点的那个框）
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") hiddenAt ||= Date.now();
  if (document.visibilityState === "hidden") { boards?.rest(); void flushLocalAny().then(() => { if (auth.isSignedIn()) return pushNowAny(); }); void pushUserDict(); void encDict.sealNow(false).then(() => flushCollections()); }
});
// #60-C 同款（2026-09-09，对账 WeebPaint v0.14.4）：只在 persisted=false（页面真在销毁）时写。persisted=true = 要进 bfcache：WebKit 上 pagehide 里起的
//   IDB 写永远 commit 不了，只会把锁冻在旧页里、让 redirect 回来的新页全挂（WeebPaint ai-docs/20260909-bfcache-idb-lock-daily-reauth-analysis.md）；
//   store 0.12.1 起也会把这种写直接弃掉。要落盘的必须在导航之前写完（onSignIn 已 await flush）。
window.addEventListener("pagehide", (e: PageTransitionEvent) => { if (!e.persisted) { void flushLocalAny(); void flushCollections(); } });
window.addEventListener("pageshow", (e: PageTransitionEvent) => { if (e.persisted) { hiddenAt = 0; void gate.wake(true); } });   // 从往返缓存恢复 = 醒来（家族设计稿 cloud-gate §2）
window.addEventListener("online", () => {
  renderCloudButton(); renderSaveButton();
  if (gate.netBack()) return;   // 选了离线 / 闸着：闸门接手（续签 → 补 → 条收掉）
  if (auth.isSignedIn()) { setStatus(t("st.online")); drawer.subscribe(); void resumeSync(); }
  else void auth.retrySilentSignIn().then((ok) => diagNote("auth", `retrySilentSignIn on online → ${String(ok)}`)).catch((e) => reportError(e, "log"));   // 2026-09-09 审计 #3：登出态回线也试一次静默补登（store 0.12.1 有 60s 闩，不会风暴）
});
window.addEventListener("offline", () => { renderCloudButton(); renderSaveButton(); gate.netLost(); });
setInterval(() => { if (document.visibilityState === "visible" && !idle.isShown()) { void refreshIfCleanAny(); if (drawer.currentView() === "active") drawer.subscribe(); } }, FOREGROUND_POLL_MS);

// ── standalone 标记：贴边件地板（styles.css --top-floor / --bottom-floor）按它切换；display-mode 媒体查询 + iOS 的 navigator.standalone 双保险 ──
{
  const mq = matchMedia("(display-mode: standalone), (display-mode: fullscreen)");
  const apply = () => document.documentElement.toggleAttribute("data-standalone", mq.matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
  apply(); mq.addEventListener?.("change", apply);
}
// ── PWA 壳 ──
const updateToast = $("updateToast");
// 2026-09-09（审计 #5，对账 WeebPaint v0.13.1）：SW 更新提示与 reload 等 boot 期 auth 初始化落地（封顶 8s）——redirect 回程 handleRedirectPromise
//   正在用 URL 里的 code 换 token 时 reload = code 丢失 → 回来只剩「有缓存账号但没登上」的假离线。
let _authBootResolve: () => void = () => {};
const authBootP = new Promise<void>((r) => { _authBootResolve = r; });
const authBootSettled = () => holdUntilSettled(authBootP, 8000);
const shell = initPwaShell({
  onUpdateAvailable: () => { void authBootSettled().then((how) => { diagNote("sw", `update available → toast (auth boot ${how})`); updateToast.classList.remove("hidden"); }); },
  onForeground: () => {
    if (idle.isShown()) return;
    const away = hiddenAt ? Date.now() - hiddenAt : -1;
    hiddenAt = 0;
    if (away >= 0 && homeKnown) {   // 醒来 + 有家 = 闸门那条路（§2）。离开不久不罩：写作 app 切个标签回来不吃字（和闲置锁屏同一个 2 分钟）；核不上才弹闸
      void gate.wake(away >= IDLE_OVERLAY_MS);
      drawer.subscribe(); void reconcileCollections().then(() => drawer.refresh());
      return;
    }
    if (!auth.isSignedIn() && cloudOnline()) void auth.retrySilentSignIn().catch((e) => reportError(e, "log"));   // 2026-09-09 审计 #3：登出态回前台也试一次静默补登（store 闩住不风暴）
    void refreshIfCleanAny(); drawer.subscribe(); void reconcileCollections().then(() => drawer.refresh());
  },
  onBeforeReload: async () => { const how = await authBootSettled(); diagNote("sw", `reload requested (auth boot ${how})`); await flushLocalAny(); await flushCollections(); },
});
$("updateReloadButton").addEventListener("click", () => { void shell.reload(); });
$("updateDismissButton").addEventListener("click", () => updateToast.classList.add("hidden"));
if (shell.isDevRoute) for (const id of VERSION_TAGS) $(id).textContent += " · dev";

// ── boot ──
async function boot(): Promise<void> {
  await initCollections();
  // 这台设备记着密码 → 先和 verifier 比、对了就解锁（要在开上次那篇之前，不然加密稿先开成锁卡）。没记 = 一次 IDB 读；记着 = 多一次 PBKDF2。
  const restored = await restoreRemembered().catch((e) => { reportError(e, "log"); return "none" as const; });
  diagNote("crypto", `remembered password on boot: ${restored}`);
  if (restored === "stale") setStatus(t("pw.rememberedStale"));
  applyEditorChars(editorCharsPref());
  applyEditorFont(editorFontPref());
  applyPaperStyle(paperStylePref()); applyRowAlign();
  applyWordCount(wordCountPref());
  applyFontScale(fontScalePref());
  applyQuoteStyle(quoteStylePref()); input.autoTidy = autoTidyPref();
  // 输入法默认开（2026-09-03）。v2.1.24：初始化**不挡启动**——先开文档；RIME 后端一创建就接管，加载期间打的字排队等它（ime.ts initialize 注释）。
  //   就绪后：状态行刷新、拉用户词库、然后在空闲片里预热一次（首键比后续键慢 6 倍，量于 tmp/round0929/probe-first-key.mjs；预热不设强制 timeout，家规「启动速度优先」）。
  if (deviceKvGet("imeEnabled") !== "0") {
    ime.simplified = imeSimplifiedPref(); ime.fuzzy = imeFuzzyPref(); ime.enabled = true;
    void ime.initialize(imeSchemaPref()).then(async () => {
      if (deviceKvGet("imeEnabled") === "0") ime.enabled = false;
      if (ime.initializeError) setStatus(t("ime.fallback", { e: ime.initializeError }), { error: true });
      else reportFuzzyError();
      renderImeState();
      syncImeMemoryOnly();   // 开着加密稿时输入法才起来：这时才灌得进加密词库
      await pullUserDict();
      const idle = (fn: () => void) => (typeof requestIdleCallback === "function" ? requestIdleCallback(() => fn()) : setTimeout(fn, 1));
      idle(() => { void ime.warmUp(); imeDock.warmUp(); });
    });
  }
  renderImeState();
  drawer.subscribe();

  // auth（后台探测，不挡首帧）
  auth.onAuthChanged((st) => {
    diagNote("auth", `changed signedIn=${String(st.signedIn)} reason=${String(st.reason ?? "?")}`);
    renderAuthRow(); renderTopbar(); drawer.subscribe();
    if (st.signedIn) homeKnown = true; else if (st.reason === "signOut") homeKnown = false;
    gate.authChanged(st.signedIn, st.reason as string | undefined);
    renderCloudButton();
    if (st.signedIn) void afterSignIn();
    else if (st.reason === "expired") setStatus(t("auth.expired"), { error: true });   // 2026-09-09 审计 #3：过期 ≠ 主动退出，明说
  });   // 登录态变了 → 列表重订（否则停在登录前的本地帧）
  void auth.initAuth().then((st) => {
    renderAuthRow();
    homeKnown = st.signedIn || !!(st as { probing?: boolean }).probing;
    diagNote("auth", `init: signedIn=${String(st.signedIn)} probing=${String(!!(st as { probing?: boolean }).probing)} home=${String(homeKnown)}`);
    void gate.boot();   // 没有家 = 什么都不发生（家族设计稿 cloud-gate §2）；不等它，下面照常开稿（本机那份摆在罩底下）
    if (st.signedIn) void afterSignIn();
  }).catch((e) => reportError(e, "warning")).finally(() => _authBootResolve());

  // 续写：本机上次打开的稿 → 打不开（改名/进回收站/本地无缓存且云端不可达）→ **新稿**（user 2026-09-10「上次的书打不开、找不到的时候，应该是进 new document 而不是顺序打开下一本」）；
  //   本机没有上次记录（新设备）→ 最新一篇 → 否则新稿。
  const last = editor.lastOpenName();
  if (last) {
    const opened = await openAny(last);   // 失败时 openAny 已退到新稿
    if (!opened) { if (!editor.state.pendingDate) await openNewDraft(); setStatus(t("st.lastOpenFailed", { name: parseDocName(last).stem }), { error: true }); }
  } else {
    await Promise.race([drawer.firstFrame(), new Promise((r) => setTimeout(r, 3000))]);   // 等列表首帧（最多 3s），不再死等 1.5s 后开空新稿
    const first = drawer.items()[0]?.name ?? null;
    if (first) await openAny(first); else await openNewDraft();
  }
  booted = true;
  _bootDocReady();
  if (new URLSearchParams(location.search).has("reset")) { setStatus(t("settings.forceUpdated", { v: APP_VERSION })); try { history.replaceState(null, "", location.pathname + location.hash); } catch { /* ignore */ } }   // 强制更新回执
  renderLockCard(); renderMicVisibility();
  renderTopbar();
  setState(stateAny());
  // 场景恢复（对齐 WeebPaint：从书库出、回来就在书库）：稿照常恢复在底下，书库叠上去；不在书库才把焦点给纸面。
  if (galleryHost.wasInGallery()) await galleryHost.open(); else if (!gate.locked()) focusWriting();   // 闸门罩着 = 焦点放行时再还（cloud-gate-ui afterRelease）
}
// 2026-09-09（审计 #3，「各种不刷新」头号嫌疑）：以前整函数一次性守卫——凭证过期后再次静默登录时什么都不做：不对齐 collections、
//   不排空离线队列、不快进当前稿、列表不重拉。现在每次登录都跑同步四件；只有「冷启动切到远端 lastActive」保持一次性（会切当前稿，
//   会话中途再登录不该跳）。并发合并：同一时刻只跑一份（boot 时 onAuthChanged 与 initAuth.then 会双触发）。
let bootLastActiveHandled = false;
let afterSignInInFlight: Promise<void> | null = null;
function afterSignIn(): Promise<void> {
  if (afterSignInInFlight) return afterSignInInFlight;
  afterSignInInFlight = (async () => {
    try {
      diagNote("auth", "afterSignIn: reconcile collections + user dict + refresh open doc + push pending + drain offline queue + push all dirty");
      await reconcileCollections();
      await pullUserDict();
      await refreshIfCleanAny();   // v2.3.35：先快进（登录前开的稿在这里重捕云端 base——store 0.16.2 的 refresh in-sync markSeen），再推
      await pushNowAny().catch((e) => reportError(e, "log"));   // 2026-09-26：登录那一下把开着的推上去（登出态写的书一直「未同步」）；v2.3.35 起只推 pending
      void requireStore().files.drainOfflineQueue().catch((e) => reportError(e, "log")).then(() => offerPushLocalOnly());   // 大文件慢网不阻塞后面的 lastActive / 快进；pushAll 排在队列回放之后
      if (!bootLastActiveHandled) {
        bootLastActiveHandled = true;
        // 冷启动尊重远端 lastActive（别的设备最后写的那篇）；本机正在打字/加密锁定的不切。
        // 两种身份都走 openAny（2026-09-10 黑匣子：远端指针是工程名时曾塞给 txt 编辑器 → readDoc 护栏抛 → 每次开工程一条 warning 横幅）
        // 开机那一篇读完再比（v3.0.18：读的时候「开着的是谁」还是空的——不等就会把同一篇再开一次，顶掉开机那次，开机以为「上次那篇打不开」去开新稿）。
        //   不 await：开机开稿要是抛了，bootDocReady 永远不来，别把这一轮登录（和以后每一轮）卡在这里。
        void bootDocReady.then(async () => {
          const remote = appState.getItem<{ name?: string }>("lastActive");
          if (remote?.name && remote.name !== activeName() && !isDirtyAny() && !editor.state.pendingDate) {
            const known = drawer.findByName(remote.name);
            if (known && !known.encrypted) await openAny(remote.name);   // 换稿 = open() 自带新鲜度门，不用再快进一次
          }
        }).catch((e) => reportError(e, "warning"));
      }
      drawer.subscribe();   // 重拉（drawer.refresh 只重画缓存帧——审计 #8）
    } catch (e) { reportError(e, "warning"); }
  })().finally(() => { afterSignInInFlight = null; });
  return afterSignInInFlight;
}

window.addEventListener("error", (event) => { reportError(new Error(`[window] ${(event.message || "").slice(0, 160)}`)); });
// CSP（index.html 的 meta，2026-10-17）拦下的东西进黑匣子：真机上某个功能突然不灵时，先看这里是不是策略挡了它。
document.addEventListener("securitypolicyviolation", (e) => { diagNote("csp", `blocked ${e.effectiveDirective} ${originOnly(String(e.blockedURI))} (${e.sourceFile ? e.sourceFile.split("/").pop() : "?"}:${e.lineNumber})`); console.warn("[csp] blocked", e.effectiveDirective, e.blockedURI); });   // v3.0.21：被拦的东西只记来源（协议 + 主机），不记整条地址（统筹重审裁定二）
window.addEventListener("unhandledrejection", (event) => {
  const err = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
  reportError(err, err.message === "Not signed in" ? "log" : "error");   // 未登录 = 正常态（库后台云动作的 getToken 抛），只记日志
});

void boot();

// 供 boot smoke / 调试台探针（非 API）
(window as unknown as { __xhw?: unknown }).__xhw = { gateTune, focusWriting, encDict, rimeEncDict, encContainer: ENC_CONTAINER, exportSheet: exportSheetFlow, importDropped: importDroppedFiles, gate, cloudOnline, newProject: newProjectFlow, liftDraft: () => liftDraftToBook(), looksEncrypted: (b: Blob | Uint8Array) => appEncryption.looksEncryptedContainer(b), version: APP_VERSION, fontReady, setExportFont, exportFontPref, editorFontPref, setPartCover, partCoverOf, setExportEmbed, exportEmbedPref, editor, drawer, project, reference: refHost, sidebar: edgeSidebar, setSidebar, sidebarOpen, openAny, copyPage: copyCurrentPage, exportLongImage: renderLongImageFiles, exportPdf: renderPdfFile, exportTxt: renderTxtFile, renderPageKin, openLocalBook: openLocalHome, exportBranchFlow, store: requireStore, hasVerifier, parseDocName, choice: openChoiceSheet, confirm: openConfirmSheet, asr, models: MODELS, factoryReset, changePassword: changePasswordFlow, verifyDocPassword, forgetFilePassword, deleteFolder, snapshotFolders, ime, setImeEnabled, voiceBackspace: deleteBeforeCaret, lockNow: lockCryptoNow, isUnlocked, remember: { until: rememberedUntil, forget: forgetRemembered }, smartSave, idle, resumeSync, setPassword: setCurrentPassword, newDraft: openNewDraft, pressKey: (key: string) => input.press(key), setVoiceMode: (on: boolean) => { voiceMode = on; renderMicVisibility(); }, recoverEditorFocus, followCaret, pip: () => pip, shieldDocument, formula: { enable: (on: boolean) => mdPage?.enableFormula(on), desk: () => mdPage?.formula() ?? null } };
