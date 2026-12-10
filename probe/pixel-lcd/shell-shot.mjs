// 截图：液晶屏塑料壳（12864 / 1602，白天 / 夜间，dpr 2，桌面和手机宽）。created 2026-12-10 by Claude Opus 5.5
//   用法：npm run build 之后 node probe/pixel-lcd/shell-shot.mjs [截图目录]
import { createRequire } from "node:module";
import http from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(new URL("../../../20260524 WeebPaint/package.json", import.meta.url))("playwright");
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const SHOTS = process.argv[2] ?? join(ROOT, "tmp/lcd"); await mkdir(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".wasm": "application/wasm" };
const srv = http.createServer(async (req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html"; try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { "Content-Type": MIME[extname(p)] ?? "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); } });
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
for (const [font, w, h, theme] of [["pixel3w", 1100, 800, "day"], ["pixel3w", 1100, 800, "night"], ["pixel", 390, 760, "day"], ["pixel3w", 390, 760, "night"]]) {
  const browser = await chromium.launch({ args: ["--disable-gpu", "--force-device-scale-factor=2", `--window-size=${w},${h}`] });
  const page = await (await browser.newContext({ viewport: null })).newPage();
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`, { waitUntil: "load" });
  await page.waitForFunction(() => !!window.__xhw, null, { timeout: 15000 }); await page.evaluate(() => window.__xhw.fontReady);
  await page.evaluate((f) => { const r = document.querySelector(`#editorFontPicker input[value="${f}"]`); r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); }, font);
  await page.evaluate(() => { const e = document.querySelector("#editor"); e.value = "东凌衣机。Catsup慢慢没在多，快上岸了。\n第二行。"; e.dispatchEvent(new Event("input", { bubbles: true })); e.blur(); });
  await page.evaluate((th) => { if (th === "night") document.documentElement.dataset.theme = "night"; }, theme);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(SHOTS, `shell-${font}-${w}-${theme}.png`) });
  await browser.close();
}
srv.close();
