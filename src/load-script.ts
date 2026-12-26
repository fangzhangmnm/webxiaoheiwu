// 惰性注入 vendored classic <script>（UMD 全局挂载型库：zip.js / 7z-wasm）。created 2026-09-03 by Claude Fable 5.1
// 同一 URL 只注入一次；已挂载（ready() 为真）直接返回。SW 的 fetch handler 对同源 GET 运行时缓存 → 用过一次即离线可用。
const _inflight = new Map<string, Promise<void>>();
export function loadClassicScript(url: string, ready: () => boolean): Promise<void> {
  if (ready()) return Promise.resolve();
  let p = _inflight.get(url);
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = url;
      s.onload = () => resolve();
      s.onerror = () => { _inflight.delete(url); reject(new Error(`script failed to load: ${url} (offline and never cached?)`)); };
      document.head.appendChild(s);
    });
    _inflight.set(url, p);
  }
  return p;
}
/** 用到才取的模块包（scripts/build.sh 打出来的 dist/<name>-<hash>.mjs，地址写在 index.html 的 <meta name>）。取不到就抛，下一次叫会真的再取。edited by Claude Code（会话 wxhw-kb5）2026-12-26：从 markdown/packages.ts 搬来，白板也用 */
export function lazyModule<M>(name: string): () => Promise<M> {
  let module: Promise<M> | null = null, failures = 0;
  return () => module ??= (async (): Promise<M> => {
    const path = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content;
    if (!path) throw new Error(`${name} meta missing`);
    const url = new URL(path, document.baseURI);
    if (failures) url.searchParams.set("try", String(failures));   // 取失败过的模块地址，浏览器在这一次打开里不会再去取：换个查询串才是真的再试（离线壳认地址不看查询串）
    return await import(url.href) as M;
  })().catch((e: unknown) => { module = null; failures++; throw e; });
}
