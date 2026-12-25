// 红线守卫（结构性，非行为）：接缝之外不得出现第二条存储/云路径。created 2026-09-03 by Claude Fable 5.1
//   白名单：src/app-store.ts（store 接缝）、src/device-kv.ts（localStorage 唯一器官）、src/ime.ts（RIME worker 自持 IDB 属第三方派生缓存，代码里只是注释）。
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it, assert } from "./runner.mjs";

const SEAM = new Set(["src/app-store.ts", "src/device-kv.ts", "src/config.ts", "src/factory-reset.ts"]);   // config = 常量 SSoT（URL/路径字符串，不是访问）；factory-reset = 还原出厂深清（RIME IDB 删库 + 清 Cache，抄 WeebPaint）
const BAD = [
  { re: /\blocalStorage\b/, why: "raw localStorage" },
  { re: /\bindexedDB\b|\bIDBDatabase\b/, why: "raw IndexedDB" },
  { re: /PublicClientApplication|msal-browser|loginRedirect|acquireToken/, why: "raw MSAL" },
  { re: /graph\.microsoft\.com|login\.microsoftonline\.com/, why: "raw Graph/AAD URL" },
  { re: /\bcaches\.(open|keys|delete)\b/, why: "Cache Storage outside SW/pwa-shell" },
];
const ALLOW_CACHES = new Set(["src/pwa-shell.ts", "src/asr/worker.ts", "src/factory-reset.ts"]);   // worker：模型包缓存 pwa-models（可再生派生缓存，user 2026-09-03 批）
// 黄线区按文件和外部 API / 服务分别登记（ADR-0020）。下载模型的权限不包括其他用途。
// 这是源码检查，只能识别下面列出的写法，不能证明运行时数据去了哪里。
const NETWORK_REFS = [
  /\b(?:webkit)?SpeechRecognition\b/g,
  /api\.groq\.com|api\.openai\.com|speech\.googleapis|cognitiveservices|deepgram|assemblyai/g,
  /(?<=new )WebSocket(?=\()|XMLHttpRequest|sendBeacon/g,
  /\bfetch(?=\((?!\s*(?:["'`]\.\/|VENDOR_)))/g,
];
const ALLOW_NET = new Map([
  ["src/asr/worker.ts", ["fetch"]],   // 模型分片下载
]);
function unlisted(line, allowed = []) {
  return NETWORK_REFS.flatMap(re => line.match(re) ?? []).filter(name => !allowed.includes(name));
}
function* walk(dir) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) yield* walk(p); else if (/\.ts$/.test(f)) yield p; } }

describe("redline-guard", () => {
  it("src/ 里接缝之外零裸 localStorage / IDB / MSAL / Graph", () => {
    const hits = [];
    for (const p of walk("src")) {
      const rel = p.replace(/\\/g, "/");
      if (SEAM.has(rel)) continue;
      readFileSync(p, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;   // 注释行豁免（说明性提及）
        for (const { re, why } of BAD) {
          if (why.startsWith("Cache Storage") && ALLOW_CACHES.has(rel)) continue;
          if (re.test(line)) hits.push(`${rel}:${i + 1} [${why}] ${line.trim().slice(0, 100)}`);
        }
      });
    }
    assert(hits.length === 0, "red-line guard hits:\n" + hits.join("\n"));
  });
  it("黄线区：按登记范围检查，单独允许一项不会连带放行其他服务", () => {
    const sample = "new SpeechRecognition()";
    assert(unlisted(sample).length === 1);
    assert(unlisted(sample, ["SpeechRecognition"]).length === 0);
    assert(unlisted(sample, ["fetch"]).length === 1);
    assert(unlisted("new WebSocket(url)", ["fetch"]).includes("WebSocket"));
    assert(unlisted('fetch("https://api.openai.com/")', ["fetch"]).includes("api.openai.com"));
    assert(unlisted('fetch("./local.json")').length === 0);
  });
  it("黄线区：src/ 外部调用符合该文件登记的范围", () => {
    const hits = [];
    for (const p of walk("src")) {
      const rel = p.replace(/\\/g, "/");
      readFileSync(p, "utf8").split("\n").forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;
        for (const name of unlisted(line, ALLOW_NET.get(rel))) {
          hits.push(`${rel}:${i + 1} [unlisted: ${name}] ${line.trim().slice(0, 100)}`);
        }
      });
    }
    assert(hits.length === 0, "yellow-line guard hits:\n" + hits.join("\n"));
  });
  it("@internal/store 值级 import 只在 src/app-store.ts（+ src/identifiers.ts 只准拿纯函数 createIdentifiers）；@internal/encryption 只在 src/encryption.ts", () => {
    const hits = [];
    for (const p of walk("src")) {
      const rel = p.replace(/\\/g, "/");
      const src = readFileSync(p, "utf8");
      for (const m of src.matchAll(/^import\s+(type\s+)?[^;]*?from\s+["'](@internal\/(store|encryption))["']/gm)) {
        const isType = !!m[1];
        if (isType) continue;
        // src/identifiers.ts（v2.1.23，store 0.16 文档种类表）：只准值级拿 createIdentifiers（纯函数，不碰存储 / 云）——多拿一个名字就红
        if (m[2] === "@internal/store" && rel === "src/identifiers.ts") { const names = m[0].replace(/^import\s*\{|\}[\s\S]*$/g, "").split(",").map((x) => x.trim()).filter((x) => x && !x.startsWith("type ")); if (names.join(",") !== "createIdentifiers") hits.push(`${rel}: ${m[0]}（identifiers.ts 只准拿 createIdentifiers）`); continue; }
        if (m[2] === "@internal/store" && rel !== "src/app-store.ts") hits.push(`${rel}: ${m[0]}`);
        if (m[2] === "@internal/encryption" && rel !== "src/encryption.ts") hits.push(`${rel}: ${m[0]}`);
      }
      // @internal/reference-window（ADR-0016）：值级 import 只在 src/reference-host.ts（宿主适配层 = 唯一认识那个库的地方）
      for (const m of src.matchAll(/^import\s+(type\s+)?[^;]*?from\s+["']@internal\/reference-window(\/[a-z]+)?["']/gm)) {
        if (!m[1] && rel !== "src/reference-host.ts") hits.push(`${rel}: ${m[0]}`);
      }
    }
    assert(hits.length === 0, "seam violations:\n" + hits.join("\n"));
  });
  // 清缓存 / 还原出厂只许动自己的（家族 CLAUDE.md「共享模型库 · 命名与共享规矩」第 2 条；2026-10-01 by Claude Fable 5.1）：
  //   同域名下还有兄弟 app 的离线壳、pwa-models 里还有别的 app 下的包——不许「注销全部 service worker」，整个删缓存必须先按自己的前缀筛。
  it("src/ 里没有 getRegistrations()；caches.delete 都带自己前缀的筛子", () => {
    const hits = [];
    for (const p of walk("src")) readFileSync(p, "utf8").split("\n").forEach((l, i) => {
      const code = l.replace(/\/\/.*$/, "");
      if (/getRegistrations\s*\(/.test(code)) hits.push(`${p}:${i + 1}: getRegistrations()`);
      if (/\bcaches\s*\.\s*delete\s*\(/.test(code) && !/startsWith\(SHELL_CACHE_PREFIX\)/.test(code)) hits.push(`${p}:${i + 1}: caches.delete without the own-prefix filter`);
    });
    assert(hits.length === 0, "reset scope violations:\n" + hits.join("\n"));
  });
});
