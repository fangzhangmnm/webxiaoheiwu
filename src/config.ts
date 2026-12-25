// 常量 SSoT（凡是「人类拍过板的数字」都在这里，别散在各处）。created 2026-09-03 by Claude Fable 5.1
//
// OneDrive：scope 永久 AppFolder（家规硬规则 #6）；authority /consumers = personal-account-only（硬规则 #7）。
// 旧 v1 注册同一个 clientId，Entra 已翻 Personal only + 加了 /dev/ redirect（user 2026-09-03）。
//   2026-10-13 搬到 write.weebpaint.com：user 在 Entra 加了 `https://write.weebpaint.com/` 与 `/dev/` 两条；旧 github.io 两条保留（旧主屏图标还要靠它登录）。
export const APP_ID = "webxiaoheiwu";   // 本 origin 内唯一命名空间：IDB `webxiaoheiwu.defaultStore` + localStorage 前缀。2026-10-13 起 origin = write.weebpaint.com（自己独占）；之前和 JRP/BR 等兄弟共用 fangzhangmnm.github.io，旧箱子里的数据仍用这个前缀。有数据后永不改
/** 「在这台设备上记住密码」的本机库（@internal/encryption createPasswordKeeper；2026-10-17）。用连字符不用点：`webxiaoheiwu.` 前缀归 store 命名空间（库的 wipe / scan 按它枚举）。 */
export const REMEMBER_DB = `${APP_ID}-remember`;
/** 书库封面缩略图的派生缓存 IDB（@internal/gallery 建；user 2026-09-10 批）。库名在这里 = 还原出厂能认得它（2026-10-21 F-58 盘点查出漏删）。 */
export const THUMB_DB = `${APP_ID}-thumbs`;
export const CLIENT_ID = "39d8afca-f47b-43cb-b962-0803f556520f";
export const AUTHORITY = "https://login.microsoftonline.com/consumers";
export const SCOPES = ["Files.ReadWrite.AppFolder", "offline_access"];
export const MSAL_URL = "./vendor/msal/msal-browser.min.js";

/** 文档扩展名（身份 = `[夹/]<文件名>.txt`，文件名是管理句柄不是标题（ADR-0007）；加密件云端 at-rest = `….txt.zip`，库透明）。 */
export const DOC_EXT = ".txt";
/** Markdown 稿的扩展名（4.0，工单 markdown-epoch 第 3 刀）：和 `.txt` 一样是裸字节的单篇稿，扩展名决定这一篇是哪一种。 */
export const MD_EXT = ".md";
/** 工程扩展名（ADR-0008：`<名字>.webxiaoheiwu.zip`，最后一截 .zip 任何工具当 zip 开，中间一截给人看）。加密 at-rest 再追加 .zip。 */
export const PROJECT_EXT = ".webxiaoheiwu.zip";

// ── 节律（docs/20260524-sync-design.md，user 多轮回退后的终形，别再动）──
/** 编辑 → 本地落盘（IDB）防抖。 */
export const LOCAL_SAVE_DEBOUNCE_MS = 200;
/** 冲突面选了云端 / 干净快进之后重载那一篇，读失败时隔多久自动再试一次（v3.0.19；只再试一次，还不成就停在只读、说清楚）。 */
export const RELOAD_RETRY_MS = 3000;
/** 书（zip）专用（ADR-0015 b；txt 稿不受影响）：本地防抖随上次落盘耗时放缓——debounce = clamp(200, 耗时 × 系数, 封顶)。 */
export const BOOK_LOCAL_SAVE_DEBOUNCE_MAX_MS = 3_000;
export const BOOK_LOCAL_SAVE_COST_FACTOR = 5;
/** 每次击键重置的推云防抖（「用户停手了」）。 */
export const PUSH_DEBOUNCE_MS = 15_000;
/** 首次变脏起最多等这么久必推（「一直打字不停」）。 */
export const PUSH_HEARTBEAT_MS = 30_000;
/** 闲置锁屏（Quest「核电池开一年」——醒来必查云端再放行输入）。 */
export const IDLE_OVERLAY_MS = 2 * 60 * 1000;
/** 闸门问云端的硬超时（家族设计稿 cloud-gate §4：≥ 8 s 没回 = 当没网进闸；数字可调，艺术类 app 不要更短）。 */
export const CLOUD_CHECK_TIMEOUT_MS = 8000;
/** 选了「离线继续」之后静默再试的间隔（家族设计稿 cloud-gate §3 硬要求，11-04：慢网误判离线时 online 事件永不来）。页面藏着不试；回前台另试一次。 */
export const OFFLINE_RETRY_MS = 60_000;
/** RIME 用户词库推云节流（每次 commit 检查，超间隔才推；idle/unload 无条件 flush）。 */
export const USER_DICT_PUSH_INTERVAL_MS = 2 * 60 * 1000;
/** Left Ctrl 按住多久算「要录」（短按 = 丢弃）。 */
export const PTT_HOLD_MS = 250;
/** 冷首帧后，前台轮询云端新鲜度的周期（reconcilePolicy:"app-driven"）。 */
export const FOREGROUND_POLL_MS = 60_000;

// ── 离线语音识别（硬规则 #8：语音字节永不离开设备；云/系统语音 2026-09-03 sunset）──
/** 模型包默认源（黄线区白名单：只读、逐片 sha256 校验、可被用户在设置里改成任何镜像——网址不写死是反弃坑要求）。 */
export const MODEL_SOURCE_DEFAULT = "https://fangzhangmnm.github.io/pwa-models";
/** 模型包 Cache Storage 名：**家族共享**（同 origin 兄弟 PWA 各自 SW 只清自己前缀，已核实；forceReset 也跳过它）。可再生派生缓存，user 2026-09-03 批。 */
export const MODEL_CACHE_NAME = "pwa-models";
/** 本 app 壳缓存的名字前缀（= service-worker.js 的 `xiaoheiwu-<hash>` / `xiaoheiwu-boot`）。清缓存 / 还原出厂只许整个删这个前缀的缓存
 *  （家族 CLAUDE.md「共享模型库 · 命名与共享规矩」第 2 条：同域名下还有兄弟 app 的离线壳）。 */
export const SHELL_CACHE_PREFIX = "xiaoheiwu-";
/** sherpa-onnx WASM 运行时目录（相对 app 根；worker 里按 self.location 解析）。 */
export const ASR_WASM_DIR = "vendor/sherpa-onnx-wasm/";

/** Quest 浏览器：编辑区 inputmode=none 关掉 OS IME 组合路径（docs/20260524-quest-ime.md）。 */
export const IS_QUEST_BROWSER = /OculusBrowser|Quest|Wolvic/i.test(globalThis.navigator?.userAgent ?? "");

/** collection 名（云端 `.webxiaoheiwu/<name>.json`；库自动追加 .json）。 */
export const COLLECTIONS = {
  prefs: "synced-user-preference",   // 跨设备偏好：readingMode / voice provider+keys+vocab / lang
  appState: "synced-app-state",      // 跨设备 app 态：lastActive 指针 / 密码 verifier（旧 legacyImport.* 记账键为死数据，不读不删）
  rimeDict: "rime-user-dict",        // RIME 用户词库 dump（单 item "dump"，uat-LWW；可再生）
  rimeEncDict: "rime-enc-dict",      // 加密词库：加密稿学到的词（一台设备一个键 dict.<guid>，值 = 容器的 base64；src/enc-dict.ts）
} as const;
