// 路径身份契约（ai-docs/20261201-path-identity-contract.md）的无头实测：真 app 里开旧的平铺书 / 新格式的书。created 2026-12-02 by Claude Fable 5.2
//   用法：在仓目录里 node probe/path-identity/upgrade.mjs
//   ① 旧的平铺书（没有同层同名）：不问人、照常能写；侧栏的子节是文件夹里的页；不同父亲下建同名页；存出去的 zip 是文件夹树、graph.json version 3。
//   ② 旧的平铺书（同一层 夏音.txt / 夏音.jpg）：弹框列出改名；点「只读打开」= 不能写、不落盘；重开点「改名并打开」= 能写、存出去是新格式。
//   ③ 检索结果行带小字路径；侧栏没有「链接」那一段。
const ROOT = process.cwd();
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer();
ensureZipLoaded();
const { zipPack, zipUnpack } = await import(ROOT + "/src/zip.ts");
const td = new TextDecoder();
const b64 = async (blob) => Buffer.from(await blob.arrayBuffer()).toString("base64");
const flatBook = (tree, files, extraPages = {}) => zipPack([
  { path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 2, minor: 1, patch: 0, wroteWith: "v3.1.3", tree, pages: Object.fromEntries(Object.keys(files).map((n, i) => [n, { links: [], created: i + 1, modified: i + 1, ...(extraPages[n] ?? {}) }])) }) },
  ...Object.entries(files).map(([n, data]) => ({ path: "pages/" + n, data })),
  { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify({ version: 1, minor: 2, patch: 0, last: Object.keys(files)[0], back: [] }) },
]);
/** 在页面里把一份 zip 当「本机的书」打开；写回的字节留在 window.__written。 */
async function openLocal(D, blob, fileName) {
  await D.eval(async ({ data, fileName }) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    window.__written = null;
    const lh = { fileName, canWriteBack: true, read: async () => new Blob([bytes]), write: async (b) => { window.__written = b; return "written"; } };
    void window.__xhw.openLocalBook(lh);
  }, { data: await b64(blob), fileName });
}
const written = async (D) => { const s = await D.eval(async () => { const b = window.__written; if (!b) return null; const u = new Uint8Array(await b.arrayBuffer()); let x = ""; for (const c of u) x += String.fromCharCode(c); return btoa(x); }); return s ? await zipUnpack(new Blob([Buffer.from(s, "base64")])) : null; };
const sheetUp = (D) => D.eval(() => !document.getElementById("sheet").classList.contains("hidden"));
const sidebarNames = (D) => D.eval(() => { window.__xhw.setSidebar(true); window.__xhw.sidebar.render(); return [...document.querySelectorAll("#edgeList li")].map((li) => (li.dataset.block ?? "") + ":" + (li.dataset.name ?? li.textContent.trim())); });

const w = await createWorld();
try {
  const A = await w.device("A"); await A.boot(server.url);
  // ── ① 平铺书，没有同层同名 ──
  await openLocal(A, await flatBook([{ name: "正文.txt", children: [{ name: "第一幕.txt", children: ["一话.txt"] }, "第二幕.txt"] }], { "正文.txt": "正", "第一幕.txt": "幕一", "一话.txt": "话一", "第二幕.txt": "幕二", "散.txt": "散" }), "旧书.webxiaoheiwu.zip");
  await A.page.waitForFunction(() => window.__xhw.project.active() && window.__xhw.project.current(), null, { timeout: 8000 }); await A.wait(300);
  check("① 没有同层同名：不弹框", !(await sheetUp(A)));
  check("① 当前页 = 正文.txt（旧书记的 last 对上了）", (await A.eval(() => window.__xhw.project.current())) === "正文.txt");
  check("① 能写（没变只读）", await A.eval(() => window.__xhw.project.canEdit()));
  const rows1 = await sidebarNames(A);
  check("① 侧栏的子节 = 文件夹里的页", rows1.includes("children:正文/第一幕.txt") && rows1.includes("children:正文/第二幕.txt"), rows1.join(" | "));
  check("③ 侧栏没有链接那一段", !rows1.some((r) => r.startsWith("links:") || r.startsWith("incoming:")), rows1.join(" | "));
  check("① 只是读进来：还没写回", (await written(A)) == null);
  await A.eval(() => window.__xhw.project.jump("正文/第二幕.txt"));
  check("① 第二幕下建「一话」：新建（第一幕下已有一话）", await A.eval(() => window.__xhw.project.newChild("一话")));
  check("① 新页的路径 = 正文/第二幕/一话.txt", (await A.eval(() => window.__xhw.project.current())) === "正文/第二幕/一话.txt");
  await A.type("新的一话"); await A.wait(700);
  await A.eval(() => window.__xhw.project.jump("正文/第一幕.txt"));
  await A.eval(() => window.__xhw.project.jump("正文/第一幕/一话.txt")); await A.wait(200);
  await A.eval(() => window.__xhw.project.setPageDate("正文/第一幕.txt", "20260102")); await A.wait(700);
  check("① 父页加了立项日期（= 改名）：当前页的路径跟着换", (await A.eval(() => window.__xhw.project.current())) === "正文/20260102 第一幕/一话.txt", await A.eval(() => window.__xhw.project.current()));
  check("① 本机打开的书不自动写回（要按保存）", (await written(A)) == null);
  await A.eval(() => window.__xhw.project.pushNow({ force: true })); await A.wait(600);
  const z1 = await written(A);
  check("① 写回了", !!z1);
  if (z1) {
    const names = Object.keys(z1).filter((n) => n.startsWith("pages/")).sort().join(" | ");
    check("① zip 里是文件夹树", names === "pages/散.txt | pages/正文.txt | pages/正文/20260102 第一幕.txt | pages/正文/20260102 第一幕/一话.txt | pages/正文/第二幕.txt | pages/正文/第二幕/一话.txt", names);
    const g = JSON.parse(td.decode(z1["graph.json"]));
    check("① graph.json version 3、有 trunk / order、没有 tree", g.version === 3 && JSON.stringify(g.trunk) === '["正文.txt"]' && g.tree === undefined && JSON.stringify(g.order["正文"]) === '["20260102 第一幕.txt","第二幕.txt"]', JSON.stringify({ v: g.version, trunk: g.trunk, order: g.order }));
    check("① 字没丢", td.decode(z1["pages/正文/20260102 第一幕/一话.txt"]) === "话一" && td.decode(z1["pages/正文/第二幕/一话.txt"]) === "新的一话" && td.decode(z1["pages/散.txt"]) === "散");
  }
  // ③ 检索结果带小字路径
  const hits = await A.eval(() => { const s = document.getElementById("edgeSearch"); s.value = "一话"; s.dispatchEvent(new Event("input", { bubbles: true })); return new Promise((r) => setTimeout(() => r([...document.querySelectorAll("#edgeList li[data-block=results]")].map((li) => li.querySelector(".edge-name")?.textContent + "（" + li.querySelector(".edge-path")?.textContent + "）")), 300)); });
  check("③ 检索「一话」：两行，各带路径", hits.length === 2 && hits.every((h) => /（正文\/.+\/一话\.txt）$/.test(h)), hits.join(" | "));
  await A.eval(() => { const s = document.getElementById("edgeSearch"); s.value = ""; s.dispatchEvent(new Event("input", { bubbles: true })); window.__xhw.setSidebar(false); });

  // ── ② 平铺书，同一层 夏音.txt / 夏音.jpg ──
  const clash = () => flatBook([{ name: "人物.txt", children: ["夏音.txt", "夏音.jpg"] }], { "人物.txt": "人", "夏音.txt": "设定", "夏音.jpg": "\xff\xd8\xff" });
  await openLocal(A, await clash(), "撞名.webxiaoheiwu.zip");
  await A.page.waitForFunction(() => !document.getElementById("sheet").classList.contains("hidden"), null, { timeout: 8000 });
  const msg = await A.eval(() => document.getElementById("sheetTitle").textContent + "\n" + document.getElementById("sheetMessage").textContent + "\n[" + document.getElementById("sheetConfirm").textContent + "][" + document.getElementById("sheetCancel").textContent + "]");
  check("② 弹框：列出 夏音.jpg → 人物/夏音-xxxx.jpg，两个钮", /夏音\.jpg → 人物\/夏音-[0-9a-f]{4}\.jpg/.test(msg) && /\[改名并打开\]\[只读打开\]/.test(msg), msg);
  await A.page.click("#sheetCancel"); await A.wait(500);
  check("② 只读打开：不能写", !(await A.eval(() => window.__xhw.project.canEdit())));
  check("② 只读打开：加子节不成", !(await A.eval(() => window.__xhw.project.newChild("x"))));
  await A.wait(900);
  check("② 只读打开：文件一个字节没写", (await written(A)) == null);
  await openLocal(A, await clash(), "撞名.webxiaoheiwu.zip");
  await A.page.waitForFunction(() => !document.getElementById("sheet").classList.contains("hidden"), null, { timeout: 8000 });
  await A.page.click("#sheetConfirm"); await A.wait(600);
  check("② 改名并打开：能写", await A.eval(() => window.__xhw.project.canEdit()));
  await A.eval(() => window.__xhw.project.pushNow({ force: true })); await A.wait(600);
  const z2 = await written(A);
  check("② 同意之后按新格式写回", !!z2);
  if (z2) { const names = Object.keys(z2).filter((n) => n.startsWith("pages/")).sort(); check("② zip：正文页留名、图片页带后缀，都在 人物/ 下", names.length === 3 && names.includes("pages/人物/夏音.txt") && names.some((n) => /^pages\/人物\/夏音-[0-9a-f]{4}\.jpg$/.test(n)), names.join(" | ")); }
  const errs = A.errors;
  check("页面零报错", !errs.length, JSON.stringify(errs));
} finally { await w.close(); server.close?.(); }
console.log(failed() ? `\n✗ ${failed()} 项红` : "\n全过");
process.exit(failed() ? 1 : 0);
