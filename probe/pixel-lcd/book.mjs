// 无头探针：像素字体在书里——章节名对齐格子、也用点阵画；光标是下划线；选区反显；液晶屏开着时「写字线」藏起来；夜间配色。created 2026-12-07 by Claude Opus 5.5
//   用法：npm run build 之后，在仓目录里 node probe/pixel-lcd/book.mjs [截图目录]
import { createRequire } from "node:module";
import http from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { join, extname } from "node:path";
const ROOT = process.cwd();
const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs"); ensureZipLoaded();
const { zipPack } = await import(ROOT + "/src/zip.ts");
const { chromium } = createRequire(join(ROOT, "../20260524 WeebPaint/package.json"))("playwright");
const SHOTS = process.argv[2] ?? join(ROOT, "tmp/lcd"); await mkdir(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".wasm": "application/wasm" };
const srv = http.createServer(async (req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html"; try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { "Content-Type": MIME[extname(p)] ?? "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); } });
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
let failed = 0; const check = (name, ok, detail = "") => { if (!ok) failed++; console.log(`${ok ? "✓" : "✗"} ${name}${detail ? "  " + detail : ""}`); };

const body = "床前明月光，疑是地上霜。\n举头望明月，低头思故乡。\n\n春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。";
const files = { "静夜思.txt": body };
const book = await zipPack([
  { path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 3, minor: 0, patch: 0, wroteWith: "v3.1.6", trunk: ["静夜思.txt"], order: {}, pages: { "静夜思.txt": { links: [], created: 1, modified: 1 } } }) },
  ...Object.entries(files).map(([n, data]) => ({ path: "pages/" + n, data })),
  { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify({ version: 1, minor: 2, patch: 0, last: "静夜思.txt", back: [], font: "pixel" }) },
]);
const data = Buffer.from(await book.arrayBuffer()).toString("base64");

for (const dpr of (process.env.DPRS ?? "2,1.75").split(",").map(Number)) {
  const tag = `dpr ${dpr}`;
  const browser = await chromium.launch({ args: ["--disable-gpu", `--force-device-scale-factor=${dpr}`, "--window-size=900,760"] });
  const page = await (await browser.newContext({ viewport: null })).newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (/lcd/.test(m.text())) console.log("  console:", m.text()); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`, { waitUntil: "load" });
  await page.waitForFunction(() => !!window.__xhw, null, { timeout: 15000 }); await page.evaluate(() => window.__xhw.fontReady);
  for (let i = 0; i < 10; i++) {   // 开机还没走完时打开会被顶掉：没开成就隔一会儿再试
    await page.evaluate(({ data }) => { const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)); void window.__xhw.openLocalBook({ fileName: "诗.webxiaoheiwu.zip", canWriteBack: true, read: async () => new Blob([bytes]), write: async () => "written" }); }, { data });
    if (await page.waitForFunction(() => window.__xhw.project.active(), null, { timeout: 2000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => window.__xhw.project.active() && document.querySelector("#editor").classList.contains("lcd-ink") && document.querySelector("#nodeTitle").classList.contains("lcd-ink"), null, { timeout: 30000 }).catch(async () => console.log("  waited 30 s; state:", await page.evaluate(() => ({ active: window.__xhw.project.active(), font: document.body.dataset.font, ink: document.querySelector("#editor").classList.contains("lcd-ink"), title: document.querySelector("#nodeTitle").classList.contains("lcd-ink"), toast: document.querySelector(".toast").textContent }))));
  const geo = await page.evaluate(() => {
    const e = document.querySelector("#editor"), t = document.querySelector("#nodeTitle"), cs = getComputedStyle(e), tcs = getComputedStyle(t);
    const x0 = e.getBoundingClientRect().left + e.clientLeft + parseFloat(cs.paddingLeft), cell = parseFloat(cs.fontSize) * 0.75;
    const tx = t.getBoundingClientRect().left + parseFloat(tcs.paddingLeft);
    const layers = [...document.querySelectorAll(".lcd-layer")].map((l) => ({ hidden: l.hidden, left: l.getBoundingClientRect().left, canvases: l.querySelectorAll("canvas:not(.lcd-caret)").length }));
    const L0 = document.querySelectorAll(".lcd-layer")[0], cols = L0 ? Math.round(parseFloat(L0.style.width) / cell) : -1;
    return { bodyInk: e.classList.contains("lcd-ink"), titleInk: t.classList.contains("lcd-ink"), offCells: (tx - x0) / cell, cols, n: [...t.value].length, layers, lh: parseFloat(cs.lineHeight), font: parseFloat(cs.fontSize), align: tcs.textAlign };
  });
  console.log("  toast:", await page.evaluate(() => document.querySelector(".toast").textContent), await page.evaluate(() => { const e = document.querySelector("#editor"); return { h: e.clientHeight, sh: e.scrollHeight, lh: getComputedStyle(e).lineHeight, w: e.clientWidth, pad: getComputedStyle(e).paddingLeft, val: e.value.length }; }));
  check(`${tag}：正文和章节名都由 canvas 画`, geo.bodyInk && geo.titleInk && geo.layers.every((l) => !l.hidden && l.canvases > 0), JSON.stringify(geo.layers));
  check(`${tag}：章节名左边空的是整数格、落在正文的格子上（${geo.offCells.toFixed(3)} 格，一行 ${geo.cols} 格、标题 ${geo.n} 字）`, Math.abs(geo.offCells - Math.round(geo.offCells)) < 0.02 && Math.round(geo.offCells) === Math.floor((geo.cols - geo.n) / 2), JSON.stringify(geo));
  check(`${tag}：行高 = 10 个字像素（20 字档）`, Math.abs(geo.lh / (geo.font / 8) - 10) < 0.05, `${geo.lh} / ${geo.font}`);
  // 光标：第二行第 3 个字后面
  await page.evaluate(() => { const e = document.querySelector("#editor"); e.focus(); e.setSelectionRange(16, 16); });
  await page.waitForTimeout(250);
  const car = await page.evaluate(() => {
    const c = document.querySelector(".lcd-caret:not([hidden])"), e = document.querySelector("#editor"), l = c?.parentElement;
    if (!c) return null;
    const cell = parseFloat(getComputedStyle(e).fontSize) * 0.75, lh = parseFloat(getComputedStyle(e).lineHeight), r = c.getBoundingClientRect(), lr = l.getBoundingClientRect();
    return { col: (r.left - lr.left) / cell, row: Math.floor((r.top - lr.top) / lh), w: r.width / cell, nativeCaret: getComputedStyle(e).caretColor, blink: getComputedStyle(c).animationName };
  });
  check(`${tag}：光标是第 2 行第 4 格下面的一条下划线、在闪，浏览器自己的光标透明`, car && Math.abs(car.col - 3) < 0.01 && car.row === 1 && Math.abs(car.w - 5 / 6) < 0.01 && /0, 0, 0, 0|transparent/.test(car.nativeCaret) && /^lcd-blink-[ab]$/.test(car.blink), JSON.stringify(car));
  await page.evaluate(() => { const c = document.querySelector(".lcd-caret"); c.style.animation = "none"; });
  await page.screenshot({ path: join(SHOTS, `book-caret-dpr${dpr}.png`) });
  // 选区：第 1 行第 6 格到第 2 行第 3 格
  await page.evaluate(() => { const e = document.querySelector("#editor"); e.setSelectionRange(5, 16); });
  await page.waitForTimeout(250);
  const selShot = await page.evaluate(() => ({ caretHidden: document.querySelector("#editor").parentElement.querySelector(".lcd-caret")?.hidden ?? [...document.querySelectorAll(".lcd-caret")].every((c) => c.hidden) }));
  check(`${tag}：有选区时不画光标`, selShot.caretHidden !== false);
  await page.screenshot({ path: join(SHOTS, `book-selection-dpr${dpr}.png`) });
  // 设置：液晶屏开着时「写字线」藏着；关掉就露
  const rows = await page.evaluate(async () => {
    const r = () => ({ ruled: document.querySelector("#ruledLinesToggle").closest("label").hidden, lcd: document.querySelector("#lcdScreenRow").hidden, sec: document.querySelector("#readingModeSection summary").textContent });
    const a = r(); const t = document.querySelector("#lcdScreenToggle"); t.checked = false; t.dispatchEvent(new Event("change", { bubbles: true })); await new Promise((x) => setTimeout(x, 100));
    const b = r(); t.checked = true; t.dispatchEvent(new Event("change", { bubbles: true })); return { a, b };
  });
  check(`${tag}：液晶屏开着时「写字线」藏着、关了露出来；节名「显示」`, rows.a.ruled && !rows.a.lcd && !rows.b.ruled && rows.a.sec === "显示", JSON.stringify(rows));
  // 夜间 + 液晶屏关
  await page.evaluate(async () => {
    const pick = (v) => { const r = document.querySelector(`#themePicker input[value="${v}"]`); r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); };
    pick("night"); const t = document.querySelector("#lcdScreenToggle"); t.checked = false; t.dispatchEvent(new Event("change", { bubbles: true }));
    const e = document.querySelector("#editor"); e.focus(); e.setSelectionRange(5, 16);
  });
  await page.waitForTimeout(300);
  const night = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.querySelector(".page")).backgroundColor }));
  check(`${tag}：夜间配色`, night.theme === "night" && night.bg === "rgb(18, 17, 16)", JSON.stringify(night));
  await page.screenshot({ path: join(SHOTS, `book-night-dpr${dpr}.png`) });
  await page.evaluate(() => { window.__xhw.setSidebar?.(true); document.querySelector("#readingModeSection").open = true; });
  await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /settings|设置/.test(x.id + x.getAttribute("aria-label"))); b?.click(); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(SHOTS, `settings-night-dpr${dpr}.png`) });
  check(`${tag}：没有页面错误`, errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
}
srv.close();
console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
