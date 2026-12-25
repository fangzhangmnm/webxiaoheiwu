// 编辑器控制器：textarea ↔ 当前稿（docs 层）。created 2026-09-03 by Claude Fable 5.1
//   · 文件名 = 管理句柄不是标题（ADR-0007，2026-09-04）：编辑器里没有标题框；文件名住顶栏，改名走 sheet → renameTo（显式、不防抖）。
//     新稿没给名 → 物化时 `yyyymmdd-hex4`；加密稿一律日期码（藏标题）；明文稿转加密 → 封完自动改日期码（失败响亮，不静默）。
// 人类钉死的行为（docs/20260524-editor-ux.md + sync-design.md）：
//   · 200ms 本地落盘；15s 防抖 + 30s 心跳推云；推后下次计时只在下一次击键才起（无后台轮询）。
//   · 状态文案稳定不跳（未同步 / 正在同步… / 已保存 HH:MM:SS），不做倒计时。
//   · 只读 = 不用 readOnly 属性（Chromium 会藏光标）：beforeinput/paste/cut/drop preventDefault。
//   · 打开落在开头（moveCaretToStart）。
//   · 加密稿：locked 时编辑区空白 + 禁输入；解锁循环在 busy 外；错密码不碰文件（库 seal 保证）。
//   · 新稿惰性物化：没内容前不建文件（v1 的「自动空稿清理」由此消失）。
import { LOCAL_SAVE_DEBOUNCE_MS, PUSH_DEBOUNCE_MS, PUSH_HEARTBEAT_MS, RELOAD_RETRY_MS } from "./config.ts";
import { formatDate, parseDocName, splitDocPath, sanitizeTitle, splitTypedKind, docKind, textKind, type TextDocKind } from "./doc-model.ts";
import { readDoc, saveDoc, createDoc, renameDoc, convertDoc, type RenameResult, pullDocIfClean, setActiveDoc, encryptDoc, decryptDoc, rekeyDoc, moveDoc } from "./docs.ts";
import { isUnlocked, onLockChange, renameFilePassword, forgetFilePassword, fileUsesOtherPassword, currentPassword } from "./crypto-state.ts";
import { deviceKvGet, deviceKvGetJson, deviceKvSet } from "./device-kv.ts";
import { reportError } from "./error-badge.ts";
import { rescueText } from "./rescue.ts";
import { note as diagNote } from "./diag-log.ts";
import { cloudOnline } from "./cloud-gate.ts";
import { t } from "./i18n/index.ts";

export interface StatusOpts { error?: boolean; unsynced?: boolean }
export type SyncKind = "none" | "locked" | "unavailable" | "encryptPending" | "local" | "offline" | "unsynced" | "clean";
export interface EditorDeps {
  editor: HTMLTextAreaElement;
  /** 纸的滚动容器（main.surface；v2.1.26 一张纸模型：正文框自己不滚，打开落在开头 = 纸滚回顶）。 */
  /** 纸在哪滚：只用 scrollTop（换页回到开头 / 重载放回原位）。平时 = main.surface，小窗开着 = 小窗的 body（v2.3.60，app.ts paperScroll）。 */
  sheet: { scrollTop: number };
  /** 编辑框里的字被整个换过了（换稿、重载、锁上）。所见即所得靠它知道要整篇重取，不靠比字：两篇都是空的也算换过。 */
  onTextLoaded?: () => void;
  /** 焦点还给正在写的地方。不给 = 编辑框自己。 */
  focusText?: () => void;
  setStatus: (text: string, opts?: StatusOpts) => void;   // 瞬时事件 → toast
  setState: (text: string, opts?: StatusOpts) => void;    // 粘性稿态 → 顶栏（空 = 留白）
  isSignedIn: () => boolean;
  /** 当前稿变了（身份/加密态/只读态）→ 抽屉/顶栏重画。 */
  onDocChanged: () => void;
  /** 解锁循环（busy 外）；返回是否已解锁。 */
  ensureUnlocked: () => Promise<boolean>;
  /** 「这篇稿用的不是当前密码」循环（app 注入：弹框 + verifyDocPassword）。 */
  ensureFileUnlocked: (name: string) => Promise<boolean>;
  /** 切稿/新建/清空前（语音会话必须先中止——转写结果不能落进别的稿）。 */
  onBeforeLoad?: () => void;
  /** 云端新版正在换掉本地这一篇（干净快进）：true = 开始，false = 新版已载入 / 没换成。app 据此升 / 收整屏等待
   *  （user 2026-09-29「wxhw 要不要快进的时候就 waiting，这样稳一点。写书本来就没有画画那么短平快」）。 */
  onReplacing?: (on: boolean) => void;
  /** 编辑框现在归不归文本稿管（v3.0.19 第三层：app 注入 `() => !project.active()`）。为假时保存不写、报错——书开着时这里的保存一个字节都不落。 */
  ownsTextarea?: () => boolean;
  /** 离开这一篇时，没存上的字存不进去、另存一份也没成（v3.0.19，user 2026-11-10「同意，挽留，加出口，这时候应该有导出对吧」）：
   *  app 弹面问人。"go" = 人导出了 / 说丢掉，可以走；"stay" = 留在这一篇；"not-asked" = 现在弹不了面（别的面 / 遮罩开着），按留下算。没给 = 一律留下（v3.0.18）。 */
  onCannotKeep?: (o: { name: string; text: string; error: string }) => Promise<"go" | "stay" | "not-asked">;
}

const KV_LAST_OPEN = "last-open";

export interface EditorState {
  name: string | null;          // 已物化的身份；新稿未物化时 null（看 pendingDate）
  pendingDate: string | null;   // 新稿：物化时用的日期前缀
  pendingDir: string;           // 新稿：物化落在哪个夹（"" = 根；ADR-0006 多文件夹）
  pendingTitle: string | null;  // 新稿：用户在物化前显式给的文件名（顶栏改名）；null → 物化时日期码
  pendingKind: TextDocKind;     // 新稿：物化成哪一种（.txt / .md，v4.0.3）；已物化的看身份的后缀（kind()）
  encrypted: boolean;
  locked: boolean;              // 加密且未解锁（编辑区空白）
  readOnly: boolean;            // per-device 只读保护
  unavailable: boolean;         // 本地无且云端不可达
}

export function createEditor(d: EditorDeps) {
  const st: EditorState = { name: null, pendingDate: null, pendingDir: "", pendingTitle: null, pendingKind: "txt", encrypted: false, locked: false, readOnly: false, unavailable: true };   // boot 前不可打字（open/newDoc 才放行）
  let savedText = "";      // 最近一次落盘的正文（判 dirty）
  let localTimer: ReturnType<typeof setTimeout> | null = null;
  let pushTimer: ReturnType<typeof setTimeout> | null = null;
  let firstDirtyAt = 0;
  let pushPending = false;     // 有落盘但未推的字节
  let loadGen = 0;             // open 竞态守卫
  let refreshInFlight = false;

  const fmtTime = (ts: number) => new Date(ts).toLocaleTimeString("zh-CN", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });

  function moveCaretToStart(): void {
    try { d.editor.selectionStart = 0; d.editor.selectionEnd = 0; } catch { /* some inputs reject */ }
    d.sheet.scrollTop = 0;
  }
  function applyGuards(): void {
    if (parked) return;
    const blocked = !canEdit();   // 锁 / 只读 / 不可用 / 世界线守卫 / 没有身份 / 换稿途中（v3.0.18：换稿冻结也是真 readOnly）
    d.editor.classList.toggle("locked", blocked);
    d.editor.readOnly = blocked;   // 锁/只读 = 真 readOnly：敲进去的字不再被悄悄吞掉（user 2026-09-04「没解锁密码导致的煤气灯」；根治=0.3 懒空白稿）
  }
  // zen（user 2026-09-04）：干净态 / 锁态留白；「未同步 / 本地稿」交给顶栏 smart save 图标（syncKind），只剩「不可用 / 加密未成」出字。
  function statusForDoc(): string {
    if (st.locked) return "";
    if (encryptPending) return t("st.encryptPendingHint");
    if (st.unavailable) return t("st.unavailable");
    return "";
  }
  /** 顶栏 smart save 钮的状态源（user 2026-09-04「为什么没有 smart save button，触屏的时候没法按 ctrl s」）。 */
  function syncKind(): SyncKind {
    if (!st.name && !st.pendingDate) return "none";
    if (st.locked) return "locked";
    if (st.unavailable) return "unavailable";
    if (encryptPending) return "encryptPending";
    if (!d.isSignedIn()) return "local";
    const dirty = pushPending || !!localTimer;
    return dirty ? (isOffline() ? "offline" : "unsynced") : "clean";
  }
  let parked = false;   // 2.0：工程模式接管 textarea 时 txt 编辑器静默（不收 input、不写盘、不改 readOnly）
  // 世界线守卫（2026-09-29，test/e2e-sync/ 两台设备端到端测试抓到的三条丢字路径；说明见 rescue.ts）：
  //   worldReplaced = 本地字节刚被云端那一版换掉（冲突面选了云端），编辑器里还是旧世界 → 旧世界**绝不再写回原名**，persist 链外整体重载；
  //   replacing     = 库正在用云端新版覆盖本地（干净快进下载中）→ 冻结输入，别让字打进一个马上被换掉的世界。
  let worldReplaced = false, replacing = false;
  let reloadAfterPersist: string | null = null;   // 重载不能在 persist 链里做：open → flushLocal 会等保存链 = 等自己（2026-09-29 之前就是这么死锁的：选了「云端覆盖本地」之后保存链永远卡住，之后打的字再也不落盘）
  // 换稿（v3.0.18，2026-11-10，Claude Opus 5.5；设计稿 = 家族根 ai-docs/20261110-design-wxhw-open-swap-fix.md，毛病 = ai-docs/20261110-audit-cross-write-on-open.md）：
  //   以前 open() 先换 st.name、await readDoc 之后才换编辑框里的字，中间敲的字让「旧稿的字 + 新稿的名字」落盘、推上网盘 = 新稿原文没了（真 app 复现，正式版也有）。三条不变量：
  //   甲：st.name 和编辑框里的字只在 show()（以及只换名字的 renameIdentity / 放下身份的 releaseIdentity）里一起换，中间没有 await。
  //   乙：离开一篇之前，它的保存全部做完（在飞的、排着的、定时器里的、编辑框里还没进定时器的）——leaveCurrent → settleSaves。
  //   丙：离开的过程里不收新的字（switching ≠ null = 冻结，真 readOnly）。
  //   保存那一头另有一道绊线：起跑时 holds ≠ st.name 就不写（以后有人又在 show 之外改了其中一个）。
  let switching: number | null = null;   // 正在离开当前这一篇（值 = 这一次换稿的令牌）；旧的那一对仍是对的一对，它的保存照常落，只是不收新的字
  let holds: string | null = null;        // 编辑框里现在是哪一篇的字（未物化的新稿 / 没有身份 = null）
  let switchSeq = 0;
  // v3.0.19（2026-11-10，Claude Opus 5.5；方案 = 家族根 ai-docs/20261110-review-wxhw-open-swap-fix.md 第五节）：
  //   丁：同一时刻只有一个模式管着编辑框。放下（park）的同一步 loadGen++：在飞的 open / reload / refreshIfClean 读回来自己收手，不往书的编辑框里摆字。
  //   后来的换稿压过先来的：open 读回来时 switchSeq 已经变了（又开始了一次换稿，哪怕它还在等旧稿存完）= 不摆，交给后来那一次。
  let staleName: string | null = null;     // 本机那份已被云端那一版换掉（快进）、而那一下里正在换稿：换稿读失败、人留在这一篇上时要重载
  let leaveNote: string | null = null;     // 离开前另存成功的那句提示：换稿完成后再说一次（不然被「加载中…」盖掉）
  let cannotKeepAsk: Promise<"go" | "stay" | "not-asked"> | null = null;   // 同一时刻只问一次：问着的时候又来一次换稿，等同一个答案
  /** 这一对（st.name + 编辑框）现在可以落盘吗。保存用它。没有身份（开机还没开稿 / 进书库放下了）= 不可以。 */
  const canPersist = () => !parked && (st.name !== null || st.pendingDate !== null) && !st.readOnly && !st.locked && !st.unavailable && !replacing && !worldReplaced;
  /** 现在收不收输入。输入、输入法、语音、改名 / 挪夹 / 加密切换 / 推送都用它。 */
  const canEdit = () => canPersist() && switching === null;

  /** 唯一一处同时换「开着的是谁」和「编辑框里的字」。同步，中间没有 await。 */
  function show(next: { name: string | null; text: string; encrypted?: boolean; locked?: boolean; unavailable?: boolean; pendingDate?: string | null; pendingDir?: string; pendingKind?: TextDocKind }): void {
    // 绊线（v3.0.19 不变量丁：同一时刻只有一个模式管着编辑框）：放下着（书 / 书库管着编辑框）时不许往编辑框里摆文本稿。丁成立时永远不触发。
    if (parked) { reportError(new Error(`[editor] refusing to show "${next.name ?? "(new draft)"}" while parked: book mode owns the textarea`), "error"); return; }
    staleName = null;
    st.name = next.name; st.pendingDate = next.pendingDate ?? null; st.pendingTitle = null; st.pendingKind = next.pendingKind ?? "txt";
    if (next.pendingDir !== undefined) st.pendingDir = next.pendingDir;
    st.encrypted = !!next.encrypted; st.locked = !!next.locked; st.unavailable = !!next.unavailable; st.readOnly = false;
    d.editor.value = next.text; savedText = next.text; holds = next.name; d.onTextLoaded?.();
    setActiveDoc(next.name); deviceKvSet(KV_LAST_OPEN, next.name);
    switching = null;
    applyGuards(); d.onDocChanged();
  }
  /** 同一篇换了名字（新稿物化 / 改名 / 挪夹）：内容没变。同步。 */
  function renameIdentity(to: string): void {
    st.name = to; st.pendingDate = null; st.pendingTitle = null; st.pendingKind = "txt"; holds = to;
    setActiveDoc(to); deviceKvSet(KV_LAST_OPEN, to);
  }
  /** 放下身份（进书模式 / 进书库）：编辑框归别人管，这里不再有「开着的那一篇」。同步。 */
  function releaseIdentity(): void {
    st.name = null; st.pendingDate = null; st.pendingTitle = null; st.pendingKind = "txt"; holds = null;
    switching = null;
  }
  /** 新的一篇接手之前：上一篇的推送节律、加密未成、世界线标记都不归它。 */
  function resetPerDoc(): void {
    encryptPending = false; pushFailures = 0;
    worldReplaced = false; replacing = false; reloadAfterPersist = null;
    if (localTimer) { clearTimeout(localTimer); localTimer = null; }
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    firstDirtyAt = 0; pushPending = false;
  }
  /** 离开现在这一篇之前：冻结输入 → 把它的保存全部做完 → 编辑框里没有没落盘的字。返回令牌；
   *  调用方接着看 `switching === 令牌`：不等 = 等的时候又有一次换稿接管了，或者没存上的字也没能另存（解冻，人留在原来那一篇上）。 */
  async function leaveCurrent(): Promise<number> {
    const tok = ++switchSeq;
    leaveNote = null;
    switching = tok; applyGuards();                                   // 丙：先冻结
    await settleSaves();                                              // 乙：全部落地（旧名字 + 旧内容）
    if (switching !== tok || !canPersist() || d.editor.value === savedText) return tok;
    const kept = await keepAside();
    if (kept === null || switching !== tok) return tok;
    // 存不进去、另存也没成（v3.0.19 出口）：问人——留下 / 导出成 txt 再走 / 丢掉再走。
    const answer = await askLeaveAnyway({ name: holdsLabel(), text: d.editor.value, error: kept });
    if (switching !== tok) return tok;
    diagNote("editor", `keep aside failed on "${holdsLabel()}" → ${answer === "go" ? "leaving anyway (exported or discarded by the user)" : answer === "stay" ? "the user chose to stay" : "staying (not asked)"}`);
    if (answer === "go") return tok;
    switching = null; applyGuards();                                  // 留下：解冻，人还在这一篇上
    if (answer === "not-asked") d.setStatus(t("rescue.keepFailed", { e: kept }), { error: true });   // 没弹面（别的面开着 / 没接）：状态栏说清楚
    return tok;
  }
  /** 编辑框里那一篇的名字（未物化的新稿 = 它将来的名字）。 */
  function holdsLabel(): string { return holds ?? `${st.pendingDir ? st.pendingDir + "/" : ""}${st.pendingTitle || st.pendingDate || "draft"}.${st.pendingKind}`; }
  function askLeaveAnyway(o: { name: string; text: string; error: string }): Promise<"go" | "stay" | "not-asked"> {
    if (!d.onCannotKeep) return Promise.resolve("not-asked");
    const ask = d.onCannotKeep;
    cannotKeepAsk ??= (async () => { try { return await ask(o); } catch (e) { reportError(e); return "not-asked" as const; } finally { cannotKeepAsk = null; } })();
    return cannotKeepAsk;
  }
  /** 等到「没有在飞的改名 ∧ 没有排着的保存 ∧ 定时器空 ∧（编辑框 == 已存的 ∨ 这一对现在不许落盘）」。上一轮存失败的再试一次，还不成交给 keepAside。 */
  async function settleSaves(): Promise<void> {
    let retried = false;
    for (;;) {
      if (renaming) { await renaming.catch(() => { /* 改名自己报过 */ }); continue; }   // 改名在飞时 persist 只重挂定时器：等改名落地，不空转
      if (persistQueued > 0) { await persistChain; continue; }
      if (localTimer) {
        clearTimeout(localTimer); localTimer = null;
        if (!canPersist()) return;
        try { await persist(false); } catch (e) { reportError(e); }
        continue;
      }
      if (!canPersist() || d.editor.value === savedText || retried) return;
      retried = true;   // 编辑框里还有没落盘的字、又没有定时器在等（上一轮存失败 / 加密封不上）
      try { await persist(false); } catch (e) { reportError(e); }
    }
  }
  /** 保险丝：甲乙丙都对的时候永远不触发。触发了 = 这一篇存不上（或有一条输入路径绕过了冻结）：另存一份，不丢、也不写到别人名下。
   *  返回 null = 另存成了；否则 = 没能另存的原因（调用方决定说什么、问不问人）。 */
  async function keepAside(): Promise<string | null> {
    const from = holdsLabel();
    const text = d.editor.value;
    diagNote("editor", `leaving "${from}" with unsaved text (${text.length} chars on screen, ${savedText.length} saved) → keep aside`);
    try {
      const saved = await rescueText(from, text, { encrypted: st.encrypted });
      leaveNote = t("rescue.keptAside", { name: parseDocName(saved).stem });
      d.setStatus(leaveNote); d.onDocChanged();
      return null;
    } catch (e) {
      reportError(e);
      diagNote("editor", `keep aside failed: ${errMsg(e)}`);
      return errMsg(e);
    }
  }
  /** 编辑框里是旧世界（本机那份刚被云端那一版换掉：冲突面选了云端 / 干净快进）：封住不写回，重载。
   *  读不出来（v3.0.19，审稿第四节第 4 条）：说清楚「先只读」、过一会儿自动再试一次；还不成就停在只读，等人重开。返回 true = 重载好了。 */
  async function reloadReplaced(name: string): Promise<boolean> {
    if (st.name !== name || parked) return false;
    if (!worldReplaced) {
      if (localTimer) { clearTimeout(localTimer); localTimer = null; }
      const dirty = d.editor.value !== savedText;
      worldReplaced = true; applyGuards();
      if (dirty) await keepAside();   // 按理到不了（快进只在干净时做、替换途中冻着）；到了也不丢
    }
    for (let attempt = 1; ; attempt++) {
      try { await reload(name); }
      catch (e) {
        reportError(e, "log");
        diagNote("editor", `reload "${name}" after its local copy was replaced: read failed (attempt ${attempt}): ${errMsg(e)}`);
        if (st.name !== name || !worldReplaced) return false;
        if (attempt >= 2) { d.setStatus(t("st.reloadFailed"), { error: true }); return false; }
        d.setStatus(t("st.reloadRetrying"), { error: true });
        await new Promise((r) => setTimeout(r, RELOAD_RETRY_MS));
        if (st.name !== name || !worldReplaced || switching !== null) return false;   // 等的时候换了稿 / 别处已经重载好了
        continue;
      }
      return st.name === name && !worldReplaced;
    }
  }

  // ── 落盘 / 推云 ──
  // 串行 = 一条真队列（v3.0.18）：前一轮落地下一轮才开始，轮到时按那一刻的状态重新判断要不要做。
  //   以前是「有在飞的就先等它」：两个调用同时等同一轮，那一轮落地后两个一起起跑，后一个不在 persistInFlight 里 → 「等在飞的那一轮」不等于「全部做完」（换稿设计稿 §2.3）。
  //   两个 persist 同飞 = 双建稿（审计 L3），队列照样挡住。
  let persistChain: Promise<void> = Promise.resolve();   // 队尾（永不 reject）：等它 = 排在它前面的全部做完
  let persistQueued = 0;                                 // 排着的 + 正在做的
  let renameInFlight = false;                          // 改名中不写旧名（写了旧名就复活成 local-only 脏稿，审计 L7）
  let encryptPending = false;                          // 预定加密但封失败：什么都没写（字还在编辑器里）、下次 persist 重试（审计 M8；2026-11-03 起先封再存）
  let pushFailures = 0;                                // 推云连续失败 → 指数退避（审计 L2）
  function persist(push: boolean): Promise<void> {
    persistQueued++;
    const run = async (): Promise<void> => { try { await persistOnce(push); } finally { persistQueued--; } };
    const p = persistChain.then(run, run);
    persistChain = p.catch(() => { /* 已在调用方报过 */ });
    return p;
  }
  async function persistOnce(push: boolean): Promise<void> {
    const gen = loadGen;
    const existing = !!st.name;   // 进门时就有身份（不是这一次才物化的新稿）
    {
      // 旧世界不写回（见上「世界线守卫」）；锁定/不可用/只读稿绝不写（other-password 态尤其：否则用当前密码封空容器覆盖，审计 UI-3）；没有身份不写。
      //   注意是 canPersist 不是 canEdit：换稿冻结期间旧的那一对的保存照常落（乙要靠它）。
      if (!canPersist()) return;
      if (d.ownsTextarea && !d.ownsTextarea()) { reportError(new Error(`[editor] refusing to save "${st.name ?? "(new draft)"}": book mode owns the textarea`), "error"); return; }   // 第三层（v3.0.19）：丁成立时永远不触发
      if (renameInFlight) { scheduleLocalSave(); return; }
      const text = d.editor.value;
      if (holds !== st.name) { reportError(new Error(`[editor] refusing to save: editor holds "${holds}" but identity is "${st.name}"`), "error"); return; }   // 绊线（换稿设计稿 §2.6）：甲成立时永远不触发
      if (!st.name) {
        if (!st.pendingDate) return;
        if (!text && !st.pendingTitle) return;   // 空稿不物化
        // 新建时就定好的加密（user 2026-09-03「加密是一开始就定好的」）：先封再存（2026-11-03 Fable 裁定）——IndexedDB 里一刻明文都不留。
        //   封不上（没口令 / 出错）= 这次不写：字还在编辑器里，状态常驻提示，下次落盘再试。
        let name: string;
        try { name = await createDoc(st.pendingTitle ?? "", text, st.pendingDate, st.pendingDir, { encrypted: st.encrypted, kind: st.pendingKind }); encryptPending = false; }   // 没给名 → 日期码（加密稿默认即藏标题）
        catch (e) { if (!st.encrypted) throw e; encryptPending = true; reportError(e, "warning"); return; }
        if (gen !== loadGen) return;   // 建稿期间用户切走了：文件留在本地（下次列表可见），不把身份塞给现在的编辑器
        renameIdentity(name);
        savedText = text;
        d.onDocChanged();
      }
      const name = st.name!;
      // v3.0.21（裁定七）：已有的稿、只落本机、屏上的字和上次存下的一样 → 不把原样的字交给库再存一遍（存一遍 = 库里算一份待传）、也不立欠推。
      //   新稿这一次刚物化的照旧往下走（那一次 saveDoc 负责立欠推，v3.0.19）；要推的（push）照旧走：欠着的字节还得交给库推。
      //   加密切换、改名、换钥匙不走 persist（走库自己的接口），这里管不到它们。
      if (existing && !push && text === savedText) return;
      const effPush = push;
      const r = await saveDoc(name, text, { push: effPush });
      if (effPush) diagNote("sync", `push "${name}": ${r.pushed ? "pushed" : `not pushed (${r.reason ?? "?"})`}${r.resolution ? ` resolution=${r.resolution}` : ""}`);   // 黑匣子：每一次推和它的结果（book 模式 mode.ts 同款）
      if (gen !== loadGen) return;   // 切走了：字节已落在捕获的 name 上，状态归新稿管
      savedText = text;
      if (effPush) {
        if (r.pushed) { pushPending = false; pushFailures = 0; }
        else pushPending = true;
        if (r.resolution === "takeCloud" && st.name === name) await worldWasReplaced(name, text);   // 世界线换了：封住旧世界 + 途中打的字留底；整体重载挪到 persist 链外（pushNow）
      } else {
        pushPending = true;
      }
    }
  }
  /** 本地字节刚被云端那一版换掉。snapshot = 库备份进备份箱的那一版正文；编辑器里比它多出来的字 = 上传途中才打的，另存留底。 */
  async function worldWasReplaced(name: string, snapshot: string): Promise<void> {
    worldReplaced = true; reloadAfterPersist = name;
    if (localTimer) { clearTimeout(localTimer); localTimer = null; }
    applyGuards();
    const now = d.editor.value;
    if (now === snapshot) return;
    try { const saved = await rescueText(name, now, { encrypted: st.encrypted }); d.setStatus(t("rescue.saved", { name: parseDocName(saved).stem })); d.onDocChanged(); }
    catch (e) { reportError(e); d.setStatus(t("rescue.failed", { e: errMsg(e) }), { error: true }); }
  }
  function scheduleLocalSave(): void {
    if (localTimer) clearTimeout(localTimer);
    localTimer = setTimeout(() => {
      localTimer = null;
      void persist(false).then(() => { d.setState(statusForDoc(), { unsynced: pushPending && d.isSignedIn() }); if (d.isSignedIn()) schedulePush(); })
        .catch((e) => { reportError(e); d.setStatus(t("st.saveFailed", { e: errMsg(e) }), { error: true }); });
    }, LOCAL_SAVE_DEBOUNCE_MS);
  }
  function schedulePush(extraDelayMs = 0): void {
    if (!d.isSignedIn()) return;
    const now = Date.now();
    if (firstDirtyAt === 0) firstDirtyAt = now;
    if (pushTimer) clearTimeout(pushTimer);
    const target = Math.min(now + PUSH_DEBOUNCE_MS, firstDirtyAt + PUSH_HEARTBEAT_MS) + extraDelayMs;
    pushTimer = setTimeout(() => { void pushNow(); }, Math.max(0, target - now));
  }
  const isOffline = () => !cloudOnline();   // 2026-11-03：选了「离线继续」也算离线
  async function pushNow(): Promise<void> {
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    firstDirtyAt = 0;
    if (!st.name && !st.pendingDate) return;
    if (!canEdit()) return;   // 锁定/只读/不可用稿：没有可推的正文（审计 UI-3）
    // v3.0.21（统筹 Claude Fable 5.2 重审裁定七；施工单第 5 条的根）：「不脏不推」也管离线 / 未登录那两条路。
    //   没人改过的稿：不存、不立欠推、直接回去。以前离线分支只落本地却无条件 pushPending = true（切后台 / 闲置锁屏 / 保存钮都会走到），
    //   网一「通」就把没改过的旧字节推上去，网盘比它新时弹「在你编辑期间被别的设备改过」（11-12 办公室那台；端到端「回来 · 没改过的…」）。
    if (st.name && !pushPending && !localTimer && persistQueued === 0 && d.editor.value === savedText) return;
    if (!d.isSignedIn()) { await flushLocal(); return; }
    if (isOffline()) {   // 离线：只落本地，不刷红横幅；`online` 事件会回来推（审计 L2）
      if (localTimer) { clearTimeout(localTimer); localTimer = null; }
      try { await persist(false); } catch (e) { reportError(e, "log"); }   // 真写了才立欠推（persistOnce 里立）；以前这里无条件立
      d.setState(statusForDoc(), { unsynced: true });
      return;
    }
    // 不脏不推（v2.3.35，2026-10-16）：以前已有稿不管脏不脏每次登录 / 回前台 / 锁屏 / 解锁都整篇重推一遍（v2.1.10 的实现细节，没拍过）。
    //   副作用 = 别的设备改过而这台没动时，本该静默快进，却先推 → 412 → 弹「本地覆盖云端」面（user 2026-10-16「挂机之后还是有要你本地覆盖云端的 bug」；
    //   e2e「txt · 挂机：别的设备改过、这台干净」复现）。pending（落了盘没推 / 上次没推成）照推；新稿（未物化）走 persist 自己的空稿门。
    //   「不脏」把排着的 / 正在做的保存也算上（v3.0.19，2026-11-10 Claude Fable 5.2；和 refreshIfClean 交给库的 localDirty 同一个定义）：新稿第一次落盘时
    //   建稿那一步一回来 savedText 就对上了、pushPending 要等后面那次写完才立——这中间按推送（保存钮 / 锁屏那一下）以前被当成干净的、直接跳过，
    //   要等十几秒后的定时推送才补上（机器忙时端到端「加密 txt · 挂机」撞进这一下 = 家族周账 F-239 的真原因）。
    if (localTimer) { clearTimeout(localTimer); localTimer = null; }
    const gen = loadGen;
    d.setStatus(t("st.syncing"));
    try {
      await persist(true);
      if (gen !== loadGen) return;
      if (reloadAfterPersist) { const n = reloadAfterPersist; reloadAfterPersist = null; await reloadReplaced(n); return; }   // 冲突面选了云端：persist 链已经放开，这里才重载（读失败 = 先只读、再试一次，v3.0.19）
      d.setState(statusForDoc(), { unsynced: pushPending });
      if (pushPending) schedulePush();   // 冲突未解 / 库判未推 → 下个周期再试
    } catch (e) {
      if (gen !== loadGen) return;
      pushFailures++;
      reportError(e, pushFailures === 1 ? "warning" : "log");   // 第一次亮横幅，之后只记日志（不刷屏）
      d.setStatus(t("st.syncFailed", { e: errMsg(e) }), { error: true });
      pushPending = true;
      schedulePush(Math.min(PUSH_DEBOUNCE_MS * 2 ** Math.min(pushFailures, 5), 5 * 60_000));   // 指数退避，封顶 5 分钟
    }
  }
  /** 只落本地（锁定 / 导出 / 退出前）。幂等：没有 pending 就不写。换稿不用它（用 leaveCurrent：它还等排着的、改名中的、存失败的）。 */
  async function flushLocal(): Promise<void> {
    await persistChain;   // 排着的、正在做的都做完（队尾永不 reject）
    if (!localTimer) return;
    clearTimeout(localTimer); localTimer = null;
    if (!canPersist()) return;   // canPersist 不是 canEdit：换稿冻结期间旧稿照样能落
    try { await persist(false); } catch (e) { reportError(e); }
  }

  // ── 文件名 = 身份（ADR-0007：管理句柄，显式改名，不防抖）──
  /** 身份换了之后的记账：只读名单 / 每篇密码表 / 当前稿指针 / 本机 last-open 跟着走。 */
  function adoptName(from: string, to: string): void {
    if (from === to) return;
    renameFilePassword(from, to);
    renameIdentity(to);
  }
  let renaming: Promise<unknown> | null = null;   // 在飞的改名 / 挪夹（settleSaves 等它落地）
  function trackRename<T>(p: Promise<T>): Promise<T> {
    renaming = p;
    void p.then(() => { if (renaming === p) renaming = null; }, () => { if (renaming === p) renaming = null; });
    return p;
  }
  /** 改文件名（顶栏 sheet）。空 = 不改（禁「未命名」）。未物化的新稿只记 pendingTitle，物化时兑现。返回 false = 没改成（已 toast）。 */
  async function renameTo(raw: string): Promise<boolean> {
    if (switching !== null) return false;   // 换稿途中不起跑
    const title = sanitizeTitle(raw);
    if (!title) return false;
    if (!st.name) { const typed = splitTypedKind(title); st.pendingTitle = typed.title; if (typed.kind) st.pendingKind = typed.kind; d.onDocChanged(); return true; }
    if (title === parseDocName(st.name).stem) return true;
    await flushLocal();
    if (switching !== null || !st.name) return false;
    const from = st.name;
    return trackRename(renameNow(from, () => renameDoc(from, title), { failed: t("st.renameFailed") }));
  }
  /** 现在这一篇是哪一种单篇稿：已物化看身份的后缀，新稿看预定的。 */
  function kind(): TextDocKind { return st.name ? textKind(st.name) : st.pendingKind; }
  /** 换种类（纯文本稿 ↔ Markdown 稿，v4.0.3）：就是换后缀的一次改名，字一个不动。未物化的新稿只翻预定的种类，物化时兑现。返回 false = 没换成（已 toast）。 */
  async function convertTo(to: TextDocKind): Promise<boolean> {
    if (!canEdit()) return false;
    if (kind() === to) return true;
    if (!st.name && persistQueued > 0) await persistChain;   // 正在第一次落盘（名字和后缀已经定了、还没回来）：等它，下面走改名
    if (!canEdit()) return false;
    if (!st.name) { st.pendingKind = to; d.onDocChanged(); return true; }
    await flushLocal();
    if (switching !== null || !st.name) return false;
    const from = st.name;
    return trackRename(renameNow(from, () => convertDoc(from, to), { failed: t("draft.convertFailed"), done: (name) => t(to === "md" ? "draft.toMarkdownDone" : "draft.toPlainDone", { name }) }));
  }
  async function renameNow(from: string, move: () => Promise<RenameResult | null>, say: { failed: string; done?: (stem: string) => string }): Promise<boolean> {
    const gen = loadGen;
    renameInFlight = true;
    try {
      const rr = await move();
      if (gen !== loadGen) return false;
      if (!rr) { d.setStatus(say.failed, { error: true }); return false; }
      if (rr.cancelled) { d.setStatus(t("st.renameCancelled")); d.onDocChanged(); return false; }   // 「旧的怎么办」面里选了取消：身份没动，顶栏跟着回原名
      if (rr.oldKeptByUser) d.setStatus(t("st.renameOldKeptByUser"));
      else if (rr.oldKept) d.setStatus(t("st.renameOldKept"), { error: true });        // 库把旧名原地留着（谱系不明降级 save-as）——抽屉会出现两份，告诉用户（审计 L18）
      else if (rr.cloudDeferred) d.setStatus(t("st.renameCloudDeferred"), { unsynced: true });
      else if (say.done) d.setStatus(say.done(parseDocName(rr.name).stem));
      adoptName(from, rr.name);
      d.onDocChanged();
      if (d.isSignedIn()) schedulePush();   // 改名的云端腿由库在 tryMove 内做；这里只是让状态栏跟上
      return true;
    } catch (e) { reportError(e); d.setStatus(say.failed, { error: true }); return false; }
    finally {
      renameInFlight = false;
      if (gen === loadGen && d.editor.value !== savedText) scheduleLocalSave();   // 改名期间挂起的正文补落盘
    }
  }
  /** 顶栏显示名：已物化 = stem；新稿 = 预定的文件名或 null（顶栏画占位）。 */
  function displayName(): string | null { return st.name ? parseDocName(st.name).stem : st.pendingTitle; }

  // ── 打开 / 新建 ──
  async function reload(name: string): Promise<void> { await open(name, { keepCaret: true }); }

  /** promptUnlock：只有用户手势（抽屉点开 / 锁图标）才弹密码框——「加密永不自动弹框」（冷启动续写、锁定后 reload、重置后 reload 都不弹）。 */
  async function open(name: string, opts: { keepCaret?: boolean; promptUnlock?: boolean } = {}): Promise<boolean> {
    if (docKind(name) === "project") { reportError(new Error("[editor] open() got a project name; route through app openAny"), "log"); return false; }   // 护栏在改状态之前：以前先把 st.name 换掉再让 readDoc 抛
    d.onBeforeLoad?.();
    const tok = await leaveCurrent();
    if (switching !== tok) return false;                 // 等的时候又有一次换稿接管了 / 没存上的字也没能另存（人留在原来那一篇上）
    // —— 从这里到 show()：st.name 和编辑框仍是旧的那一对（冻结着）。不许碰 st.name，不许把编辑框清空当「加载中」的占位（那又是一次「名字和内容对不上」）。——
    //   旧稿自己的标记（欠推、世界线、加密未成）也留到 show 之前才清：读失败时人还在旧稿上，那些标记照旧归它。
    const gen = ++loadGen;                               // 放在 leaveCurrent 之后：旧稿在飞的保存要按旧的 gen 记完账（savedText）
    const caret = opts.keepCaret ? d.editor.selectionStart : 0;
    d.setStatus(t("st.loading"));
    let r: Awaited<ReturnType<typeof readDoc>>;
    try { r = await readDoc(name); }
    catch (e) {   // 读失败：解冻，人还在旧稿上，什么都没换
      if (switching === tok) {
        switching = null; applyGuards();
        if (staleName !== null && staleName === st.name) { const n = staleName; staleName = null; void reloadReplaced(n); }   // 换稿那一下里旧稿被云端快进过：编辑框是旧的，重载（审稿第四节第 3 条）
        else if (pushPending) schedulePush();
      }
      throw e;
    }
    const superseded = () => gen !== loadGen || switchSeq !== tok;   // 被放下（park）/ 新稿 / 又一次换稿压过
    if (superseded()) return false;
    resetPerDoc();
    if (r.kind === "locked" || r.kind === "other-password") {
      show({ name, text: "", encrypted: true, locked: true });   // 新稿 + 锁着 + 空：对的一对，保存被 st.locked 拦着
      d.setState(r.kind === "locked" ? "" : t("st.otherPasswordHint"));
      if (!opts.promptUnlock) return true;   // 非手势：停在锁态，点锁图标再问
      const ok = r.kind === "locked" ? await d.ensureUnlocked() : await d.ensureFileUnlocked(name);
      if (superseded()) return false;
      if (!ok) return true;
      r = await readDoc(name);
      if (superseded()) return false;
      if (r.kind === "other-password") {   // 当前密码解锁了但这篇是别的密码：再问这篇的
        const ok2 = await d.ensureFileUnlocked(name);
        if (superseded()) return false;
        if (!ok2) return true;
        r = await readDoc(name);
        if (superseded()) return false;
      }
    }
    if (r.kind === "ok") {
      show({ name, text: r.text, encrypted: r.encrypted });
      if (opts.keepCaret) { try { d.editor.selectionStart = d.editor.selectionEnd = Math.min(caret, r.text.length); } catch { /* ignore */ } }
      else moveCaretToStart();
      d.setState(statusForDoc());
      if (leaveNote) { d.setStatus(leaveNote); leaveNote = null; }   // 离开前另存成功的提示：「加载中…」把它盖掉了，再说一次（审稿第四节第 8 条）
      if (r.encoding !== "utf-8" && r.encoding !== "utf-8-bom" && canEdit()) {   // 旧编码 → 以 UTF-8 写回（v1 同款规范化）
        void saveDoc(name, r.text, { push: d.isSignedIn() }).then((w) => { if (w.resolution === "takeCloud" && st.name === name && gen === loadGen) void reloadReplaced(name); }).catch((e) => reportError(e, "log"));   // 这一推也可能撞冲突面：选了云端就得重载，别让屏上留着旧世界
      }
      return true;
    }
    if (r.kind === "locked" || r.kind === "other-password") { d.setStatus(t("st.wrongPasswordOrLocked"), { error: true }); return true; }
    show({ name, text: "", unavailable: true });
    d.setStatus(t("st.unavailable"), { error: true });
    return false;
  }

  /** 当前所在夹（打开的稿的夹 / 新稿预定的夹）。 */
  function currentDir(): string { return st.name ? splitDocPath(st.name).dir : st.pendingDir; }
  /** 新稿。encrypted:true = 一开始就定好加密（先要密码；用户取消 → 不新建，返回 false）。dir = 落在哪个夹（默认当前夹）；kind = 纯文本（缺省）/ Markdown。 */
  async function newDoc(opts: { encrypted?: boolean; dir?: string; kind?: TextDocKind } = {}): Promise<boolean> {
    if (opts.encrypted && !(await d.ensureUnlocked())) return false;
    d.onBeforeLoad?.();
    const tok = await leaveCurrent();   // 以前只 flushLocal：存旧稿那一下里敲的字会丢
    if (switching !== tok) return false;
    loadGen++;
    const dir = opts.dir ?? currentDir();
    resetPerDoc();
    show({ name: null, text: "", pendingDate: formatDate(Date.now()), pendingDir: dir, pendingKind: opts.kind, encrypted: !!opts.encrypted });
    d.setState(st.encrypted ? t("st.pendingEncrypted") : "");
    if (leaveNote) { d.setStatus(leaveNote); leaveNote = null; }
    (d.focusText ?? (() => d.editor.focus()))();
    return true;
  }

  /** 当前稿被移到回收站 / 被别处改名后：编辑器变成一篇**空新稿**（可继续写，落盘有身份；审计 UI-4：以前是无身份可打字、永不落盘）。
   *  同步、不存旧稿：调用方先 `await leave()`（回收站那条路）——它把旧稿排着的、改名中的保存都等完，不会在挪进回收站之后把字写回旧名字。 */
  function clear(): void {
    d.onBeforeLoad?.();
    loadGen++;
    const dir = currentDir();
    resetPerDoc();
    show({ name: null, text: "", pendingDate: formatDate(Date.now()), pendingDir: dir });
    d.setState("");
  }

  // ── 新鲜度（focus/online/idle 复查）：只干净快进；dirty 留给推送的冲突面 ──
  /** 回库的终态串（闸门要分「问成了」和 cloud-error）；没去问 = undefined。 */
  async function refreshIfClean(): Promise<string | undefined> {
    const name = st.name;
    if (!name || refreshInFlight || !d.isSignedIn() || st.locked || switching !== null) return undefined;   // 换稿途中：新稿的 open 自带新鲜度门
    if (localTimer || renameInFlight || pushPending || persistQueued > 0 || worldReplaced) return undefined;
    refreshInFlight = true;
    const gen = loadGen;
    let froze = false;
    try {
      // 库只认得已经落盘的脏；还停在编辑器里的字由 localDirty 告诉它（查云端那一下网络往返里用户可能刚好开始打字）。
      // 一旦库决定替换（onReplaceStart，同步回调）：冻结输入直到新版载入——下载途中打进去的字会被整篇覆盖且不进备份箱（2026-09-29 端到端测试复现）。
      const r = await pullDocIfClean(name, {
        localDirty: () => !!localTimer || persistQueued > 0 || pushPending || d.editor.value !== savedText,
        onReplaceStart: () => { froze = true; replacing = true; applyGuards(); d.onReplacing?.(true); },
      });
      if (gen !== loadGen) {
        // 本机那份已经换成了云端那一版，可这一下里换了稿（审稿第四节第 3 条）：换稿还在路上 → 记下来，成了就不用管（show 清掉）、读失败留在这一篇上时 open 那边重载；
        //   已经回到这一篇上（换稿读失败了）→ 现在就重载。都是同步先封住（worldReplaced），旧的那份字一下都不让再写回。
        if (r.status === "fast-forwarded") { if (switching !== null) staleName = name; else if (st.name === name && !parked) void reloadReplaced(name); }
        return undefined;
      }
      if (r.status === "fast-forwarded") {
        if (await reloadReplaced(name)) d.setStatus(t("st.loadedCloudLatest", { time: fmtTime(Date.now()) }));
      } else if (r.status === "cloud-absent") {
        d.setStatus(t("st.cloudGone"), { error: true });
      }
      return r.status;
    } catch (e) { reportError(e, "log"); return "cloud-error"; }
    finally { refreshInFlight = false; if (froze) { replacing = false; applyGuards(); d.onReplacing?.(false); } }   // 重载（open）已把 replacing 归零；没换成（ff-failed）时这里解冻
  }

  // ── 只读保护（per-device）──
  // txt 的 per-device 修改锁 2026-09-10 删除（user「不做额外 list，txt 不支持锁」；修改锁只属于书，跟着作品进 zip）。st.readOnly 字段保留恒 false。


  // ── 加密切换 ──
  async function toggleEncryption(confirmDecrypt: () => Promise<boolean>, busy: <T>(label: string, fn: () => Promise<T>) => Promise<T>): Promise<void> {
    if (switching !== null) return;   // 换稿途中不起跑
    const gen0 = loadGen;
    const same = () => gen0 === loadGen && switching === null;   // 等的那一下里换了稿：别把加密态记到别的稿身上
    if (!st.name) {
      if (!st.pendingDate) return;
      // 未物化的新稿：切「预定加密」，物化那一刻兑现（persist）
      if (!st.encrypted) { if (!(await d.ensureUnlocked()) || !same()) return; st.encrypted = true; d.setState(t("st.pendingEncrypted")); }
      else { st.encrypted = false; d.setState(t("st.pendingPlain")); }
      d.onDocChanged();
      return;
    }
    if (st.locked) { await open(st.name, { keepCaret: true, promptUnlock: true }); return; }   // 锁图标 = 手势：这里才弹密码框
    await flushLocal();
    if (!same() || !st.name) return;
    const name = st.name;
    if (!st.encrypted) {
      const ok = await d.ensureUnlocked();
      if (!ok || !same()) return;
      let sealed = false;
      try {
        await busy(t("busy.encrypting"), () => encryptDoc(name));
        sealed = true; if (same()) st.encrypted = true;
      } catch (e) { reportError(e); d.setStatus(t("st.encryptFailed", { e: errMsg(e) }), { error: true }); }
      if (sealed) d.setStatus(t("st.encryptedKeepName", { time: fmtTime(Date.now()), name: parseDocName(name).stem }));   // 名字不动（2026-09-26 user「加密不改名同意」，ADR-0007 修订）
      d.onDocChanged();
      return;
    }
    if (!(await confirmDecrypt()) || !same()) return;
    try {
      const r = await busy(t("busy.decrypting"), () => decryptDoc(name));
      if (same()) st.encrypted = false;
      d.setStatus(t("st.decrypted", { time: fmtTime(Date.now()), status: r.status }));
    } catch (e) { reportError(e); d.setStatus(t("st.decryptFailed", { e: errMsg(e) }), { error: true }); }
    d.onDocChanged();
  }

  /** 移到别的夹（ADR-0006）。未物化的新稿只改预定夹；已物化走 tryMove（撞名追加后缀）。返回最终身份（未变 → 原名 / null）。 */
  async function moveTo(dir: string): Promise<string | null> {
    if (switching !== null) return null;   // 换稿途中不起跑
    if (!st.name) { st.pendingDir = dir; d.onDocChanged(); return null; }
    await flushLocal();
    if (switching !== null || !st.name) return null;
    return trackRename(moveNow(st.name, dir));
  }
  async function moveNow(from: string, dir: string): Promise<string | null> {
    const gen = loadGen;
    renameInFlight = true;
    try {
      const rr = await moveDoc(from, dir);
      if (gen !== loadGen) return null;
      if (!rr) { d.setStatus(t("st.moveFailed"), { error: true }); return null; }
      if (rr.cancelled) { d.setStatus(t("st.renameCancelled")); return null; }
      adoptName(from, rr.name);
      d.setStatus(rr.oldKeptByUser ? t("st.renameOldKeptByUser") : rr.oldKept ? t("st.renameOldKept") : t("st.moved", { dir: dir || t("list.root") }), { error: !!rr.oldKept && !rr.oldKeptByUser });
      d.onDocChanged();
      if (d.isSignedIn()) schedulePush();
      return rr.name;
    } catch (e) { reportError(e); d.setStatus(t("st.moveFailed"), { error: true }); return null; }
    finally { renameInFlight = false; if (gen === loadGen && d.editor.value !== savedText) scheduleLocalSave(); }
  }

  /** 显式换钥匙：这篇（用别的密码封的）→ 解开 → 用当前密码重封。规则①的唯一例外入口（横幅按钮）。 */
  async function rekeyToCurrent(busy: <T>(label: string, fn: () => Promise<T>) => Promise<T>): Promise<void> {
    if (switching !== null || !st.name || !st.encrypted || st.locked || !fileUsesOtherPassword(st.name)) return;   // 换稿途中不起跑
    const gen0 = loadGen;
    if (!(await d.ensureUnlocked())) return;
    await flushLocal();
    if (gen0 !== loadGen || switching !== null || !st.name) return;
    const name = st.name;
    try {
      await busy(t("busy.rekeying"), async () => {
        // store 0.12.0 rekey：密文→密文（seam 给这篇的旧钥；新钥 = 当前密码），明文不上云（以前 decrypt→encrypt 的中间态把明文 push 上 OneDrive）
        const r = await rekeyDoc(name, currentPassword()!);
        if (r.status !== "swapped" && r.status !== "cloud-deferred" && r.status !== "conflict") throw new Error(r.status);   // offline / locked / no-local → 失败态，表里旧钥保留
        forgetFilePassword(name);
      });
      d.setStatus(t("st.rekeyed"));
    } catch (e) { reportError(e); d.setStatus(t("st.rekeyFailed", { e: errMsg(e) }), { error: true }); }
    d.onDocChanged();
  }

  // ── DOM 接线 ──
  const blockIfGuarded = (e: Event) => { if (parked) return; if (!canEdit()) e.preventDefault(); };   // 2.0：parked = 工程模式接管 textarea，守卫归它（否则原生退格/粘贴被这里拦死，user 2026-09-10「退格键不识别」）
  for (const evt of ["beforeinput", "paste", "cut", "drop"]) d.editor.addEventListener(evt, blockIfGuarded);
  d.editor.addEventListener("input", () => {
    if (!canEdit()) return;
    scheduleLocalSave();
    d.setState(statusForDoc(), { unsynced: d.isSignedIn() });
  });
  applyGuards();   // 一建好就套上（v3.0.18）：开机到第一篇读完之前编辑框只读——以前这一下能敲进去、然后被第一篇的字盖掉（收下再吞掉）
  onLockChange((unlocked) => { if (!unlocked && st.encrypted && st.name) { void lockNow(); } });
  async function lockNow(): Promise<void> {
    // 锁定前 flush（否则最后几秒的字困在 textarea 里没法加密落盘）——注意：此刻密码已清，persist 会抛 LockedError；
    // 所以锁定由 app 层先 flushLocal 再调 crypto-state.lock()。这里只是兜底把画面清掉。
    const sw = switching;
    show({ name: st.name, text: "", encrypted: true, locked: true });   // 同一篇、换成锁态：名字没变，字清空（也走唯一的换身份入口）
    switching = sw; applyGuards();   // 换稿途中锁上：画面照清，换稿照旧由那一次 open 收尾
    d.setState("");
  }

  /** IME/语音提交插入后调（不走 input 事件的路径）。 */
  function noteExternalEdit(): void {
    if (!canEdit()) return;
    scheduleLocalSave();
    d.setState(statusForDoc(), { unsynced: d.isSignedIn() });
  }

  return {
    state: st,
    open, newDoc, clear, reload,
    flushLocal, pushNow, refreshIfClean,
    toggleEncryption, rekeyToCurrent, noteExternalEdit, moveTo, currentDir, renameTo, kind, convertTo, displayName,
    canEdit, statusForDoc, syncKind,
    isDirty: () => !parked && (!!localTimer || pushPending || d.editor.value !== savedText),
    /** 编辑器里有没存进本地的字（isDirty 还算着没推上云的；这个只管落盘没有）。 */
    hasUnsavedText: () => !parked && d.editor.value !== savedText,
    isUnlockedDoc: () => st.encrypted && isUnlocked(),
    lastOpenName: () => deviceKvGet(KV_LAST_OPEN),   // 裸字符串（写的就是裸的）。2026-09-10 前这里走 JSON.parse → 永远 null → 每次刷新都开「最新一篇」而不是上次那篇（user「刷新之后说文件找不到」的根：排序变了就跳到没缓存的稿）
    /** 工程模式 / 书库接管前：离开这一篇（冻结 → 保存全部做完）后静默、放下身份；resume 后恢复守卫。parked 期间 canEdit/isDirty 恒 false，syncKind 由 app 门面绕开。
     *  返回 false = 没放下（没存上的字也没能另存：人留在这一篇上，调用方别接着换）。 */
    park: async (): Promise<boolean> => {
      d.onBeforeLoad?.();   // 语音会话中止、没提交的拼音清掉（同 open / newDoc / clear；以前 park 不调，转写结果会落进接手的书页）
      const tok = await leaveCurrent();
      if (switching !== tok) return false;
      loadGen++;   // 丁（v3.0.19）：放下的同一步作废在飞的 open / reload / refreshIfClean——读回来的字不许摆进书的编辑框
      parked = true; releaseIdentity();
      return true;
    },
    /** 没有身份的那一刻（放下之后、下一篇 show 之前）：编辑框只读，里面的字不算没存（不归任何一篇）。 */
    resume: () => { parked = false; savedText = d.editor.value; applyGuards(); },
    /** 回收站那条路：离开这一篇（冻结 → 保存全部做完）。**必须紧跟 clear()**（冻结由它解开）。返回 false = 没离开（存不上、另存不了，人选了留下 / 被别的换稿压过）：调用方别扔、别 clear。 */
    leave: async (): Promise<boolean> => { const tok = await leaveCurrent(); return switching === tok; },   // 存不上、另存不了时同样问人（v3.0.19）：留下 = 返回 false，回收站那条路就不扔
    /** 离开前另存成功的那句提示（书那边开书会用「加载中…」盖掉它）：取走，调用方开完再说一次。 */
    takeLeaveNote: (): string | null => { const n = leaveNote; leaveNote = null; return n; },
    isParked: () => parked,
  };
}

function errMsg(e: unknown): string { return e instanceof Error ? e.message : String(e); }
export type Editor = ReturnType<typeof createEditor>;
