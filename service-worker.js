// SW（v2，抄 WeebPaint service-worker.js，家族 content-hash 形）：整个站只剩 1 个 hash-named bundle，缓存失效自动通过文件名差异解决。
// created 2026-09-03 by Claude Fable 5.1
//   - install：fetch index.html → 抠出当前 bundle 文件名 → precache 入口 + bundle + statics（含 RIME 词典 ~15MB：离线写作是产品前提；stroke 6MB 是全拼反查的硬依赖，worker 清单要它）
//   - cache name = "xiaoheiwu-<bundleHash>"。新 bundle = 新 cache name；activate 清老的（含 v1 的 "xiaoheiwu-v81-…"）。
//   - prod(scope=/)：cache-first + 后台 revalidate（ETag 变了通知 page）；dev(scope 含 /dev/)：network-first（改完即见，离线回退缓存）。
//   - 7z-wasm / zip.js 不预缓存：用到才下，fetch handler 运行时缓存 → 用过一次即离线可用。

const STATIC_PRECACHE = [
  "./",
  "./index.html",
  "./boot-fatal.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./styles.css",
  "./vendor/internal-css/gallery.css",
  "./vendor/internal-css/workbench-elements.css",
  "./vendor/internal-css/whiteboard.css",
  "./vendor/html2canvas/html2canvas.min.js",
  // 公式（锁着的 Markdown 页，v4.0.4）：0.6 MB，断网也要看得见。排版那个包（CodeMirror）带内容 hash，在下面跟主包一起抠
  "./vendor/katex/katex.min.js",
  "./vendor/katex/katex.min.css",
  "./vendor/katex/fonts/KaTeX_AMS-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2",
  "./vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2",
  "./vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Main-Bold.woff2",
  "./vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2",
  "./vendor/katex/fonts/KaTeX_Main-Italic.woff2",
  "./vendor/katex/fonts/KaTeX_Main-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2",
  "./vendor/katex/fonts/KaTeX_Math-Italic.woff2",
  "./vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2",
  "./vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2",
  "./vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Script-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Size1-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Size2-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Size3-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Size4-Regular.woff2",
  "./vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2",
  "./vendor/zip-js/zip-full.min.js",   // 开书、存书都要它（v4.0.4 补）：以前靠联网开过一次书才进缓存，刚更新完就断网时一本书都打不开
  "./vendor/msal/msal-browser.min.js",
  "./vendor/my-rime/worker-guard.js",
  "./vendor/my-rime/worker.js",
  "./vendor/my-rime/dist/rime.js",
  "./vendor/my-rime/dist/rime.wasm",
  "./vendor/my-rime/dist/rime.data",
  "./vendor/rime-contrib/luna-pinyin/luna_pinyin.prism.bin",
  "./vendor/rime-contrib/luna-pinyin/luna_pinyin.reverse.bin",
  "./vendor/rime-contrib/luna-pinyin/luna_pinyin.schema.yaml",
  "./vendor/rime-contrib/luna-pinyin/luna_pinyin.table.bin",
  "./vendor/rime-contrib/double-pinyin/double_pinyin_mspy.prism.bin",
  "./vendor/rime-contrib/double-pinyin/double_pinyin_mspy.schema.yaml",
  "./vendor/rime-contrib/stroke/stroke.prism.bin",
  "./vendor/rime-contrib/stroke/stroke.reverse.bin",
  "./vendor/rime-contrib/stroke/stroke.schema.yaml",
  "./vendor/rime-contrib/stroke/stroke.table.bin",
];

let CACHE_NAME = "xiaoheiwu-boot";
const SCOPE_IS_DEV = self.location.pathname.includes("/dev/");
// 正式版和开发版在同一个网址下（2026-10-13 起 write.weebpaint.com/ 与 /dev/），Cache Storage 按网址共用：壳缓存名按范围分开，
//   否则一边 activate 就把另一边的离线壳删了、重启后还可能认错成另一边的缓存（2026-11-03 家族工单 D 命名空间核查查出，Claude Opus 5.5）。两种都以 xiaoheiwu- 开头，清缓存 / 还原出厂照旧一起清。
const OWN_PREFIX = SCOPE_IS_DEV ? "xiaoheiwu-dev-" : "xiaoheiwu-";
const isOwnCache = (k) => k !== "xiaoheiwu-boot" && k.startsWith(OWN_PREFIX) && (SCOPE_IS_DEV || !k.startsWith("xiaoheiwu-dev-"));
const SCOPE_PATH = self.location.pathname.replace(/[^/]*$/, "");   // SW 脚本所在目录 = 本 app 的路径前缀（scope 外的同源请求——如 /pwa-models/——一律不接管，审计 L5）

// SW 空闲被杀重启后顶层重跑，CACHE_NAME 会回落 "xiaoheiwu-boot" → 预缓存全成孤儿（审计 L4，家族级坑）。
// 从 caches.keys() 找回唯一的 xiaoheiwu-<hash>（activate 已清老的）。
let cacheNameResolved = null;
async function currentCacheName() {
  if (CACHE_NAME !== "xiaoheiwu-boot") return CACHE_NAME;
  if (!cacheNameResolved) cacheNameResolved = (async () => {
    const keys = (await caches.keys()).filter(isOwnCache);
    if (keys.length) CACHE_NAME = keys[keys.length - 1];
    return CACHE_NAME;
  })().finally(() => { cacheNameResolved = null; });
  return cacheNameResolved;
}

async function getCurrentBundleUrl() {
  const res = await fetch("./index.html", { cache: "no-store" });
  if (!res.ok) throw new Error("install: index.html fetch failed " + res.status);
  const html = await res.text();
  // <script type="module" src="./dist/xiaoheiwu-<hash>.mjs"></script>（bundle 名与 scripts/build.sh 一致）
  const m = html.match(/src="(\.\/dist\/xiaoheiwu-[a-z0-9-]+\.mjs)"/i);
  if (!m) throw new Error("install: entry ./dist/xiaoheiwu-*.mjs not found in index.html");
  // ASR worker（<meta name="asr-worker">，同为 content-hash）：随壳预缓存，模型包另住 Cache "pwa-models"（本 SW 不碰）
  const w = html.match(/<meta name="asr-worker" content="(\.\/dist\/asr-worker-[a-z0-9-]+\.js)"/i);
  // Markdown 的成品（<meta name="markdown-view">，同为 content-hash）：用到才取，但随壳预缓存，断网打开锁着的 Markdown 页也有
  const v = html.match(/<meta name="markdown-view" content="(\.\/dist\/markdown-view-[a-z0-9-]+\.mjs)"/i);
  // 白板（<meta name="whiteboard">）：同上
  const b = html.match(/<meta name="whiteboard" content="(\.\/dist\/whiteboard-[a-z0-9-]+\.mjs)"/i);
  return { html, bundleUrl: m[1], workerUrl: w ? w[1] : null, viewUrl: v ? v[1] : null, boardUrl: b ? b[1] : null };
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const { bundleUrl, workerUrl, viewUrl, boardUrl } = await getCurrentBundleUrl();
    const bundleHash = bundleUrl.match(/xiaoheiwu-([a-z0-9-]+)\.mjs/i)?.[1] || "boot";
    CACHE_NAME = `${OWN_PREFIX}${bundleHash}`;
    const cache = await caches.open(CACHE_NAME);
    const urls = [...STATIC_PRECACHE, bundleUrl, ...(workerUrl ? [workerUrl] : []), ...(viewUrl ? [viewUrl] : []), ...(boardUrl ? [boardUrl] : [])];   // .map 不预缓存（审计 L27）
    await Promise.all(urls.map((u) =>
      fetch(u, { cache: "no-store" })
        .then((r) => (r.ok ? cache.put(u, r) : null))
        .catch((err) => console.warn("[SW] precache miss", u, err.message)),
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => (isOwnCache(k) || k === "xiaoheiwu-boot") && k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

let updateAnnounced = false;
async function notifyUpdate(url) {
  if (updateAnnounced) return;
  updateAnnounced = true;
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const c of clients) c.postMessage({ type: "asset-updated", url });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(SCOPE_PATH)) return;   // 同源但 scope 外（模型包 /pwa-models/ 等）：不接管、不复制进壳缓存
  if (!SCOPE_IS_DEV && url.pathname.includes("/dev/")) return;
  const p = SCOPE_IS_DEV ? networkFirst(req) : cacheFirst(req);
  event.respondWith(req.mode === "navigate" ? withNoStore(p) : p);
});

// #60-A 同款（2026-09-09，对账 WeebPaint v0.14.4）：导航响应加 `Cache-Control: no-store` → WebKit 不把本页放进 bfcache（BackForwardCache.cpp
//   canCacheLocalFrame 明文项「HTTPS + no-store」）。为什么：登录 redirect 离场时旧页若被冻进 bfcache，会带着 IDB 事务把锁握到死、新页全挂。
//   ⚠ 只是 Safari 上的额外一层，正确性不押在它身上：store 0.12.1 的 pagehide 闸门 + app 的 pagehide 写门控才是承重层。只改导航响应的头。
async function withNoStore(p) {
  const r = await p;
  if (!(r instanceof Response)) return r;
  if (r.type === "opaqueredirect" || r.status < 200 || r.status > 599) return r;   // 跳转响应（301 / 302 → type opaqueredirect、status 0）原样交回，浏览器自己跟着跳——拿 status 0 重建 Response 抛 RangeError = 搬子域名后旧地址整次导航打不开（家族周账 F-28；2026-10-14 Claude Fable 5.1，同 MoonSinger v0.11.4）
  const h = new Headers();
  if (r.headers && typeof r.headers.forEach === "function") r.headers.forEach((v, k) => h.set(k, v));
  h.set("Cache-Control", "no-store");
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

async function cacheFirst(req) {
  const cache = await caches.open(await currentCacheName());
  const cached = await cache.match(req, { ignoreSearch: true });
  const networkPromise = fetch(req).then((resp) => {
    if (resp && resp.ok) {
      if (cached) {
        const cE = cached.headers.get("etag"), fE = resp.headers.get("etag");
        const cL = cached.headers.get("content-length"), fL = resp.headers.get("content-length");
        const changed = (cE && fE && cE !== fE) || (!cE && cL && fL && cL !== fL);
        if (changed) notifyUpdate(req.url).catch(() => {});
      }
      cache.put(req, resp.clone()).catch(() => {});
    }
    return resp;
  }).catch(() => null);
  if (cached) { networkPromise.catch(() => {}); return cached; }
  const resp = await networkPromise;
  if (resp) return resp;
  return navFallback(req, cache);
}

// dev：network-first 带超时（半开 TCP / 强制门户下 fetch 会永远挂着——WeebPaint v417/v421 教训：超时只用来把「永远挂」变「有界失败」）。
const NETWORK_FIRST_TIMEOUT_MS = self.__NETWORK_FIRST_TIMEOUT_MS ?? 60000;
async function networkFirst(req) {
  const cache = await caches.open(await currentCacheName());
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), NETWORK_FIRST_TIMEOUT_MS);
    let resp;
    try { resp = await fetch(req, { signal: ac.signal }); } finally { clearTimeout(timer); }
    if (resp && resp.ok) cache.put(req, resp.clone()).catch(() => {});
    return resp;
  } catch {
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    return navFallback(req, cache);
  }
}

async function navFallback(req, cache) {
  if (req.mode === "navigate") {
    const fallback = await cache.match("./index.html");
    if (fallback) return fallback;
  }
  return new Response("offline & not cached", { status: 503 });
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "skip-waiting") self.skipWaiting();
});
