// 无头探针：3 宽像素字体（TinyChinese 3w）+ 整面点阵屏（12864 那种）。created 2026-12-08 by Claude Fable 5.2
//   用法：npm run build 之后 node probe/pixel-lcd/lcd3w.mjs [截图目录]
//   3 宽字体里西文占 4 个点、汉字占 6 个点，一行按点数硬折。自己折的行（pixel-layout.ts）必须和浏览器文本框折的一样（光标、选区归文本框）。
//   每个设备像素比下：选「像素 12864」→ 核 ① 一批中英混排的随机文字，行数每一条都对得上（对不上液晶层会收起）；
//   ② 用一个和文本框同样式的 div 逐字量出浏览器把每个字放在哪一行、哪个位置，和自己排的逐字比；③ 行和行之间也有没亮的点；④ 截图。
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

const SHOW = "床前明月光，疑是地上霜。\n举头望明月，低头思故乡。\n\nHello, LCD 12864! The quick brown fox jumps over the lazy dog. 0123456789\n小黑屋的 3 宽 font 和中文 mixed 在一起，比如 PWA、iPad、Quest 3 这些缩写；E = mc^2，a ≤ b ± 1。\nmmmmWWWWiiii....    spaces    end";
// 固定种子的随机文字：汉字、西文词、数字、空格、标点、换行混着来
let seed = 20261208; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const HAN = "的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经";
const LAT = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const PUN = " ,.!?;:()-+=/'\"，。！？；：（）—…　";
const sample = () => { let s = ""; const n = 20 + Math.floor(rnd() * 400); while (s.length < n) { const r = rnd(); if (r < 0.4) s += HAN[Math.floor(rnd() * HAN.length)]; else if (r < 0.8) s += LAT[Math.floor(rnd() * LAT.length)]; else if (r < 0.97) s += PUN[Math.floor(rnd() * PUN.length)]; else s += "\n"; } return s; };
const SAMPLES = Array.from({ length: 40 }, sample);
const CASES = [{ dpr: 1, w: 1100, h: 800 }, { dpr: 1.75, w: 1000, h: 700 }, { dpr: 2, w: 744, h: 1000 }, { dpr: 1.25, w: 1100, h: 800 }, { dpr: 3, w: 390, h: 760 }, { dpr: 1.5, w: 900, h: 700 }];

for (const c of CASES) {
  const browser = await chromium.launch({ args: ["--disable-gpu", `--force-device-scale-factor=${c.dpr}`, `--window-size=${c.w},${c.h}`] });
  const tag = `dpr ${c.dpr}`;
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load" });
  await page.waitForFunction(() => !!window.__xhw, null, { timeout: 15000 }); await page.evaluate(() => window.__xhw.fontReady);
  await page.evaluate(() => { const r = document.querySelector('#editorFontPicker input[value="pixel3w"]'); r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForFunction(() => document.querySelector("#editor").classList.contains("lcd-ink"), null, { timeout: 15000 }).catch(() => {});
  const setText = async (text) => { await page.evaluate((t) => { const e = document.querySelector("#editor"); e.focus(); e.value = t; e.dispatchEvent(new Event("input", { bubbles: true })); }, text); await page.waitForTimeout(260); };
  const state = () => page.evaluate(() => { const e = document.querySelector("#editor"), cs = getComputedStyle(e); return { ink: e.classList.contains("lcd-ink"), pxw: document.body.dataset.pxw, family: cs.fontFamily, font: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), rows: Math.round(e.getBoundingClientRect().height / parseFloat(cs.lineHeight)), status: document.querySelector(".toast")?.textContent ?? "" }; });
  await setText(SHOW);
  let s = await state();
  check(`${tag}：选的是 3 宽那一款，正文由 canvas 画`, s.ink && s.pxw === "3" && /XHW Pixel 3w/.test(s.family), JSON.stringify(s));
  await page.screenshot({ path: join(SHOTS, `lcd3w-dpr${c.dpr}.png`) });

  // ② 逐字比：一个和文本框同宽、同样式的 div，每个字包一个 span，量浏览器把它放在第几行、离左边几个点；和画的那一层用的规则（西文 4 / 别的 6，按点数硬折）比
  const cmp = await page.evaluate((text) => {
    const e = document.querySelector("#editor"), cs = getComputedStyle(e);
    const d = document.createElement("div");
    for (const p of ["fontFamily", "fontSize", "lineHeight", "whiteSpace", "lineBreak", "overflowWrap", "wordBreak", "fontKerning", "fontVariantLigatures", "letterSpacing", "wordSpacing", "paddingLeft", "paddingRight", "boxSizing", "fontSynthesis"]) d.style[p] = cs[p];
    d.style.position = "absolute"; d.style.left = "0"; d.style.top = "0"; d.style.visibility = "hidden"; d.style.width = `${e.clientWidth}px`; d.style.textSpacingTrim = "space-all"; d.style.textAutospace = "no-autospace";
    const spans = [];
    for (const ch of text) { if (ch === "\n") { d.appendChild(document.createTextNode("\n")); spans.push(null); continue; } const sp = document.createElement("span"); sp.textContent = ch; d.appendChild(sp); spans.push(sp); }
    document.body.appendChild(d);
    const lh = parseFloat(cs.lineHeight), dot = parseFloat(cs.fontSize) / 8, x0 = d.getBoundingClientRect().left + parseFloat(cs.paddingLeft), y0 = d.getBoundingClientRect().top;
    const got = spans.map((sp) => { if (!sp) return null; const r = sp.getBoundingClientRect(); return [Math.round((r.top + r.height / 2 - y0) / lh - 0.5), (r.left - x0) / dot, r.width / dot]; });
    d.remove();
    return { got, width: Math.floor((e.clientWidth - 2 * parseFloat(cs.paddingLeft)) / dot / 6 + 1e-6) * 6, raw: (e.clientWidth - 2 * parseFloat(cs.paddingLeft)) / dot };
  }, SHOW);
  {
    const chars = Array.from(SHOW); let row = 0, x = 0, bad = null, n4 = 0;
    for (let i = 0; i < chars.length && !bad; i++) {
      if (chars[i] === "\n") { row++; x = 0; continue; }
      const [gr, gx, gw] = cmp.got[i], a = Math.round(gw); if (a === 4) n4++;
      if (a !== 4 && a !== 6) { bad = `char ${JSON.stringify(chars[i])} is ${gw} dots wide in the browser`; break; }
      if (x + a > cmp.width && x > 0) { row++; x = 0; }
      if (gr !== row || Math.abs(gx - x) > 0.26) bad = `char #${i} ${JSON.stringify(chars[i])}: browser row ${gr} x ${gx.toFixed(2)}, own row ${row} x ${x}`;
      x += a;
    }
    check(`${tag}：逐字位置和浏览器排的一样（一行 ${cmp.width} 个点，文本框内容宽 ${cmp.raw.toFixed(2)} 个点；西文 4 个点的有 ${n4} 个字）`, !bad && n4 > 50 && Math.abs(cmp.raw - cmp.width - 1) < 0.3, bad ?? "");
  }
  // ① 随机文字：行数每一条都对得上（对不上 = 液晶层收起）
  let off = 0, firstOff = "";
  for (const t of SAMPLES) { await setText(t); const q = await state(); if (!q.ink) { off++; if (!firstOff) firstOff = q.status + " :: " + JSON.stringify(t.slice(0, 60)); await page.waitForTimeout(300); } }
  check(`${tag}：${SAMPLES.length} 条随机中英混排，画的行数都等于文本框的行数`, off === 0, off ? `${off} 条没对上；第一条 ${firstOff}` : "");

  // ③ 整面点阵：行和行之间也有没亮的点（取第一块画布，看第 1 行和第 2 行之间那几排点）
  await setText(SHOW);
  const gap = await page.evaluate(() => {
    const cv = document.querySelector(".lcd-layer canvas:not(.lcd-caret)"), e = document.querySelector("#editor"); if (!cv) return null;
    const k = Math.round(parseFloat(getComputedStyle(e).fontSize) * devicePixelRatio / 8), lineDots = Math.round(parseFloat(getComputedStyle(e).lineHeight) * devicePixelRatio / k);
    const cx = cv.getContext("2d"), y = lineDots * k - 1 - Math.floor(k / 2), row = cx.getImageData(0, Math.max(0, y - (k > 1 ? 1 : 0)), cv.width, 1).data;
    let lit = 0; for (let i = 3; i < row.length; i += 4) if (row[i] > 0) lit++;
    return { lit, w: cv.width, k, lineDots, screen: document.body.classList.contains("lcd-screen") };
  });
  check(`${tag}：液晶屏开着，行和行之间那一排也有点`, gap && gap.screen && gap.lit > gap.w * 0.5, JSON.stringify(gap));
  // 光标：在西文字前面 = 3 个点宽
  const caret = await page.evaluate(() => { const e = document.querySelector("#editor"); const at = e.value.indexOf("Hello"); e.focus(); e.setSelectionRange(at, at); e.dispatchEvent(new Event("select", { bubbles: true })); const c = document.querySelector(".lcd-layer .lcd-caret"); const k = Math.round(parseFloat(getComputedStyle(e).fontSize) * devicePixelRatio / 8); return { hidden: c.hidden, dots: c.width / k }; });
  check(`${tag}：光标在西文字前面 = 3 个点宽的下划线`, !caret.hidden && caret.dots === 3, JSON.stringify(caret));
  // 没亮的点铺到纸底，但不盖到页脚那一行（‹ 字数 ›）上（user 12-10 截图）
  await setText("短稿一行。Catsup");
  const foot = await page.evaluate(() => {
    const L = document.querySelector(".page > .lcd-layer"), f = document.querySelector(".page-foot-row"), e = document.querySelector("#editor");
    if (!L || !f || f.getBoundingClientRect().height === 0) return null;
    return { layerBottom: L.getBoundingClientRect().bottom, footTop: f.getBoundingClientRect().top, textBottom: e.getBoundingClientRect().bottom };
  });
  check(`${tag}：短稿时点铺过正文、停在页脚上面`, foot && foot.layerBottom <= foot.footTop + 0.5 && foot.layerBottom > foot.textBottom + 1, JSON.stringify(foot));
  await page.screenshot({ path: join(SHOTS, `lcd3w-short-dpr${c.dpr}.png`) });
  check(`${tag}：没有报错`, errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
}
srv.close();
console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
