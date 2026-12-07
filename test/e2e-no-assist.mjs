// 实页测试：全 app 关掉浏览器 / 插件拿走正文的辅助（v3.1.10，user 2026-12-07「wxhw 全app关，这是非常无法容忍的隐私问题」「建议做成小黑屋项目的家规，以及做好测试」）。
// 真开页面逐个核：每个能打字的框都带着关掉的开关；后来才加进来的框（面板、书库、小窗）也带着；口令面板给密码管理器的 autocomplete 不被覆盖。
// 用法：npm run e2e:no-assist（需先 build）。playwright 借 WeebPaint devDep（同 boot-smoke）。created 2026-12-07 by Claude Opus 5.5
import { createRequire } from "node:module";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const wpRequire = createRequire(new URL("../../20260524 WeebPaint/package.json", import.meta.url));
const { chromium } = wpRequire("playwright");
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".map": "application/json" };
const srv = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { "Content-Type": MIME[extname(p)] ?? "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed++; console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : "  " + detail}`); };

// 页面里跑的核对：返回不合格的元素
const AUDIT = () => {
  const want = { writingsuggestions: "false", spellcheck: "false", translate: "no", "data-gramm": "false", "data-gramm_editor": "false", "data-enable-grammarly": "false", "data-lt-active": "false", autocorrect: "off", autocapitalize: "off" };
  const NT = new Set(["checkbox", "radio", "range", "file", "color", "button", "submit", "reset", "image", "hidden"]);
  window.__auditNoAssist = (doc = document) => {
    const els = [...doc.querySelectorAll("textarea, input, [contenteditable]")].filter((e) =>
      e.tagName === "TEXTAREA" || (e.tagName === "INPUT" ? !NT.has((e.getAttribute("type") || "text").toLowerCase()) : e.getAttribute("contenteditable") !== "false"));
    const bad = els.filter((e) => Object.entries(want).some(([k, v]) => e.getAttribute(k) !== v)
      || ((e.tagName === "INPUT" || e.tagName === "TEXTAREA") && !e.hasAttribute("autocomplete"))
      || e.writingSuggestions === true || e.spellcheck === true);
    return { n: els.length, bad: bad.map((e) => e.id || e.className || e.outerHTML.slice(0, 80)) };
  };
};

const browser = await chromium.launch({ args: ["--disable-gpu"] });
const page = await browser.newPage();
await page.addInitScript(() => { try { localStorage.setItem("webxiaoheiwu-7c2e9a41b3d05f68:imeEnabled", "0"); } catch {} });
await page.addInitScript(AUDIT);
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e)));
const tick = () => page.evaluate(() => new Promise((r) => setTimeout(r, 0)));
try {
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load" });
  await page.waitForFunction(() => !!window.__xhw, null, { timeout: 15000 });

  const root = await page.evaluate(() => ({ ws: document.documentElement.getAttribute("writingsuggestions"), sp: document.documentElement.getAttribute("spellcheck"), tr: document.documentElement.getAttribute("translate"), meta: !!document.querySelector('meta[name="google"][content="notranslate"]') }));
  check("根元素：AI 写作建议 / 拼写 / 翻译都关、带 notranslate", root.ws === "false" && root.sp === "false" && root.tr === "no" && root.meta, JSON.stringify(root));

  const a0 = await page.evaluate(() => window.__auditNoAssist());
  check(`开机：页面上 ${a0.n} 个能打字的框全带开关`, a0.n >= 5 && a0.bad.length === 0, JSON.stringify(a0));
  const props = await page.evaluate(() => ["editor", "nodeTitle", "advInput"].map((id) => { const e = document.getElementById(id); return `${id}:${e.spellcheck}:${e.writingSuggestions}`; }));
  check("三个编辑框：浏览器认的 spellcheck / writingSuggestions 都是关", props.every((s) => s.endsWith(":false:false") || s.endsWith(":false:undefined")), props.join(" "));

  const keep = await page.evaluate(() => document.getElementById("sheetUser").getAttribute("autocomplete"));
  check("口令面板的账号框 autocomplete=username 不被覆盖（记住密码靠它）", keep === "username", String(keep));

  await page.evaluate(() => { const x = document.createElement("div"); x.id = "lateBox"; x.innerHTML = '<input type="search" id="lateA"><textarea id="lateB"></textarea><div contenteditable="true" id="lateC"></div><input type="checkbox" id="lateD">'; document.body.append(x); });
  await tick();
  const a1 = await page.evaluate(() => window.__auditNoAssist());
  check("后加进来的输入框 / 编辑区自动补上", a1.bad.length === 0, JSON.stringify(a1.bad));
  const cb = await page.evaluate(() => document.getElementById("lateD").hasAttribute("writingsuggestions"));
  check("勾选框不碰", cb === false);

  await page.evaluate(() => { const d = document.getElementById("lateD"); d.type = "text"; });
  await tick();
  const a2 = await page.evaluate(() => document.getElementById("lateD").getAttribute("spellcheck"));
  check("勾选框被改成文本框时补上", a2 === "false", String(a2));
  await page.evaluate(() => document.getElementById("lateBox").remove());

  await page.evaluate(() => window.__xhw.drawer.open("active")); await page.waitForTimeout(400);
  const a3 = await page.evaluate(() => window.__auditNoAssist());
  check(`书库开着：${a3.n} 个框全带开关`, a3.bad.length === 0, JSON.stringify(a3.bad));
  await page.evaluate(() => window.__xhw.drawer.open("settings")); await page.waitForTimeout(300);
  const a4 = await page.evaluate(() => window.__auditNoAssist());
  check(`设置开着：${a4.n} 个框全带开关`, a4.bad.length === 0, JSON.stringify(a4.bad));
  await page.evaluate(() => window.__xhw.drawer.close());

  // 小窗 = 另一个 document（Document PiP 在无头里开不了，用同源 iframe 的 document 代替；pip.ts 调的是同一个 shieldDocument，结构守卫核那一处接线）
  const pipDoc = await page.evaluate(async () => {
    const f = document.createElement("iframe"); document.body.append(f);
    const d = f.contentDocument; d.open(); d.write("<!doctype html><html><head></head><body></body></html>"); d.close();
    const moved = document.getElementById("advInput").cloneNode(true); moved.id = "pipMoved";
    ["writingsuggestions", "spellcheck", "translate", "data-gramm"].forEach((k) => moved.removeAttribute(k));
    d.body.append(moved);
    window.__xhw.shieldDocument(d);
    const late = d.createElement("textarea"); late.id = "pipLate"; d.body.append(late);
    await new Promise((r) => setTimeout(r, 0));
    const r = { root: d.documentElement.getAttribute("writingsuggestions") + d.documentElement.getAttribute("translate"), meta: !!d.querySelector('meta[name="google"]'), audit: window.__auditNoAssist(d) };
    f.remove(); return r;
  });
  check("小窗那份 document：根、搬进来的、后加的全带开关", pipDoc.root === "falseno" && pipDoc.meta && pipDoc.audit.n === 2 && pipDoc.audit.bad.length === 0, JSON.stringify(pipDoc));

  check("零页面错误", pageErrors.length === 0, pageErrors.join(" | "));
} catch (e) { check("跑完", false, String(e?.stack ?? e)); }
finally { await browser.close(); srv.close(); }
console.log(failed ? `\n${failed} 项没过` : "\n全过");
process.exit(failed ? 1 : 0);
