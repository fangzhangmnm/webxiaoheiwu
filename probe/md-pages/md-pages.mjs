// Markdown 页（.md，v4.0.1）的无头实测：改成 / 改回只换扩展名、字节不动、位置和子页不动、回退栈和参考窗跟着；锁着灰；改名不换种类；新建页的勾；检索 / 导出 TXT；3.0 的书读写不丢 .md 页。created 2026-12-24 by Claude Code
//   用法：在仓目录里 node probe/md-pages/md-pages.mjs [截图目录]
import fs from "node:fs";
const ROOT = process.cwd(), SHOTS = process.argv[2] ?? null;
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer();
ensureZipLoaded();
const { zipPack, zipUnpack } = await import(ROOT + "/src/zip.ts");
const td = new TextDecoder(), b64 = (u8) => Buffer.from(u8).toString("base64");
const unzip = async (s) => zipUnpack(new Blob([Buffer.from(s, "base64")]));
const FIRST = "# 第一话\n\n**粗** 和 $x^2$，结尾两个空格  \n\n\n- 一\n";
const files = { "正文.txt": "正\n", "正文/第一话.txt": FIRST, "正文/第一话/附.txt": "附\n", "正文/第二话.txt": "二\n", "设定.txt": "设\n" };
const book = new Uint8Array(await (await zipPack([
  { path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 3, minor: 0, patch: 0, wroteWith: "v3.1.18", trunk: ["正文.txt", "设定.txt"], order: { "正文": ["第一话.txt", "第二话.txt"], "正文/第一话": ["附.txt"] }, pages: Object.fromEntries(Object.keys(files).map((n, i) => [n, { links: [], created: i + 1, modified: i + 1 }])) }) },
  ...Object.entries(files).map(([n, data]) => ({ path: "pages/" + n, data })),
  { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify({ version: 1, minor: 2, patch: 0, last: "正文/第一话.txt", back: [] }) },
])).arrayBuffer());
const old = fs.readFileSync(ROOT + "/test/fixtures/format/graph-3.0.0+editor-1.2.0-md-page/sample.webxiaoheiwu.zip");

const w = await createWorld();
try {
  const A = await w.device("A"); await A.boot(server.url);
  const open = async (data, fileName) => {
    await A.eval(({ data, fileName }) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)); window.__written = null;
      void window.__xhw.openLocalBook({ fileName, canWriteBack: true, read: async () => new Blob([bytes]), write: async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (const x of u) s += String.fromCharCode(x); window.__written = btoa(s); return "written"; } });
    }, { data, fileName });
    await A.page.waitForFunction((n) => window.__xhw.project.active() && window.__xhw.project.home()?.home?.fileName === n && window.__xhw.project.current(), fileName, { timeout: 8000 }); await A.wait(300);
  };
  const cur = () => A.eval(() => window.__xhw.project.current());
  const status = () => A.eval(() => document.getElementById("status")?.textContent ?? document.body.innerText);
  const shot = async (n) => { if (SHOTS) await A.page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  /** 真点一行的 ⋯，回菜单项 { id: 灰不灰 }；菜单留着开。 */
  const rowMenu = async (name) => {
    await A.eval(() => { window.__xhw.toc.open(); window.__xhw.toc.render(); }); await A.wait(150);
    await A.page.locator(`#tocTree [data-key="${name}"] [data-act="menu"]`).click(); await A.wait(120); await A.page.click('.popup-menu [data-id="more"]'); await A.wait(120);
    return A.eval(() => Object.fromEntries([...document.querySelectorAll(".popup-menu [data-id]")].map((b) => [b.dataset.id, b.disabled])));
  };
  const pick = async (id) => { await A.page.locator(`.popup-menu [data-id="${id}"]`).click(); await A.wait(250); };
  const plusMenu = async () => { await A.page.locator("#addPageButton").click(); await A.wait(120); return A.eval(() => Object.fromEntries([...document.querySelectorAll(".popup-menu [data-id]")].map((b) => [b.dataset.id, { off: b.disabled, label: b.textContent.trim() }]))); };
  const esc = async () => { await A.page.keyboard.press("Escape"); await A.wait(120); };
  const saved = async () => { await A.eval(() => { window.__written = null; }); await A.eval(() => window.__xhw.project.pushNow({ force: true })); await A.page.waitForFunction(() => window.__written, null, { timeout: 5000 }); return unzip(await A.eval(() => window.__written)); };

  await open(b64(book), "甲.webxiaoheiwu.zip");
  check("3.0 的书开得开，停在第一话", (await cur()) === "正文/第一话.txt", await cur());
  await A.eval(() => window.__xhw.reference.sendPage("正文/第一话.txt")); await A.wait(300);
  const card = () => A.eval(() => { const el = document.querySelector("wp-reference-window"); return el.deck.cards().map((c) => c.target).join(","); });
  check("参考窗有它的链接卡", (await card()) === "page:正文/第一话.txt", await card());

  // ── 行菜单：改成 Markdown 页（当前页）──
  let menu = await rowMenu("正文/第一话.txt"); await shot("row-menu");
  check("行菜单有「改成 Markdown 页」，没锁不灰", menu.toMarkdown === false && !("toPlain" in menu), JSON.stringify(menu));
  await pick("toMarkdown");
  check("当前页换成 .md，正文框一个字没变", (await cur()) === "正文/第一话.md" && (await A.text()) === FIRST, await cur());
  check("参考窗的链接卡跟着", (await card()) === "page:正文/第一话.md", await card());
  check("章节名框不显示扩展名", (await A.eval(() => document.getElementById("titleInput")?.value ?? document.querySelector(".page textarea:not(#editor)")?.value)) === "第一话");
  const rowText = () => A.eval(() => { window.__xhw.toc.render(); return [...document.querySelectorAll("#tocTree .wbe-tree-row")].map((li) => li.querySelector(".wbe-tree-name")?.textContent.trim()).join("|"); });
  check("目录的行不写扩展名", /第一话/.test(await rowText()) && !/\.(md|txt)/.test(await rowText()), await rowText()); await shot("sidebar");
  let z = await saved();
  check("写回的 zip：扩展名换了，字节逐字相同，子页还住原来的文件夹", td.decode(z["pages/正文/第一话.md"] ?? new Uint8Array()) === FIRST && !z["pages/正文/第一话.txt"] && td.decode(z["pages/正文/第一话/附.txt"]) === "附\n", Object.keys(z).join(" "));
  let g = JSON.parse(td.decode(z["graph.json"]));
  check("graph.json = 3.1.0，顺序里也是新名字、位置没动", `${g.version}.${g.minor}.${g.patch}` === "3.1.0" && g.order["正文"].join() === "第一话.md,第二话.txt", JSON.stringify(g.order));

  // ── 打字照原文、检索、导出 ──
  await A.type("新的一行 **x**"); await A.wait(500);
  z = await saved(); check("Markdown 页照原文编辑、照样落盘", td.decode(z["pages/正文/第一话.md"]) === FIRST + "新的一行 **x**");
  const txt = await A.eval(async () => { return (await window.__xhw.exportTxt("book")).file.text(); });
  check("导出 TXT（整本）里有这一页：页名不带扩展名、正文原样", txt.includes("## 第一话\n") && txt.includes("**粗** 和 $x^2$"), txt.slice(0, 200));
  const found = await A.eval(() => window.__xhw.project.session().find("x^2")); check("检索搜得到它的正文", found.join() === "正文/第一话.md", found.join());

  // ── 回退栈跟着 ──
  await A.eval(() => window.__xhw.project.jump("正文/第二话.txt")); await A.wait(200);
  menu = await rowMenu("正文/第一话.md"); check("别的页上：行菜单是「改回纯文本页」", menu.toPlain === false && !("toMarkdown" in menu), JSON.stringify(menu));
  await pick("toPlain");
  await A.eval(() => window.__xhw.project.goBack()); await A.wait(200);
  check("改回之后按回退：回到改了名的那一页", (await cur()) === "正文/第一话.txt", await cur());
  check("改回：链接卡也跟着回来", (await card()) === "page:正文/第一话.txt", await card());
  z = await saved(); check("改回：zip 里又是 .txt，字没动", td.decode(z["pages/正文/第一话.txt"]) === FIRST + "新的一行 **x**" && !z["pages/正文/第一话.md"]);

  // ── 顶栏「+」菜单 ──
  await A.eval(() => window.__xhw.toc.close()); let pm = await plusMenu(); await shot("plus-menu");
  check("顶栏「+」菜单里也有", pm.convert?.off === false && pm.convert.label === "改成 Markdown 页", JSON.stringify(pm.convert)); await pick("convert");
  check("从那里也改得成", (await cur()) === "正文/第一话.md", await cur());

  // ── 改名不换种类 ──
  const title = A.page.locator("#nodeTitle, #titleInput").first();
  await title.click(); await title.fill("第一话 改"); await A.page.keyboard.press("Enter"); await A.wait(300);
  check("章节名框改名后还是 .md", (await cur()) === "正文/第一话 改.md", await cur());

  // ── 新建页的勾 ──
  const add = async (id, name, toggle) => { await plusMenu(); await pick(id); const on = await A.eval(() => document.getElementById("sheetCheckInput").checked); await A.page.fill("#sheetInput", name); if (toggle) await A.page.locator("#sheetCheckInput").click(); if (id === "sibling") await shot("add-page"); await A.page.click("#sheetConfirm"); await A.wait(300); return on; };
  check("在 Markdown 页上加页：勾缺省勾着；加出来是 .md", (await add("sibling", "第三话", false)) === true && (await cur()) === "正文/第三话.md", await cur());
  check("取消勾 = 纯文本页", (await add("sibling", "第四话", true)) === true && (await cur()) === "正文/第四话.txt", await cur());
  check("在纯文本页上加页：勾缺省不勾；带点的名字补上扩展名", (await add("child", "v4.0", false)) === false && (await cur()) === "正文/第四话/v4.0.txt", await cur());

  // ── 拖进 .md ──
  await A.eval(() => window.__xhw.importDropped([new File(["# 拖进来的\n"], "笔记.md", { type: "text/markdown" })])); await A.wait(400);
  z = await saved(); const dropped = Object.keys(z).find((k) => k.endsWith("/笔记.md")); check("书里拖进 .md = 一张 Markdown 页，字节照原样", !!dropped && td.decode(z[dropped]) === "# 拖进来的\n", Object.keys(z).join(" "));

  // ── 锁着 ──
  await A.eval(() => { window.__xhw.project.jump("正文/第一话 改.md"); window.__xhw.project.toggleReadOnly(); }); await A.wait(200);
  menu = await rowMenu("正文/第一话 改.md"); check("锁着：行菜单那一项灰", menu.toPlain === true, JSON.stringify(menu)); await esc();
  const refused = await A.eval(() => window.__xhw.project.convertTextPage("正文/第一话 改.md", "txt")); check("锁着：直接叫也不动", refused === false && (await cur()) === "正文/第一话 改.md", await cur());
  check("锁着：正文框照原文显示", (await A.text()).startsWith("# 第一话\n"));

  // ── 3.0 的程序存过的、带 .md 页的书 ──
  await open(old.toString("base64"), "乙.webxiaoheiwu.zip"); const before = await unzip(old.toString("base64"));
  await A.eval(() => window.__xhw.project.jump("设定.txt")); await A.type("改一下"); await A.wait(500); z = await saved();
  const names = (o) => Object.keys(o).filter((k) => k.startsWith("pages/")).sort().join(); check("带 .md 页的 3.0 书：改别的页、存回去，页一张不少、.md 页字节相同", names(z) === names(before) && b64(z["pages/设定/公式.md"]) === b64(before["pages/设定/公式.md"]), names(z));
  check("没有页面报错", A.errors.length === 0, A.errors.join(" / "));
  // ── 页改名、分裂：正文里的图还指着同一张（v4.0.24，2026-12-25 Claude Code，会话 wxhw-kb5）──
  {
    const N = await w.device("N"); await N.boot(server.url); await N.type("起头"); await N.wait(400);
    await N.page.click("#menuButton"); await N.wait(300); await N.page.click('.popup-menu [data-id="lift"]'); await N.wait(300); await N.page.click("#sheetConfirm"); await N.wait(1200); await N.eval(() => window.__xhw.toc.close());
    await N.eval(() => { window.__xhw.project.newChild("第三章", "md"); }); await N.wait(400);
    const at = () => N.eval(() => window.__xhw.project.current()), text = () => N.text();
    const page = await at(), dir = page.replace(/\.md$/, ""), own = dir.split("/").at(-1);
    await N.eval(async () => { const c = document.createElement("canvas"); c.width = c.height = 40; c.getContext("2d").fillRect(0, 0, 40, 40); const b = await new Promise((r) => c.toBlob(r, "image/png")); window.__xhw.project.addImagePages([{ name: "图.png", bytes: new Uint8Array(await b.arrayBuffer()) }], { as: "child" }); }); await N.wait(400);
    await N.eval((p) => window.__xhw.project.jump(p), page); await N.wait(500);
    await N.eval(() => window.__xhw.focusWriting()); await N.page.keyboard.type(`甲乙\n![图](${own}/图.png)\n丙丁`); await N.wait(900);
    const drawn = () => N.eval(() => [...document.querySelectorAll("#markdownPage .md-picture img")].filter((i) => i.naturalWidth === 40).length);
    check("改名前：图画出来了", (await drawn()) === 1, JSON.stringify([await text(), await drawn()]));
    await N.page.click("#nodeTitle"); await N.wait(200); await N.page.keyboard.press("Control+a"); await N.page.keyboard.type("终章 二"); await N.page.keyboard.press("Enter"); await N.wait(900);
    check("改名：正文里的地址跟着改，别的字没动", (await text()) === "甲乙\n![图](<终章 二/图.png>)\n丙丁", JSON.stringify(await text()));
    check("图还画着，状态行说了改几处", (await drawn()) === 1 && /1 处图和链接/.test(await N.eval(() => document.getElementById("toast")?.textContent ?? "")), await N.eval(() => document.getElementById("toast")?.textContent ?? ""));
    await N.page.keyboard.type("戊"); await N.wait(500); check("接着打字：光标还在原来那个字后面", (await text()).endsWith("丙丁戊"), JSON.stringify(await text()));
    await N.eval(() => window.__xhw.project.flushLocal()); check("存下去的就是改好的", (await N.eval(() => window.__xhw.project.session().currentText())).includes("<终章 二/图.png>"));
    check("这一段零页面错误", N.errors.length === 0, N.errors.join("\n")); await N.close();
  }
} finally { await w.close?.(); await server.close?.(); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
