// docs —— 文档层：store 之上的「一篇稿」动词集（列表订阅 / 读 / 写 / 改名 / 回收站 / 加密切换 / 新鲜度）。
// created 2026-09-03 by Claude Fable 5.1
// 红线全在库里 enforce（If-Match / .trash / 冲突 sheet / dirty 永不驱逐）；本层只做：文件名约定、文本编码、把库的结果式返回翻成 UI 能画的东西。
// 类型只从 @internal/store 拿（import type）；值级 store 面一律经 app-store 的 requireStore()。

import type { SyncState, FolderSnapshot, SaveResult, FreshResult, TrashOutcome, TrashItem, RawFile, WatchFolderErrorPhase } from "@internal/store";
import { requireStore, isCached, isDirty, setActiveFileName, makeDocPeek } from "./app-store.ts";
import { isUnlocked, getPassword } from "./crypto-state.ts";
import { appEncryption } from "./encryption.ts";
import { neverUploadedIds } from "./cloud-return.ts";
import { isDocName, docKind, splitTypedKind, parseDocName, makeDocName, sanitizeTitle, collisionCandidate, compareDocNamesDesc, decodeTextBytes, encodeText, formatDate, splitDocPath, joinDocPath, type TextDocKind, type TextEncodingName } from "./doc-model.ts";

export interface DocListItem {
  name: string;          // 身份（全路径，含 .txt / .md / 书的后缀）
  dir: string;           // 所在夹（"" = 根）
  stem: string;          // 显示名（不含夹）
  title: string;
  date: string | null;
  syncState: SyncState;
  cached: boolean;
  dirty: boolean;
  /** true/false = 本地字节已判；null = 未缓存、不知道（列表不为此下载）。 */
  encrypted: boolean | null;
  lastModified?: number;
  size?: number;
}
export interface DocListFrame { folder: string; items: DocListItem[]; folders: string[]; complete: boolean; stale: boolean }

const file = (name: string, mode: "new" | "existing" = "existing"): RawFile => requireStore().file(name, { mode });
/** 新建时就加密：先封再存（家族规则书 §1 第 5 条；Fable 11-03 裁定）——写进 IndexedDB 的第一个字节就是容器（库的 save 对已是容器的输入原样存，和它自己 encrypt() 封出来的同形）。
 *  没口令 / 封失败 = 抛，调用方不写任何东西：绝不留明文。口令要先问的事归调用方（ensureUnlocked）。 */
async function sealForNewDoc(name: string, plain: Uint8Array | Blob): Promise<Uint8Array> {
  const password = getPassword(name);
  if (!password) throw new Error(`cannot seal "${name}": no password in memory`);
  const blob = plain instanceof Blob ? plain : new Blob([plain]);
  const peek = await makeDocPeek(blob).catch(() => null);
  const base = name.slice(name.lastIndexOf("/") + 1), dot = base.lastIndexOf(".");   // 同库 cryptExtFor：容器 meta 里的真扩展名 = 身份最后一个点之后
  const container = await appEncryption.packContainer({ dataBytes: new Uint8Array(await blob.arrayBuffer()), fileName: name, ext: dot > 0 && dot < base.length - 1 ? base.slice(dot + 1) : undefined, peek, password });
  return new Uint8Array(await container.arrayBuffer());
}
// 2.0 工程（ADR-0008）：zip 容器走 store.zip()（ZipFile：多 getPeek；是不是 zip 容器由 docKinds 表说，种类不对当场抛）。字节对 store 不透明。
const zipFile = (name: string, mode: "new" | "existing" = "existing") => requireStore().zip(name, { mode });
/** 按身份分派句柄（单篇稿 .txt / .md = RawFile、工程 = ZipFile）。身份动词（改名/移动/回收站/判加密）一律走这里，别裸用 file()。 */
const anyFile = (name: string) => (docKind(name) === "project" ? zipFile(name) : file(name));
/** 加密稿现在的容器字节（和库里、云上那份同一种，图库「全库备份」也是这么取的）：出门不解密、不重封（规则书 §1 第 5 条出门规则，F-181）。不是加密件 = null。调用方先落盘。 */
export async function sealedBlobOf(name: string): Promise<Blob | null> {
  const f = anyFile(name);
  let b: Blob | null = await f.getEncryptedBlob();
  if (!b && (await f.isEncrypted())) { const warmed = await f.open(); b = warmed ? await f.getEncryptedBlob() : null; }
  return b;
}
export function readProjectBlob(name: string): Promise<Blob | null> { return zipFile(name).open(); }
/** 干净快进的可选项：localDirty = 还停在编辑器里没落盘的改动（库只认得已落盘的脏）；onReplaceStart = 库决定替换的那一刻（同步），调用方冻结输入。 */
export interface PullIfCleanOpts { localDirty?: () => boolean; onReplaceStart?: () => void; probe?: Promise<unknown> }
// 本 app 的每一次干净快进都发生在「怀疑自己过期」的时刻（回前台 / 挂机醒来 / 登录后 / 60 s 轮询），不是「刚列完清单连着开几十个小文件」——
//   所以一律不采信库 0.17.0 的「30 s 内的旧清单当新鲜度证据」（store 0.18.1 `trustHints:false`）。不传的话 e2e「挂机：别的设备改过、这台干净 → 醒来静默快进」翻红（2026-10-16）。
const ALWAYS_ASK_CLOUD = { trustHints: false } as const;
export function pullProjectIfClean(name: string, opts?: PullIfCleanOpts): Promise<FreshResult> { return zipFile(name).pullIfClean({ ...ALWAYS_ASK_CLOUD, ...opts }); }
/** 本地字节是不是加密容器（两档：txt 走 RawFile、工程走 ZipFile）。 */
export function isDocEncrypted(name: string): Promise<boolean> { return (docKind(name) === "project" ? zipFile(name) : file(name)).isEncrypted(); }
export async function saveProjectBlob(name: string, blob: Blob, opts: { push: boolean }): Promise<SaveResult> { return await zipFile(name).save(blob, { tryPush: opts.push }); }
/** 新建工程文件：撞名自动追加 " 1"…；返回最终身份（全路径）。 */
export async function createProjectDoc(title: string, blob: Blob, date = formatDate(Date.now()), dir = "", opts: { encrypted?: boolean } = {}): Promise<string> {
  const base = makeDocName(date, title, dir, undefined, "project");
  const files = requireStore().files;
  for (let n = 0; n < 200; n++) {
    const cand = collisionCandidate(base, n);
    if (await files.occupied(cand)) continue;
    await zipFile(cand, "new").save(opts.encrypted ? await sealForNewDoc(cand, blob) : blob, { tryPush: false });
    if (opts.encrypted) invalidateEncryptedFlag(cand);
    return cand;
  }
  throw new Error("too many name collisions creating a project");
}

// ── 列表（唯一列举面 = watchFolder 当前夹；只认种类表里的直属项 + immediate 子夹）──
const _encCache = new Map<string, { key: string; value: boolean }>();   // name → 本地字节是否容器（按 lastModified+size 失效）
export function invalidateEncryptedFlag(name: string): void { _encCache.delete(name); }

export function watchDocs(folder: string, cb: (frame: DocListFrame) => void, opts?: { onError?: (err: unknown, phase: WatchFolderErrorPhase) => void }): () => void {
  let gen = 0;
  const prefix = folder ? `${folder}/` : "";
  const emit = (snap: FolderSnapshot) => {
    const myGen = ++gen;
    const folders = snap.folders.map((f) => (f.startsWith(prefix) ? f.slice(prefix.length) : f)).filter((f) => f && !f.includes("/")).sort(compareDocNamesDesc).reverse();   // immediate 段，自然序正排
    const items: DocListItem[] = snap.items.filter((it) => isDocName(it.identifier)).map((it) => {
      const p = parseDocName(it.identifier);
      const key = `${it.lastModified ?? 0}:${it.size ?? 0}`;
      const enc = _encCache.get(it.identifier);
      return {
        name: it.identifier, dir: p.dir, stem: p.stem, title: p.title, date: p.date,
        syncState: it.syncState, cached: isCached(it.syncState), dirty: isDirty(it.syncState),
        encrypted: enc && enc.key === key ? enc.value : null,
        lastModified: it.lastModified, size: it.size,
      };
    }).sort((a, b) => compareDocNamesDesc(a.name, b.name));
    cb({ folder, items, folders, complete: snap.complete, stale: !!snap.stale });
    // 二阶段：本地已缓存但加密态未知的项，读本地字节判容器（零网络），判完再闪一帧。
    const pending = items.filter((it) => it.cached && it.encrypted == null);
    if (!pending.length) return;
    void Promise.all(pending.map(async (it) => {
      try {
        const v = await anyFile(it.name).isEncrypted();
        _encCache.set(it.name, { key: `${it.lastModified ?? 0}:${it.size ?? 0}`, value: v });
        it.encrypted = v;
      } catch { /* leave unknown */ }
    })).then(() => { if (myGen === gen) cb({ folder, items, folders, complete: snap.complete, stale: !!snap.stale }); });
  };
  return requireStore().files.watchFolder(folder, emit, opts);
}

/** 一次性拿某夹的 immediate 子夹名（移动稿的目标列表用）：订阅一帧就退。 */
export function snapshotFolders(folder = ""): Promise<string[]> {
  return new Promise((resolve) => {
    let done = false;
    const unsub = watchDocs(folder, (f) => { if (done) return; done = true; resolve(f.folders); setTimeout(() => unsub(), 0); });
  });
}
export function newFolder(path: string): Promise<void> { return requireStore().files.newFolder(path); }
/** 只删空夹（库内强制证实为空；非空/无法确认 → 抛）。 */
export function deleteFolder(path: string): Promise<void> { return requireStore().files.deleteFolder(path); }
/** 有未推字节的稿数（全库标量，不列名字）——出厂重置等门用。 */
export function dirtyDocCount(): Promise<number> { return requireStore().files.dirty.count(); }
/** 全库「从没传过、有字节要传」的身份（列举里 syncState = float；规则书 §1 第 15 条 (a)，cloud-return.ts）。唯一列举面 = watchFolder：逐夹订一帧就退，
 *  float 只看本机的谱系账（从没同步过 ∧ 脏），不用等云端那一帧。added 2026-11-04 by Claude Opus 5.5（工单 D4） */
export async function neverUploadedDocs(): Promise<string[]> {
  const files = requireStore().files;
  const firstFrame = (folder: string): Promise<FolderSnapshot | null> => new Promise((resolve) => {
    let done = false;
    let unsub: (() => void) | null = null;
    const finish = (s: FolderSnapshot | null) => { if (done) return; done = true; resolve(s); setTimeout(() => unsub?.(), 0); };
    unsub = files.watchFolder(folder, (s) => finish(s), { onError: () => finish(null) });
  });
  const out: string[] = [], queue = [""], seen = new Set(queue);
  while (queue.length && seen.size <= 1000) {
    const snap = await firstFrame(queue.shift()!);
    if (!snap) continue;
    out.push(...neverUploadedIds(snap.items));
    for (const f of snap.folders) if (!seen.has(f)) { seen.add(f); queue.push(f); }
  }
  return out;
}

// ── 读 ──
export type ReadDocResult =
  | { kind: "ok"; text: string; encoding: TextEncodingName; encrypted: boolean }
  | { kind: "locked" }          // 加密件且未解锁：不弹窗，由调用方走解锁循环
  | { kind: "other-password" }  // 加密件、已解锁，但当前/已记密码开不了 → 这篇用的是别的密码，调用方走「这篇稿的密码」循环
  | { kind: "unavailable" };    // 本地无且云端不可达

export async function readDoc(name: string): Promise<ReadDocResult> {
  if (docKind(name) === "project") throw new Error("readDoc: project files open via project/session, not as text");   // 2.0：工程走 ProjectSession（UI 接线未落前先挡住误开）
  const f = file(name);
  const encrypted = await f.isEncrypted().catch(() => false);
  if (encrypted && !isUnlocked()) return { kind: "locked" };
  const blob = await f.open();
  if (!blob) {
    // 纯云端稿首开：isEncrypted 只看本地字节（此刻还没有）→ open 拉下来后才知道是密文。再看一次再判（审计 L16）。
    const encNow = encrypted || (await f.isEncrypted().catch(() => false));
    if (!encNow) return { kind: "unavailable" };
    return isUnlocked() ? { kind: "other-password" } : { kind: "locked" };
  }
  const { text, encoding } = decodeTextBytes(new Uint8Array(await blob.arrayBuffer()));
  // 纯云端的加密稿、这台第一次开（解锁着）：上面那次 isEncrypted 看的是还没有的本地字节 = 假，open 才拉下来解开。不再看一次，这一篇就被当成明文稿：
  //   锁图标错、冲突留底按明文存、输入法照常学词（2026-11-03 工单 D2 的探针抓到）。
  return { kind: "ok", text, encoding, encrypted: encrypted || (await f.isEncrypted().catch(() => false)) };
}

// ── 写（本地一定落；push 是 best-effort，读 pushed/resolution）──
export async function saveDoc(name: string, text: string, opts: { push: boolean }): Promise<SaveResult> {
  return await file(name).save(encodeText(text), { tryPush: opts.push });
}

/** 新建（惰性物化：编辑器在首次有内容时才调）。kind = 纯文本（缺省）/ Markdown。撞名自动追加 `-hex4`；返回最终身份（全路径）。 */
export async function createDoc(title: string, text: string, date = formatDate(Date.now()), dir = "", opts: { encrypted?: boolean; kind?: TextDocKind } = {}): Promise<string> {
  const base = makeDocName(date, title, dir, undefined, opts.kind ?? "txt");
  const files = requireStore().files;
  for (let n = 0; n < 200; n++) {
    const cand = collisionCandidate(base, n);
    if (await files.occupied(cand)) continue;
    const plain = encodeText(text);
    await file(cand, "new").save(opts.encrypted ? await sealForNewDoc(cand, plain) : plain, { tryPush: false });
    if (opts.encrypted) invalidateEncryptedFlag(cand);
    return cand;
  }
  throw new Error("too many name collisions creating a document");
}

/** 「导出这一支」（ADR-0014 §6，2026-09-10 树 session）：子树 DFS 拼好的正文 → 书库里一篇新稿（撞名 hex4，同 createDoc）。返回身份。下载那条路走 local-home.triggerDownload，不经 store。 */
export function exportBranchToLibrary(title: string, text: string, dir = "", opts: { encrypted?: boolean; kind?: TextDocKind } = {}): Promise<string> { return createDoc(title, text, formatDate(Date.now()), dir, opts); }

/** cancelled = 人在「旧的怎么办」面里选了取消（store 2.2.2 起）：一个字节没动，身份还是 name。oldKeptByUser = 人选了「留着旧的」（oldKept 同时为真）。 */
export interface RenameResult { name: string; oldKept?: boolean; oldKeptByUser?: boolean; cloudDeferred?: boolean; cancelled?: boolean }
/** 改文件名 = 改身份（tryMove；ADR-0007：文件名是管理句柄不是标题）。撞名追加后缀。**改名不换种类**：留着自己的后缀；单篇稿里人明着打了 .txt / .md 才照打的换（同书里改页名，name-input.ts）。
 *  ⚠ 改名后新名不带日期前缀 → 名字降序排序下这篇会跳位——**user 2026-09-09 拍板「是 feature 不是 bug」**，别「修」（ai-docs/20260909-sync-hardening-round-vs-weebpaint.md §4）。返回 {name(未变 → 原名), oldKept(库把旧名原地留着), cloudDeferred(云端腿待推)}；失败 → null（调用方报错）。 */
export async function renameDoc(name: string, newTitle: string): Promise<RenameResult | null> {
  const p = parseDocName(name);
  if (!newTitle.trim()) return { name };   // 禁「未命名」：清空 = 不改名（WeebPaint 同约定）
  if (sanitizeTitle(newTitle) === p.stem) return { name };   // 没改（老稿名字里自带「.md」的，原样确定不算换种类）
  const own = docKind(name) ?? "txt", typed = own === "project" ? null : splitTypedKind(newTitle);
  return tryMoveWithCollision(name, makeDocName(formatDate(Date.now()), typed?.title ?? newTitle, p.dir, undefined, typed?.kind ?? own));   // 2.0：工程改名保留 .webxiaoheiwu.zip
}
/** 单篇稿换种类（.txt ↔ .md，v4.0.3）：同一个主干换后缀，字节不动——就是一次改名（同一个 tryMove、同一套撞名 / 「旧的怎么办」）。书没有种类可换。 */
export async function convertDoc(name: string, kind: TextDocKind): Promise<RenameResult | null> {
  if (docKind(name) === "project") throw new Error("convertDoc: not a single-file draft");
  const p = parseDocName(name);
  return tryMoveWithCollision(name, makeDocName("", p.stem, p.dir, undefined, kind));
}
/** 移到别的夹（身份变 = tryMove，同名撞则追加后缀）。toDir "" = 根。 */
export async function moveDoc(name: string, toDir: string): Promise<RenameResult | null> {
  const { dir, base } = splitDocPath(name);
  if (dir === toDir) return { name };
  return tryMoveWithCollision(name, joinDocPath(toDir, base));
}
async function tryMoveWithCollision(name: string, target: string): Promise<RenameResult | null> {
  if (target === name) return { name };
  const f = anyFile(name);
  for (let n = 0; n < 50; n++) {
    const cand = collisionCandidate(target, n);
    if (cand === name) return { name };
    const r = await f.tryMove(cand);
    if (r.ok) { invalidateEncryptedFlag(name); const x = r as { oldKept?: boolean; oldKeptByUser?: boolean; cloudDeferred?: boolean }; return { name: cand, oldKept: x.oldKept, oldKeptByUser: x.oldKeptByUser, cloudDeferred: x.cloudDeferred }; }
    if (r.reason === "cancelled") return { name, cancelled: true };   // store 2.2.2：「旧的怎么办」面里选了取消 = 这次没动，不是失败
    if (r.reason !== "name-collision") return null;
  }
  return null;
}

export function trashDoc(name: string): Promise<TrashOutcome> { return anyFile(name).trash(); }   // store 2.1.2：delete() 改叫 trash()（移进回收站）

/** 事件驱动干净快进（focus/online/idle 复查）。status: fast-forwarded → 调用方整体重载；escaped/其余 → 不动。 */
export function pullDocIfClean(name: string, opts?: PullIfCleanOpts): Promise<FreshResult> {
  return file(name).pullIfClean({ ...ALWAYS_ASK_CLOUD, ...opts });
}

export function setActiveDoc(name: string | null): void { setActiveFileName(name); }

// ── 加密切换（密码在 crypto-state 内存里；库负责先本地后云 If-Match、错密码前置出局）──
export async function encryptDoc(name: string): Promise<{ status: string }> { const r = await anyFile(name).encrypt(); invalidateEncryptedFlag(name); return r; }
export async function decryptDoc(name: string): Promise<{ status: string }> { const r = await anyFile(name).decrypt(); invalidateEncryptedFlag(name); return r; }
/** 换钥匙（store 0.12.0 rekey）：密文→密文，旧钥经 crypto-state seam（这篇自己的 ?? 当前）、新钥显式传入，**明文不上云**。
 *  换密码迁移 / 横幅「换成当前密码」只准走这个——以前 decryptDoc→encryptDoc 的中间态把明文 push 上 OneDrive（版本历史永久留明文；2026-09-09 加密合规审计 ①②）。 */
export async function rekeyDoc(name: string, newPassword: string): Promise<{ status: string }> { const r = await anyFile(name).rekey({ newPassword }); invalidateEncryptedFlag(name); return r; }
export function verifyDocPassword(name: string, pw: string): Promise<boolean> { return anyFile(name).verifyPassword(pw); }

// ── 回收站（两端聚合；只元数据）──
export interface TrashDocItem { name: string; stem: string; ts: string | null; side: TrashItem["side"]; encrypted: boolean; conflictLive: boolean; localKey: string | null; cloudRef: string | null }
export async function listTrash(): Promise<TrashDocItem[]> {
  const items = await requireStore().files.listTrash();
  return items.map((it) => ({ name: it.identifier, stem: parseDocName(it.identifier).stem, ts: it.ts, side: it.side, encrypted: it.encrypted, conflictLive: it.conflictLive, localKey: it.localKey, cloudRef: it.cloudRef }))
    .sort((a, b) => (b.ts ?? "").localeCompare(a.ts ?? "") || compareDocNamesDesc(a.name, b.name));
}
export async function restoreDoc(it: TrashDocItem): Promise<string> {
  const r = await requireStore().files.restoreTrash({ trashKey: it.localKey, fromCloud: !!it.cloudRef, cloudRef: it.cloudRef, targetName: it.name, encrypted: it.encrypted });
  return r.name ?? it.name;
}
export async function purgeDoc(it: TrashDocItem): Promise<void> {
  await requireStore().files.purgeTrash({ trashKey: it.localKey, cloudRef: it.cloudRef });
}
export async function emptyTrash(): Promise<number> {
  const r = await requireStore().files.emptyTrash({ scope: "both" });
  return r.purged ?? 0;
}
