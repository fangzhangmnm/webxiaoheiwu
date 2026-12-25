// 锁着的 Markdown 页显示成品（v4.0.4，工单 markdown-epoch 第 5 刀）的无头实测。created 2026-12-24 by Claude Code（会话 wxhw-md5）
//   核：开机、.txt 页不取两个包；锁上、解锁样子不变，只差能不能写；选了原文的，锁上还是原文，锁着也能切；几种显示来回换都停在读到的那一行；公式写错露原文；图从书里取、找不到说清楚；像素字体和逐段照原文；
//       全选复制 = 原文；长页只画看得见的一截；上下对行（v4.0.5，第 13 刀）：每一行、每一块都落在稿纸的格子上，稿纸换样子不动排版，关了对行就是各按自己的高度；书锁上（加密）后页上不留字；包取不到时照原文。
//   用法：在仓目录里 node probe/md-locked/md-locked.mjs [截图目录]
import fs from "node:fs";
import zlib from "node:zlib";
const ROOT = process.cwd(), SHOTS = process.argv[2] ?? null, HERE = ROOT + "/probe/md-locked/pages/";
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer();
ensureZipLoaded();
const { zipPack } = await import(ROOT + "/src/zip.ts");

/** 一张渐变的 PNG（当配图）。 */
function png(w, h) {
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc(body)); return Buffer.concat([n, body, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  const rows = Buffer.alloc(h * (1 + w * 3)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rows.set([90 + 100 * x / w, 140 + 60 * y / h, 170], y * (1 + w * 3) + 1 + x * 3);
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]));
}
const long = Array.from({ length: 1200 }, (_, i) => (i % 40 === 0 ? `## 第 ${i / 40 + 1} 节` : i % 7 === 0 ? "" : `第 ${i} 行，**粗**一下，接着写一段够长的话，长到在这个宽度的纸上一定会折成两行，这样才量得出折行之后停的位置对不对。`)).join("\n");
const images = [
  "同一层：![甲](甲.png)", "孩子：![乙](<图 页/乙.png>) 转义的 ![乙](图%20页/乙.png)", "上一层：![丙](../丙.png)", "从根：![丙](/丙.png)",
  "没有的：![丁](丁.png)", "写错文件夹：![乙](乙.png)", "外站：![站](https://example.com/a.png)", "不是图：![文](别的.txt)", "坏的：![坏](坏.png)", "[![甲](甲.png)](https://example.com/)", "[去别的页](别的.txt)",
].join("\n\n");
const read = (n) => fs.readFileSync(HERE + n, "utf8");
const files = {
  "纯文本.txt": "# 不是标题\n**照原文**\n", "课堂.md": read("课堂.md"), "课堂/港口.png": png(640, 260), "推导.md": read("推导.md"), "问答.md": read("问答.md"),
  "行款.md": read("行款.md"), "归属.md": read("归属.md"), "行款/小.png": png(40, 20), "长.md": long, "册.md": "x\n", "册/图 页.md": images, "册/甲.png": png(200, 80), "册/图 页/乙.png": png(120, 60), "册/别的.txt": "别的\n", "册/坏.png": new Uint8Array([1, 2, 3]), "丙.png": png(90, 90),
};
const top = (d) => Object.keys(files).filter((n) => (d ? n.startsWith(d + "/") && !n.slice(d.length + 1).includes("/") : !n.includes("/"))).map((n) => (d ? n.slice(d.length + 1) : n));
const book = new Uint8Array(await (await zipPack([
  { path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 3, minor: 1, patch: 0, wroteWith: "v4.0.3", trunk: top(""), order: { "课堂": top("课堂"), "册": top("册"), "册/图 页": top("册/图 页"), "行款": top("行款") }, pages: Object.fromEntries(Object.keys(files).map((n, i) => [n, { links: [], created: i + 1, modified: i + 1 }])) }) },
  ...Object.entries(files).map(([n, data]) => ({ path: "pages/" + n, data })),
  { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify({ version: 1, minor: 2, patch: 0, last: "纯文本.txt", back: [] }) },
])).arrayBuffer());

const w = await createWorld();
const BAGS = /markdown-view|katex/;
async function open(dev) {
  dev.got = []; dev.page.on("request", (r) => { if (BAGS.test(r.url())) dev.got.push(r.url().split("/").pop()); });
  await dev.boot(server.url);
  await dev.eval((data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    void window.__xhw.openLocalBook({ fileName: "样本.webxiaoheiwu.zip", canWriteBack: true, read: async () => new Blob([bytes]), write: async () => { window.__writes = (window.__writes ?? 0) + 1; return "written"; } });
  }, Buffer.from(book).toString("base64"));
  await dev.page.waitForFunction(() => window.__xhw.project.active() && window.__xhw.project.current(), null, { timeout: 8000 }); await dev.wait(300);
}
const go = async (dev, name) => { await dev.eval((n) => window.__xhw.project.jump(n), name); await dev.wait(80); };
const lock = async (dev, on) => { if ((await dev.eval(() => window.__xhw.project.readOnly())) !== on) await dev.eval(() => window.__xhw.project.toggleReadOnly()); };
const drawn = async (dev) => { await dev.page.waitForFunction(() => document.body.classList.contains("md-finished"), null, { timeout: 5000 }); await dev.eval(() => document.fonts.ready.then(() => {})); await dev.wait(250); };
const showing = (dev) => dev.eval(() => ["finished", "editing"].find((m) => document.body.classList.contains("md-" + m)) ?? "source");
const until = async (dev, want) => { await dev.page.waitForFunction((v) => (["finished", "editing"].find((m) => document.body.classList.contains("md-" + m)) ?? "source") === v && !document.body.classList.contains("md-pending"), want, { timeout: 5000 }); await dev.wait(250); };
const flip = (dev) => dev.eval(() => document.getElementById("edgeWysiwyg").click());
const page = (dev, fn, arg) => dev.eval(fn, arg);
const surface = (dev, y) => dev.eval((v) => { const s = document.querySelector("main.surface"); if (v != null) s.scrollTop = v; return s.scrollTop; }, y);

try {
  const A = await w.device("A", { height: 2600 }); await open(A);   // 视口高：成品只画看得见的一截，前几项要整页都在
  check("开机 + .txt 页：两个包一个都没取", A.got.length === 0, A.got.join());
  await lock(A, true); await A.wait(200);
  check("锁着的 .txt 页：照原文，也不取", (await showing(A)) === "source" && A.got.length === 0, A.got.join());

  await go(A, "课堂.md"); await drawn(A);
  check("锁着的 .md 页：成品；没有公式的页不取 KaTeX", A.got.length === 1 && /markdown-view/.test(A.got[0]), A.got.join());
  check("正文框里的字没动", (await A.text()) === files["课堂.md"]);
  let seen = await page(A, () => { const c = document.querySelector("#markdownPage .cm-content").cloneNode(true); for (const n of c.querySelectorAll(".md-lead")) n.remove(); return [...c.children].map((n) => n.textContent).join("\n"); });   // 行首的 - 、> 是原文的字，画成了圆点和竖线
  check("定界符都藏了", !/\*\*|^#|^> |\[x\]|!\[/m.test(seen), seen.slice(0, 200));
  check("配图是书里那一张", await page(A, () => { const i = document.querySelector("#markdownPage .md-image img"); return i?.src.startsWith("blob:") && i.naturalWidth === 640; }));

  await go(A, "推导.md"); await drawn(A);
  check("有公式的页才取 KaTeX（脚本 + 样式 + 用到的字体）", A.got.includes("katex.min.js") && A.got.includes("katex.min.css"), A.got.join());
  const wrong = await page(A, () => [...document.querySelectorAll("#markdownPage .is-wrong")].map((n) => ({ raw: n.querySelector(".md-raw").textContent, why: n.querySelector(".md-why").textContent })));
  check("写错的两个公式：露原文，另说一句错在哪", wrong.length === 2 && wrong[0].raw === "$\\frac{1}{2$" && wrong[1].raw.startsWith("$$\n\\begin{pmatrix}") && wrong.every((x) => /公式有错|Formula error/.test(x.why)), JSON.stringify(wrong));

  await go(A, "册/图 页.md"); await drawn(A);
  const pics = await page(A, () => ({ ok: [...document.querySelectorAll("#markdownPage .md-image img")].map((i) => i.naturalWidth), notes: [...document.querySelectorAll("#markdownPage .md-image-note")].map((n) => n.textContent) }));
  check("图：同层 / 孩子 / 转义 / 上一层 / 从根都找得到", pics.ok.join() === "200,120,120,90,90,200", pics.ok.join());
  check("图：没有 / 写错文件夹（给出对的写法）/ 外站不取 / 不是图 / 坏的，各说各的", pics.notes.length === 5 && /丁\.png/.test(pics.notes[0]) && pics.notes[1].includes("<图 页/乙.png>") && /example\.com/.test(pics.notes[2]) && /别的\.txt/.test(pics.notes[3]) && /坏\.png/.test(pics.notes[4]), JSON.stringify(pics.notes));
  check("外站的图没有发请求；书里的页的链接点不动", (await page(A, () => performance.getEntriesByType("resource").filter((e) => /example\.com/.test(e.name)).length)) === 0 && (await page(A, () => [...document.querySelectorAll("#markdownPage a")].every((a) => /^https:/.test(a.href)))));
  if (SHOTS) await A.page.screenshot({ path: `${SHOTS}/images.png`, fullPage: false });

  // ── 链接点得开（新页）──
  await go(A, "问答.md"); await drawn(A);
  const [popup] = await Promise.all([A.ctx.waitForEvent("page", { timeout: 4000 }).catch(() => null), A.page.locator("#markdownPage a", { hasText: "这篇说明" }).click()]);
  check("网址的链接点了开新页", !!popup); await popup?.close();

  // ── 全选复制 = 原文 ──
  await A.ctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await A.page.locator("#markdownPage .cm-line").first().click(); await A.page.keyboard.press("Control+a"); await A.page.keyboard.press("Control+c"); await A.wait(150);
  check("全选复制得到的是 Markdown 原文", (await A.eval(() => navigator.clipboard.readText())) === files["问答.md"]);
  await A.page.keyboard.type("abc"); await A.page.keyboard.press("Backspace"); await A.page.keyboard.press("Enter"); await A.wait(100);
  check("对着成品敲键：什么都不变", (await A.text()) === files["问答.md"] && (await showing(A)) === "finished");

  await A.page.setViewportSize({ width: 1100, height: 800 });
  // ── 长页：只画看得见的一截；锁上 / 解锁停在读到的那一行 ──
  await go(A, "长.md"); await drawn(A);
  check("长页打开停在开头", (await surface(A)) === 0);
  const lines = () => page(A, () => document.querySelectorAll("#markdownPage .cm-line").length);
  check("1200 行只画看得见的一截", (await lines()) < 200, String(await lines()));
  /** 顶栏之下第一条看得见的行里有哪个「第 N 行 / 节」。 */
  const at = () => page(A, () => {
    const s = document.querySelector("main.surface"), y = s.getBoundingClientRect().top + parseFloat(getComputedStyle(s).scrollPaddingTop);
    if (["md-finished", "md-editing"].some((c) => document.body.classList.contains(c))) { const l = [...document.querySelectorAll("#markdownPage .cm-line")].find((n) => n.getBoundingClientRect().bottom > y + 2); return { text: l?.textContent.slice(0, 12), off: Math.round(l.getBoundingClientRect().top - y) }; }
    const e = document.getElementById("editor"), lh = parseFloat(getComputedStyle(e).lineHeight), row = Math.floor((y + 2 - e.getBoundingClientRect().top) / lh);
    const m = document.querySelector(".body-mirror").cloneNode(); m.style.height = "0"; m.style.width = e.clientWidth + "px"; document.querySelector(".page").append(m);
    let a = 0, b = e.value.length; while (a < b) { const mid = (a + b) >> 1; m.value = e.value.slice(0, mid + 1); if (Math.round(m.scrollHeight / lh) - 1 >= row) b = mid; else a = mid + 1; } m.remove(); if (e.value[a] === "\n") a++;   // 量到的是上一行行尾的那个回车
    const from = e.value.lastIndexOf("\n", a - 1) + 1; return { text: e.value.slice(from, from + 12).replace(/\*\*|^#+ /g, ""), off: 0 };
  });
  for (const y of [900, 14000, 41000]) {
    await surface(A, y); await A.wait(300);
    const before = await at(), seen = [];
    for (const [go, want] of [[() => lock(A, false), "editing"], [() => lock(A, true), "finished"], [() => flip(A), "source"], [() => flip(A), "finished"]]) { await go(); await until(A, want); await A.wait(200); seen.push([want, (await at()).text?.slice(0, 8), await surface(A)]); }
    check(`滚到 ${y}：解锁、锁上、锁着切原文、切回来，都停在同一行`, before.text && seen.every((s) => s[1] === before.text.slice(0, 8)), JSON.stringify({ before, seen }));
  }

  // ── 一行归谁，照列画（工单 markdown-paper 第 2 刀）──
  /** 每一行第一个字、折下来的每一行的左边（离正文左边几个字）；圆点、方框、编号画在哪；块从哪开始。 */
  const left = () => page(A, () => {
    const root = document.querySelector("#markdownPage .cm-content"), x0 = root.getBoundingClientRect().left, em = parseFloat(getComputedStyle(document.querySelector(".md-page")).fontSize), at = (x) => Math.round((x - x0) / em * 100) / 100;
    const range = document.createRange();
    return [...root.children].map((n) => {
      if (!n.matches(".cm-line")) return { text: n.querySelector("table") ? "表格" : "公式块", rows: [at((n.querySelector("table") ?? n).getBoundingClientRect().left)], mark: [...n.querySelectorAll(".md-item")].map((m) => at(m.getBoundingClientRect().left)) };
      const tops = new Map(), walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let text = "";
      for (let t; (t = walk.nextNode()); ) {
        if (t.parentElement.closest(".md-lead, .katex, .md-lang") || !t.data) continue;
        text += t.data;
        for (let i = 0; i < t.data.length; i++) { range.setStart(t, i); range.setEnd(t, i + 1); const r = range.getBoundingClientRect(); if (r.width) { const row = Math.round(r.top / 8); tops.set(row, Math.min(tops.get(row) ?? 1e9, r.left)); } }
      }
      const rows = [...tops].sort((a, b) => a[0] - b[0]).map((r) => at(r[1]));
      return { text, rows, mark: [...n.querySelectorAll(".md-item")].map((m) => at(m.getBoundingClientRect().left)), img: [...n.querySelectorAll("img")].map((m) => at(m.getBoundingClientRect().left)), box: n.matches(".md-codeblock") ? at(n.getBoundingClientRect().left) : undefined };
    });
  });
  const near = (a, b) => Math.abs(a - b) < 0.08;
  for (const [width, chars, unit] of [[1280, "20", 0.5], [744, "28", 0.5], [390, "20", 0.5], [390, "14", 0.25]]) for (const rows of [true, false]) {
    await A.page.setViewportSize({ width, height: 2600 });
    await A.eval(([c, on]) => { document.querySelector(`#readingModePicker input[value="${c}"]`).click(); const n = document.getElementById("rowAlignToggle"); if (n.checked !== on) n.click(); }, [chars, rows]);
    await go(A, "归属.md"); await drawn(A); await A.wait(150);
    const all = await left(), one = (start) => all.find((l) => l.text.startsWith(start)), bad = [];
    const want = (start, column, own = 0) => { const l = one(start), x = column * unit + own; if (!l || !l.rows.length || !l.rows.every((r) => near(r, x))) bad.push([start, x, l?.rows]); };   // own = 记号和它后面那一格，不收窄
    want("一个问题", 0, 1); want("我怀疑", 4); want("直接展开", 4, 1); want("设", 8); want("换个次序", 4, 1); want("先保留", 8); want("小结", 4); want("另起", 0);
    want("做完了的", 0, 1); want("里面一层", 4, 1); want("第九条", 0, 1.5); want("第十条", 0, 2);
    want("一层引用", 0, 1); want("两层", 0, 2); want("中间有空格", 0, 2); want("引用里的一项", 0, 2); want("一项下面的话", 4, 1);
    want("公式块", 4); want("表格", 4); want("小标题", 4); want("编号", 4, 1.5); want("用 Tab", 4); want("大标题", 0);
    for (const [start, column] of [["一个问题", 0], ["直接展开", 4], ["换个次序", 4], ["做完了的", 0], ["里面一层", 4], ["第十条", 0], ["编号", 4]]) if (!near(one(start)?.mark[0], column * unit)) bad.push(["记号", start, one(start)?.mark]);
    const [first, second] = ["const a", "  const b"].map(one); if (!near(first.box, 4 * unit) || !near(first.rows[0], 4 * unit + 0.8) || !(second.rows[0] >= first.rows[0])) bad.push(["代码", first, second]);
    check(`归属 ${width} 宽 / ${chars} 字 / ${rows ? "对行" : "不对行"}：同一列的落在同一处，折下来的行和字对齐${unit < 0.5 ? "（窄的：四格显示两格）" : ""}`, !bad.length && one("一个问题").rows.length > 1, JSON.stringify(bad));
    if (SHOTS) await A.page.screenshot({ path: `${SHOTS}/owner-${width}-${chars}-${rows ? "rows" : "free"}.png` });
  }
  await A.eval(() => { const n = document.getElementById("rowAlignToggle"); if (!n.checked) n.click(); document.querySelector('#readingModePicker input[value="20"]').click(); });

  // ── 上下对行、稿纸的样子 ──
  const set = async (id, value) => { await A.eval(([i, v]) => { const n = document.getElementById(i); if (n.matches("select")) { n.value = v; n.dispatchEvent(new Event("change", { bubbles: true })); } else if (n.matches("input")) { if (n.checked !== v) n.click(); } else n.querySelector(`input[value="${v}"]`).click(); }, [id, value]); await A.wait(250); await drawn(A); };
  /** 每个块（行、公式块、表格、图）离格子差多少；每段字的基线离稿纸的基线差多少（同一款字体，上沿到基线的比例一样）。 */
  const grid = () => page(A, () => {
    const cs = getComputedStyle(document.querySelector(".page")), [lh, base] = ["--editor-lh", "--base-y"].map((k) => parseFloat(cs.getPropertyValue(k)));
    const top0 = document.querySelector("#markdownPage .cm-content").getBoundingClientRect().top, near = (y) => { const r = ((y - top0) % lh + lh) % lh; return Math.min(r, lh - r); };
    const blocks = [...document.querySelectorAll("#markdownPage .cm-content > *")], off = blocks.map((n) => n.getBoundingClientRect()).filter((r) => near(r.top) > 0.02 || near(r.bottom) > 0.02).length;
    const walk = document.createTreeWalker(document.querySelector("#markdownPage .cm-content"), NodeFilter.SHOW_TEXT), range = document.createRange(); let slips = 0, texts = 0;
    for (let n; (n = walk.nextNode()); ) {
      if (!/[\u4e00-\u9fff]/.test(n.data) || n.parentElement.closest(".katex, .md-codeblock, .md-raw, .md-why, code, .md-code")) continue;
      range.selectNodeContents(n); for (const r of range.getClientRects()) { texts++; if (near(r.top + r.height * 1.16 / 1.448 - base) > 1.6) slips++; }
    }
    return { lh, blocks: blocks.length, off, texts, slips, rows: document.querySelector("#markdownPage .md-rows") !== null, paper: getComputedStyle(document.querySelector(".page-body")).backgroundImage, tops: blocks.map((n) => n.getBoundingClientRect().top - top0).join() };
  });
  const PAGES = ["归属", "行款", "课堂", "推导", "问答"];
  for (const [width, chars, scale] of [[1100, "20", "1"], [1100, "28", "1.3"], [430, "20", "0.85"], [390, "14", "1.15"]]) {
    await A.page.setViewportSize({ width, height: 2600 }); await set("readingModePicker", chars); await set("fontScaleSelect", scale);
    for (const name of PAGES) {
      await go(A, `${name}.md`); await drawn(A); await A.wait(150); const g = await grid();
      check(`对行 ${width} 宽 / ${chars} 字 / 字号 ${scale}「${name}」：块都占整数行，字都在线上`, g.rows && g.blocks > 10 && g.off === 0 && g.texts > 5 && g.slips === 0, JSON.stringify({ ...g, tops: undefined, paper: undefined }));
    }
  }
  await A.page.setViewportSize({ width: 1100, height: 2600 }); await set("readingModePicker", "20"); await set("fontScaleSelect", "1");
  await go(A, "行款.md"); await drawn(A); await A.wait(150);
  const aligned = await grid(), seenPapers = new Set();
  for (const style of ["none", "dots", "squares", "lines"]) { await set("paperPicker", style); const g = await grid(); seenPapers.add(g.paper); check(`稿纸「${style}」：只换底下画的，排版一点不动`, g.tops === aligned.tops && (style === "none") === (g.paper === "none")); }
  check("四种稿纸画的都不一样", seenPapers.size === 4);
  await set("rowAlignToggle", false); const free = await grid();
  check("关掉对行：各按自己的高度，稿纸照画", !free.rows && free.off > 0 && free.tops !== aligned.tops && free.paper === aligned.paper);
  await set("rowAlignToggle", true); check("再打开：和刚才一样", (await grid()).tops === aligned.tops);
  if (SHOTS) await A.page.screenshot({ path: `${SHOTS}/rows.png` });
  await A.page.setViewportSize({ width: 1100, height: 800 });

  // ── 照原文的几种 ──
  await go(A, "推导.md"); await drawn(A);
  await A.eval(() => { document.querySelector('#editorFontPicker input[value="pixel"]').click(); }); await A.wait(600);
  check("像素字体：照原文", (await showing(A)) === "source");
  await A.eval(() => { document.querySelector('#editorFontPicker input[value="sans"]').click(); }); await drawn(A);
  check("换回黑体：又是成品", (await showing(A)) === "finished");
  await A.page.keyboard.press("Alt+t"); await A.wait(300);
  check("逐段：照原文", (await showing(A)) === "source" && (await page(A, () => document.body.classList.contains("adv"))));
  await A.page.keyboard.press("Alt+t"); await drawn(A);
  check("关掉逐段：又是成品", (await showing(A)) === "finished");
  // ── 选了原文：锁没锁都是原文，切换钮锁着也在 ──
  const entry = () => page(A, () => { const b = document.getElementById("edgeWysiwyg"); return `${b.hidden} ${b.getAttribute("aria-pressed")}`; });
  check("锁着：切换钮在，按下的样子", (await entry()) === "false true", await entry());
  await flip(A); await until(A, "source");
  check("锁着切到原文：写不进去，页上没有留下成品", (await entry()) === "false false" && (await page(A, () => document.getElementById("editor").readOnly && !document.querySelector("#markdownPage .cm-editor"))), await entry());
  await lock(A, false); await A.wait(300); check("解锁：还是原文，能写", (await showing(A)) === "source" && (await page(A, () => !document.getElementById("editor").readOnly)));
  await lock(A, true); await A.wait(300); check("再锁上：还是原文", (await showing(A)) === "source");
  await go(A, "课堂.md"); await A.wait(300); check("锁着换一页：也是原文", (await showing(A)) === "source"); await go(A, "推导.md");
  await flip(A); await until(A, "finished"); await lock(A, false); await until(A, "editing");
  check("切回所见即所得、解锁：能写", await page(A, () => document.querySelector("#markdownPage .cm-content").isContentEditable));
  await A.type("加一句"); await lock(A, true); await drawn(A);
  check("改完再锁：成品是新的字", (await page(A, () => { const s = document.querySelector("main.surface"); s.scrollTop = s.scrollHeight; return new Promise((r) => setTimeout(() => r(document.querySelector("#markdownPage .cm-content").innerText.includes("加一句")), 300)); })));
  check("没有页面报错", A.errors.length === 0, A.errors.join(" / "));

  // ── 加密的书 ──
  const E = await w.device("E"); E.got = []; await E.boot(server.url);
  await E.eval(() => window.__xhw.setPassword("e2e-pw")); await E.wait(200);
  const making = E.eval(() => window.__xhw.newProject());
  await E.page.waitForFunction(() => !document.getElementById("sheet").classList.contains("hidden"), null, { timeout: 5000 });
  await E.eval(() => { const i = document.getElementById("sheetInput"); i.value = "加密的书"; i.dispatchEvent(new Event("input", { bubbles: true })); const c = document.getElementById("sheetCheckInput"); if (!c.checked) c.click(); });
  await E.page.click("#sheetConfirm"); await making; await E.wait(600);
  const made = await E.eval(() => window.__xhw.project.newSibling("密", "md")); await E.wait(300);
  await E.type("# 标题\n\nZZSECRET 一段**字**\n"); await E.wait(900); await E.eval(() => window.__xhw.project.flushLocal()); await lock(E, true);
  const cur = await E.eval(() => window.__xhw.project.current());
  if (!/\.md$/.test(cur ?? "")) check("加密的书里建出了 .md 页", false, JSON.stringify({ made, cur }));
  else {
    await drawn(E); const has = () => page(E, () => document.getElementById("markdownPage").textContent.includes("ZZSECRET"));
    check("加密的书、解了锁：成品照画", await has());
    const book = await E.eval(() => window.__xhw.project.name());
    await E.eval(() => window.__xhw.lockNow()); await E.wait(900);
    check("书锁上：页上一个字都不留", !(await has()) && (await showing(E)) === "source" && (await E.text()) === "" && !(await E.eval(() => document.documentElement.outerHTML.includes("ZZSECRET"))));
    await E.eval(() => window.__xhw.setPassword("e2e-pw")); await E.eval((n) => window.__xhw.openAny(n), book); await E.wait(500);
    await lock(E, true); await drawn(E); check("再解开：又是成品", await has());
    await E.eval(() => document.getElementById("libraryButton").click()); await E.wait(900);
    check("进书库：书库底下不留上一页的字", !(await has()));
  }
  check("加密这一段没有页面报错", E.errors.length === 0, E.errors.join(" / "));

  // ── 包取不到 ──
  const B = await w.device("B"); await open(B); await B.ctx.route(/markdown-view/, (r) => r.abort());
  await lock(B, true); await B.wait(300); await go(B, "课堂.md"); await B.wait(700);
  const fell = await page(B, () => ({ status: document.querySelector(".toast").textContent, vis: getComputedStyle(document.getElementById("editor")).visibility, h: document.getElementById("editor").getBoundingClientRect().height }));
  check("排版的包取不到：照原文显示，说一句", (await showing(B)) === "source" && fell.vis === "visible" && fell.h > 200 && /Markdown/.test(fell.status), JSON.stringify(fell));
  await B.ctx.unroute(/markdown-view/); await B.ctx.route(/katex\.min\.js/, (r) => r.abort());
  await go(B, "推导.md"); await drawn(B);
  check("公式的包取不到：别的照排，公式露原文，说一句", (await page(B, () => !document.querySelector("#markdownPage .katex") && document.querySelector("#markdownPage .md-math .md-raw").textContent.startsWith("$H"))) && /公式|formula/.test(await page(B, () => document.querySelector(".toast").textContent)));

  // ── 截图：三篇 × 白天 / 夜间 × 桌面 / 手机宽 ──
  if (SHOTS) for (const [size, opts] of [["desk", { width: 1100, height: 1500 }], ["phone", { width: 390, height: 1700 }]]) {
    const C = await w.device(size, opts); await open(C); await lock(C, true);
    for (const theme of ["day", "night"]) {
      await C.eval((v) => { document.querySelector(`#themePicker input[value="${v}"]`).click(); }, theme);
      for (const name of ["课堂", "推导", "问答"]) { await go(C, `${name}.md`); await drawn(C); check(`${size} ${theme} ${name}：没有比正文宽的行`, await page(C, () => { const w = document.getElementById("editor").getBoundingClientRect().right + 1; return [...document.querySelectorAll("#markdownPage .cm-content, #markdownPage .cm-line, #markdownPage .md-block")].every((n) => n.getBoundingClientRect().right <= w); })); await C.page.screenshot({ path: `${SHOTS}/${size}-${theme}-${name}.png` }); }
    }
    await go(C, "推导.md"); await drawn(C);
    check(`${size}：公式后面的标点不落到行首`, await page(C, () => [...document.querySelectorAll("#markdownPage .md-keep")].every((k) => { const last = [...k.querySelectorAll(".base")].pop()?.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(k.lastChild); const p = r.getBoundingClientRect(); return !last || k.lastChild.nodeType !== 3 || (p.left >= last.right - 2 && p.top < last.bottom); })));
    await C.eval(() => { document.querySelector('#themePicker input[value="day"]').click(); });
    await C.close();
  }
} finally { await w.close?.(); await server.close?.(); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
