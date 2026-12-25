// 持久层显式白名单（user 2026-09-03「按照 store 规程这些必须显式白名单」）：扫 src/ vendor/ probe/ service-worker.js 里所有碰
// IndexedDB / localStorage / sessionStorage / Cache Storage / navigator.storage 的文件，每个命中文件必须在 ALLOW 里且写明用途；
// 新文件一碰持久层就红——想加就来这里登记并同步 ai-docs/20261225-standing-rules.md「持久层白名单」表。created 2026-09-03 by Claude Fable 5.1
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it, assert } from "./runner.mjs";

const ALLOW = {
  "src/device-kv.ts": "localStorage：device 层标量唯一器官（imeEnabled / softKeyboard / keyboardFace / formulaKeys / fontScale / voiceModelSource / lang / lastOpen / gallery-folder / last-scene / diag-log 黑匣子环；voiceEnabled 为死键）",
  "src/pwa-shell.ts": "Cache Storage：forceReset 只清自己前缀（xiaoheiwu-）的壳缓存；兄弟 app 的缓存和 pwa-models 不碰",
  "src/asr/worker.ts": "Cache Storage `pwa-models`：语音模型包（可再生派生缓存，user 2026-09-03 批）",
  "src/factory-reset.ts": "还原出厂设置：indexedDB.deleteDatabase（RIME 的 ime / /rime）+ 清本 app 的缓存（xiaoheiwu- 前缀的壳缓存 + pwa-models 里本 app 认得的包；store 命名空间走库 maintenance 口子）",
  "service-worker.js": "Cache Storage `xiaoheiwu-<hash>`：app 壳预缓存 + 运行时缓存",
  "vendor/msal/msal-browser.min.js": "MSAL token 缓存（IDB/localStorage/sessionStorage）：由 @internal/store 的 auth 配置驱动，app 不直接调",
  "vendor/my-rime/worker.js": "RIME worker 自持 IDB（词典缓存 + IDBFS /rime）：第三方派生缓存，可再生；user 追认待记",
  "vendor/my-rime/dist/rime.js": "RIME 的 emscripten 胶水（IDBFS 实现，同上一条）",
};
const TOKEN = /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|\bIDBFS\b|\bcaches\.(open|keys|delete|match)\b|navigator\.storage\b/;
const ROOTS = ["src", "vendor", "probe"];
const FILES = ["service-worker.js"];

function* walk(dir) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) yield* walk(p); else if (/\.(ts|js|mjs)$/.test(f) && !f.endsWith(".d.ts")) yield p; } }
function hitsIn(p) {
  const out = [];
  readFileSync(p, "utf8").split("\n").forEach((line, i) => {
    if (/^\s*\/\//.test(line)) return;
    const code = line.replace(/\/\/(?![^"'`]*["'`]\s*[,;)]).*$/, "");   // 剥行尾注释（URL 里的 // 在引号内，不剥）
    if (TOKEN.test(code)) out.push(i + 1);
  });
  return out;
}

describe("storage-whitelist", () => {
  it("碰持久层的文件全在显式白名单里（src / vendor / probe / service-worker.js）", () => {
    const bad = [];
    const files = [...FILES, ...ROOTS.flatMap((r) => [...walk(r)])].map((p) => p.replace(/\\/g, "/"));
    for (const p of files) {
      const h = hitsIn(p);
      if (h.length && !(p in ALLOW)) bad.push(`${p} (lines ${h.slice(0, 5).join(",")}${h.length > 5 ? "…" : ""})`);
    }
    assert(bad.length === 0, "files touching persistent storage without a whitelist entry:\n" + bad.join("\n"));
  });
  it("白名单里没有幽灵条目（文件存在且确实碰持久层）", () => {
    const ghosts = Object.keys(ALLOW).filter((p) => { try { return hitsIn(p).length === 0; } catch { return true; } });
    assert(ghosts.length === 0, "whitelist entries that no longer touch storage (prune): " + ghosts.join(", "));
  });
  // 库里替 app 开的 IDB（上面的 token 扫不到——indexedDB 在 tgz 里）：按把手名登记。2026-10-17 by Claude Opus 5.5
  //   `@internal/encryption` createPasswordKeeper = IDB `webxiaoheiwu-remember`（在这台设备上记住密码，≤ 30 天；user 2026-10-17 批）。
  //   建 = 只在 src/encryption.ts；递 = 只在组装点 src/app.ts；用 = 只在 src/remember-password.ts（注入进来的，不认这个名字）。
  const LIB_HANDLES = { createPasswordKeeper: ["src/encryption.ts"], passwordKeeper: ["src/encryption.ts", "src/app.ts"] };
  it("库持有的 IDB（记住密码）只经登记过的接缝", () => {
    const bad = [];
    for (const p of [...walk("src")].map((x) => x.replace(/\\/g, "/"))) {
      const code = readFileSync(p, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "")).join("\n");   // 注释里提到不算
      for (const [name, allowed] of Object.entries(LIB_HANDLES)) if (new RegExp(`\\b${name}\\b`).test(code) && !allowed.includes(p)) bad.push(`${p}: ${name}`);
    }
    assert(bad.length === 0, "library-held IndexedDB handle used outside its seam:\n" + bad.join("\n"));
  });
});
