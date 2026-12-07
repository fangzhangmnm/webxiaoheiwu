// 无头探针：像素字体（TinyChinese）+ 液晶屏。created 2026-12-07 by Claude Fable 5.2
//   用法：npm run build 之后 node probe/pixel-lcd/lcd.mjs [截图目录]
//   每个设备像素比下：选像素字体 → 写一段字 → 核：正文由 canvas 画（文本框的字透明）、画的行数 = 文本框的行数、
//   截图里正文区的每个像素都正好是 底色 / 没亮的点 / 亮的点 / 缝的混色 之一（一个字像素 = 整数个物理像素，没有糊边）、
//   表情进来 = 退回浏览器排字并说一句、删掉 = 回来、关掉液晶屏 = 没有没亮的点。
import { createRequire } from "node:module";
import http from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const wpRequire = createRequire(new URL("../../../20260524 WeebPaint/package.json", import.meta.url));
const { chromium } = wpRequire("playwright");
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const SHOTS = process.argv[2] ?? join(ROOT, "tmp/lcd"); await mkdir(SHOTS, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".wasm": "application/wasm" };
const srv = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { "Content-Type": MIME[extname(p)] ?? "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed++; console.log(`${ok ? "✓" : "✗"} ${name}${detail ? "  " + detail : ""}`); };

const TEXT = "床前明月光，疑是地上霜。\n举头望明月，低头思故乡。\n\nHello, LCD 1602! 0123456789\n小黑屋把原来的像素字体换成新的五乘七像素字体，这个字体一直在更新所以不应该留旧的。液晶屏的效果看一下怎么做。" + "春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。".repeat(6);
const CASES = [{ dpr: 1, w: 1100, h: 800 }, { dpr: 1.75, w: 1000, h: 700 }, { dpr: 2, w: 744, h: 1000 }, { dpr: 1.25, w: 1100, h: 800 }, { dpr: 3, w: 390, h: 760 }];
// 设备像素比用启动参数给（--force-device-scale-factor）：和真机一样是真的缩放。Playwright 的 deviceScaleFactor 是模拟的，
//   ResizeObserver 的 device-pixel-content-box 在模拟下报的是 CSS 像素，验不了这条路。
for (const c of CASES) {
  const browser = await chromium.launch({ args: ["--disable-gpu", `--force-device-scale-factor=${c.dpr}`, `--window-size=${c.w},${c.h}`] });
  const tag = `dpr ${c.dpr}`;
  const ctx = await browser.newContext({ viewport: null });   // 不设视口：一设就成了模拟，像素比被盖回 1
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load" });
  await page.waitForFunction(() => !!window.__xhw, null, { timeout: 15000 }); await page.evaluate(() => window.__xhw.fontReady);
  await page.evaluate(() => { const r = document.querySelector('#editorFontPicker input[value="pixel"]'); r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForFunction(() => document.querySelector("#editor").classList.contains("lcd-ink"), null, { timeout: 15000 }).catch(() => {});
  await page.evaluate((text) => { const e = document.querySelector("#editor"); e.focus(); e.value = text; e.dispatchEvent(new Event("input", { bubbles: true })); }, TEXT);
  await page.waitForTimeout(400);
  const st = async () => page.evaluate(() => {
    const e = document.querySelector("#editor"), cs = getComputedStyle(e), layer = document.querySelector(".lcd-layer");
    const cvs = [...layer.querySelectorAll("canvas:not(.lcd-caret)")];
    return { ink: e.classList.contains("lcd-ink"), fill: cs.webkitTextFillColor, font: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), h: e.getBoundingClientRect().height, rect: (() => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })(),
      tiles: cvs.length, cw: cvs[0]?.width ?? 0, ch: cvs[0]?.height ?? 0, crect: cvs[0] ? (() => { const r = cvs[0].getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })() : null,
      status: document.querySelector(".toast")?.textContent ?? "", dpr: devicePixelRatio, screen: document.body.classList.contains("lcd-screen"), padR: cs.paddingRight };
  });
  await page.screenshot({ path: join(SHOTS, `lcd-dpr${c.dpr}.png`) });
  await page.addStyleTag({ content: "body.lcd-screen .page { box-shadow: none !important; }" });   // 取色时先去掉四周压暗（它是盖在底色上的渐变）
  let s = await st();
  check(`${tag}：设备像素比是真的`, Math.abs(s.dpr - c.dpr) < 0.01, `devicePixelRatio ${s.dpr}`);
  const k = Math.round(s.font * c.dpr / 8);
  check(`${tag}：正文由 canvas 画（文本框的字透明）`, s.ink && /rgba\(0, 0, 0, 0\)|transparent/.test(s.fill) && s.tiles > 0, JSON.stringify({ ink: s.ink, fill: s.fill, tiles: s.tiles }));
  check(`${tag}：字号 = 8 × ${k} 个物理像素`, Math.abs(s.font * c.dpr - 8 * k) < 0.01, `font ${s.font}`);
  check(`${tag}：画布像素 = 它占的物理像素`, s.crect && Math.abs(s.crect.w * c.dpr - s.cw) < 1.01 && Math.abs(s.crect.h * c.dpr - s.ch) < 1.01, JSON.stringify({ cw: s.cw, ch: s.ch, css: s.crect }));
  const pngSize = (b) => ({ w: b.readUInt32BE(16), h: b.readUInt32BE(20) });
  const full = await page.screenshot();
  const vw = await page.evaluate(() => innerWidth);
  check(`${tag}：截图是物理像素（${pngSize(full).w}×${pngSize(full).h}）`, Math.abs(pngSize(full).w - vw * c.dpr) <= 2);
  // 正文区截图里的颜色：只该有 底 / 没亮的点 / 亮的点 / 缝的混色（缝 = 点的颜色按比例混进底色）
  const clipH = Math.min(s.rect.h, (await page.evaluate(() => innerHeight)) - s.rect.y - 4);
  const buf = await page.screenshot({ clip: { x: Math.ceil(s.rect.x), y: Math.ceil(s.rect.y), width: Math.floor(s.crect.w) - 1, height: Math.floor(clipH) - 1 } });
  const pal = await page.evaluate(async ({ b64, k }) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; const g = cv.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    const glass = [0xb9, 0xc9, 0x8a], off = [0xad, 0xbe, 0x7e], ink = [0x1d, 0x2a, 0x12];
    const seam = k >= 2 ? 0.1 * k : 0, fade = Math.min(1, seam), mix = (a) => a.map((v, i) => Math.round(v * (1 - fade) + glass[i] * fade));
    const allowed = [glass, off, ink, mix(off), mix(ink)];
    let bad = 0, n = 0; const counts = allowed.map(() => 0); let worst = null;
    for (let i = 0; i < d.length; i += 4) {
      n++; let best = 1e9, bi = -1;
      for (let a = 0; a < allowed.length; a++) { const q = allowed[a], dist = Math.max(Math.abs(d[i] - q[0]), Math.abs(d[i + 1] - q[1]), Math.abs(d[i + 2] - q[2])); if (dist < best) { best = dist; bi = a; } }
      if (best > 3) { bad++; if (!worst) worst = [d[i], d[i + 1], d[i + 2], (i / 4) % cv.width, Math.floor(i / 4 / cv.width)]; } else counts[bi]++;
    }
    return { n, bad, counts, worst, w: cv.width, h: cv.height };
  }, { b64: buf.toString("base64"), k });
  // 压暗的内阴影会盖到正文边上一点：容许少量像素偏色，但不能多
  check(`${tag}：正文区的像素都是整块的点（${pal.w}×${pal.h}，偏色 ${pal.bad}）`, pal.bad / pal.n < 0.002 && pal.counts[2] > 0 && pal.counts[1] > 0, JSON.stringify({ counts: pal.counts, worst: pal.worst }));
  // 文本框里那份看不见的字和画出来的字是不是叠在一起（光标、选区靠它）：把文本框的字填成红色再截一张，红字该落在画出来的亮点上
  await page.addStyleTag({ content: ".body.lcd-ink { -webkit-text-fill-color: rgb(255,0,0) !important; }" });
  const red = await page.screenshot({ clip: { x: Math.ceil(s.rect.x), y: Math.ceil(s.rect.y), width: Math.floor(s.crect.w) - 1, height: Math.floor(clipH) - 1 } });
  await page.evaluate(() => { [...document.querySelectorAll("style")].at(-1).remove(); });
  const ov = await page.evaluate(async ({ a64, b64 }) => {
    const load = async (x) => { const img = new Image(); img.src = "data:image/png;base64," + x; await img.decode(); const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; const g = cv.getContext("2d"); g.drawImage(img, 0, 0); return g.getImageData(0, 0, cv.width, cv.height); };
    const A = await load(a64), B = await load(b64); let redPx = 0, onInk = 0, inkPx = 0, covered = 0;
    for (let i = 0; i < A.data.length; i += 4) {
      const isInk = A.data[i] < 100 && A.data[i + 1] < 110, isRed = B.data[i] > 150 && B.data[i + 1] < 120 && B.data[i + 2] < 120;
      if (isInk) { inkPx++; if (isRed) covered++; }
      if (isRed) { redPx++; if (isInk) onInk++; }
    }
    return { redPx, onInk, inkPx, covered };
  }, { a64: buf.toString("base64"), b64: red.toString("base64") });
  check(`${tag}：文本框的字和画出来的字叠在一起（红字 ${(100 * ov.onInk / Math.max(1, ov.redPx)).toFixed(1)}% 落在亮点上，亮点 ${(100 * ov.covered / Math.max(1, ov.inkPx)).toFixed(1)}% 被盖住）`, ov.redPx > 0 && ov.onInk / ov.redPx > 0.6 && ov.covered / ov.inkPx > 0.6, JSON.stringify(ov));
  // 光标对得上格子：把光标放到第二行第 3 个字后面，量文本框自己算的位置（借孪生量法：用 selection 的 caret 无法直接读，这里核行数和整宽）
  const rowsDom = Math.round(s.h / s.lh);
  check(`${tag}：没有退回提示`, !/像素/.test(s.status), s.status);
  // 表情：退回浏览器排字
  await page.evaluate(() => { const e = document.querySelector("#editor"); e.value = e.value + "😀"; e.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.waitForTimeout(150); s = await st();
  check(`${tag}：有表情 → 退回浏览器排字、说一句`, !s.ink && s.tiles === 0 && /😀/.test(s.status), JSON.stringify({ ink: s.ink, tiles: s.tiles, status: s.status }));
  await page.evaluate(() => { const e = document.querySelector("#editor"); e.value = e.value.slice(0, -2); e.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.waitForTimeout(150); s = await st();
  check(`${tag}：删掉表情 → 回到 canvas`, s.ink && s.tiles > 0);
  // 等停手后的全文核对跑过（1.5 s）：行数对不上会退回
  await page.waitForTimeout(1900); s = await st();
  check(`${tag}：全文核对之后还在 canvas（画的行数 = 文本框的行数 ${rowsDom}）`, s.ink && !/行数/.test(s.status), s.status);
  // 长稿：只留屏幕附近的几块；滚到底，最后几行照样画着
  await page.evaluate((text) => { const e = document.querySelector("#editor"); e.value = (text + "\n").repeat(60); e.dispatchEvent(new Event("input", { bubbles: true })); }, TEXT);
  await page.waitForTimeout(2000);
  const t0 = await page.evaluate(() => document.querySelectorAll(".lcd-layer canvas:not(.lcd-caret)").length);
  const typing = await page.evaluate(async () => {   // 长稿末尾连打 20 个字：每次 input 同步花多久
    const e = document.querySelector("#editor"); const ts = [];
    for (let i = 0; i < 20; i++) { const a = performance.now(); e.value = e.value + "字"; e.dispatchEvent(new Event("input", { bubbles: true })); ts.push(performance.now() - a); }
    return { max: Math.max(...ts), avg: ts.reduce((x, y) => x + y, 0) / ts.length, len: e.value.length };
  });
  await page.evaluate(() => { const sc = document.querySelector("main.surface") ?? document.scrollingElement; sc.scrollTop = sc.scrollHeight; });
  await page.waitForTimeout(400);
  const end = await page.evaluate(() => {
    const cvs = [...document.querySelectorAll(".lcd-layer canvas:not(.lcd-caret)")], e = document.querySelector("#editor");
    const last = cvs.map((c) => c.getBoundingClientRect()).sort((a, b) => b.bottom - a.bottom)[0], er = e.getBoundingClientRect();
    const lr = document.querySelector(".lcd-layer").getBoundingClientRect(), sc = document.querySelector("main.surface") ?? document.scrollingElement, page = document.querySelector(".page").getBoundingClientRect();
    return { tiles: cvs.length, gap: er.bottom - lr.bottom, lastCovers: last.bottom >= er.bottom - 1, lcd: e.classList.contains("lcd-ink"), overflow: sc.scrollHeight - (page.bottom - sc.getBoundingClientRect().top + sc.scrollTop) };
  });
  await page.screenshot({ path: join(SHOTS, `long-end-dpr${c.dpr}.png`) });
  check(`${tag}：长稿（${typing.len} 字）只留屏幕附近的块（开头 ${t0} 块、滚到底 ${end.tiles} 块），最后一块贴着正文末尾`, end.lcd && t0 > 0 && t0 <= 12 && end.tiles > 0 && end.tiles <= 12 && Math.abs(end.gap) < 1 && end.lastCovers, JSON.stringify(end));
  console.log(`  ${tag}：长稿末尾打字，每次 input 同步 平均 ${typing.avg.toFixed(1)} ms，最长 ${typing.max.toFixed(1)} ms`);
  await page.evaluate((text) => { const e = document.querySelector("#editor"); e.value = text; e.dispatchEvent(new Event("input", { bubbles: true })); (document.querySelector("main.surface") ?? document.scrollingElement).scrollTop = 0; }, TEXT);
  await page.waitForTimeout(300);
  // 纸被挤窄、窗口大小没变（开机的罩收起、侧栏、滚动条）：格子跟着重算，不退回、画的和文本框对得上
  const narrow = await page.evaluate(async () => {
    const e = document.querySelector("#editor"), p = document.querySelector(".page"), L = () => document.querySelector(".lcd-layer");
    const cell = () => parseFloat(getComputedStyle(e).fontSize) * 0.75, cols = () => Math.round(parseFloat(L().style.width) / cell());
    const fits = () => { const cs = getComputedStyle(e); const inner = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); return Math.floor(inner / cell() + 1e-6); };
    const before = { cols: cols(), fits: fits() };
    p.style.maxWidth = `${p.getBoundingClientRect().width - 3 * cell()}px`; await new Promise((r) => setTimeout(r, 300));
    const narrowed = { cols: cols(), fits: fits(), ink: e.classList.contains("lcd-ink") };
    p.style.maxWidth = ""; await new Promise((r) => setTimeout(r, 300));
    return { before, narrowed, back: { cols: cols(), fits: fits(), ink: e.classList.contains("lcd-ink") }, toast: document.querySelector(".toast").textContent };
  });
  check(`${tag}：纸被挤窄又放宽（窗口大小没变）：格数跟着变、一直在 canvas、没有「行数对不上」`, narrow.narrowed.ink && narrow.back.ink && narrow.narrowed.cols === narrow.narrowed.fits && narrow.back.cols === narrow.back.fits && narrow.narrowed.cols < narrow.before.cols && !/行数/.test(narrow.toast), JSON.stringify(narrow));
  // 关液晶屏：没有没亮的点，纸回到原来的颜色
  await page.evaluate(() => { const t = document.querySelector("#lcdScreenToggle"); t.checked = false; t.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForTimeout(200); s = await st();
  await page.screenshot({ path: join(SHOTS, `plain-dpr${c.dpr}.png`) });
  check(`${tag}：关掉液晶屏 → 还是 canvas 画、纸不是屏`, s.ink && !s.screen);
  check(`${tag}：没有页面错误`, errors.length === 0, errors.slice(0, 3).join(" | "));
  await ctx.close(); await browser.close();
}
srv.close();
console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
