// 侧栏「按名字排」加回（v3.1.5）的无头实测：组标题两个钮都在、点了按自然序排（2 在 10 前，二在十前）、锁着时灰。created 2026-12-02 by Claude Opus 5.5
//   用法：在仓目录里 node probe/sort-name/sort-name.mjs
const ROOT = process.cwd();
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer();
ensureZipLoaded();
const { zipPack } = await import(ROOT + "/src/zip.ts");
const b64 = async (blob) => Buffer.from(await blob.arrayBuffer()).toString("base64");
const kids = ["第十话.txt", "第2话.txt", "第二话.txt", "第10话.txt", "第一话.txt"];
const files = { "正文.txt": "正", ...Object.fromEntries(kids.map((k) => ["正文/" + k, k])) };
const book = zipPack([
  { path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 3, minor: 0, patch: 0, wroteWith: "v3.1.4", trunk: ["正文.txt"], order: { "正文": kids }, pages: Object.fromEntries(Object.keys(files).map((n, i) => [n, { links: [], created: i + 1, modified: i + 1 }])) }) },
  ...Object.entries(files).map(([n, data]) => ({ path: "pages/" + n, data })),
  { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify({ version: 1, minor: 2, patch: 0, last: "正文.txt", back: [] }) },
]);
const w = await createWorld();
try {
  const A = await w.device("A"); await A.boot(server.url);
  await A.eval(async ({ data }) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    void window.__xhw.openLocalBook({ fileName: "排序.webxiaoheiwu.zip", canWriteBack: true, read: async () => new Blob([bytes]), write: async () => "written" });
  }, { data: await b64(await book) });
  await A.page.waitForFunction(() => window.__xhw.project.active() && window.__xhw.project.current(), null, { timeout: 8000 }); await A.wait(300);
  const header = () => A.eval(() => { window.__xhw.setSidebar(true); window.__xhw.sidebar.render(); return [...document.querySelectorAll("#edgeList li.header")].map((li) => li.textContent.trim() + [...li.querySelectorAll(".edge-sort")].map((b) => (b.disabled ? "(灰)" : "")).join("")); });
  const h = await header();
  check("组标题有「按名字排」「按日期排」两个钮", h.some((x) => x.includes("按名字排") && x.includes("按日期排")), h.join(" | "));
  const kidsNow = () => A.eval(() => [...document.querySelectorAll("#edgeList li[data-block=children]")].map((li) => li.dataset.name.split("/").pop()));
  check("排前是乱序", (await kidsNow()).join(",") === kids.join(","), (await kidsNow()).join(","));
  await A.eval(() => { const li = [...document.querySelectorAll("#edgeList li.header")].find((l) => l.textContent.includes("子节")); [...li.querySelectorAll(".edge-sort")].find((b) => b.textContent === "按名字排").click(); });
  await A.wait(300);
  const after = await kidsNow();
  check("点「按名字排」= 自然序（一 < 2 = 二 < 十 = 10，同键保持原先后）", after.join(",") === "第一话.txt,第2话.txt,第二话.txt,第十话.txt,第10话.txt", after.join(","));
  check("状态栏说排好了", /已按名字排好 5 页/.test(await A.eval(() => document.body.innerText)));
  await A.eval(() => window.__xhw.project.toggleReadOnly()); await A.wait(200);
  const h2 = await header();
  check("锁着：两个钮都灰", h2.some((x) => x.includes("按名字排") && x.endsWith("(灰)(灰)")), h2.join(" | "));
} finally { await w.close?.(); await server.close?.(); }
process.exit(failed() ? 1 : 0);
