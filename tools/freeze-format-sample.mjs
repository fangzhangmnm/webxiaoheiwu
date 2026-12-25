// tools/freeze-format-sample.mjs —— 冻结格式样本（家族格式版本纪律，家族根 ai-docs/20261021-format-version-discipline.md §3）。
// created 2026-10-21 by Claude Fable 5.1
// 落三种样本到 test/fixtures/format/<目录>/{sample.webxiaoheiwu.zip, expect.json}（已存在的目录不覆盖——样本是冻结的，要重冻先手动删）：
//   ① graph-<本版拍>+editor-<本版拍>  = 本版写入器写出的一本样书（改 FORMAT 后必须重跑一次：新拍子的目录不存在 → test/project-fixtures 红）
//   ② graph-2.0.0+editor-unstamped       = v2.3.45 及以前的形状（graph 只有整数 version、editor-state 没有 version）——老书永远能开
//   ③ graph-2.9.0+editor-1.3.0-future    = 2.x 时代冻的「更新版本写的」：未知键带回；graph 3.0 起它是旧的平铺书（newerThanApp 只剩 editorState）
//   ④ graph-2.1.0+editor-1.2.0-same-stem = 旧的平铺书里同一层有不带扩展名同名的页（夏音.txt / 夏音.jpg）：读进来时后者改名，expect.json 的 renamedOnUpgrade 记着
//   graph-3.0.0+editor-1.2.0-md-page = 带 .md 页的书（graph 3.1）被 v4.0.0（graph 3.0，还不认 .md）打开、改了别的一页又存回去的样子。zip 是用提交 7c543ef 的代码写的，本脚本不重造（2026-12-24）
//   --reread：已有目录的 zip 不动，只重记 expect.json
// 用法：node tools/freeze-format-sample.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureZipLoaded } from "../test/zip-node.mjs";
ensureZipLoaded();
const { packProject, unpackProject, emptyProject, PINNED_MTIME } = await import("../src/project/format.ts");
const { createNode, seedBook, setNodeText, link, insertChild, insertSibling, createBytesNode, detachSubtree, setHidden } = await import("../src/project/graph.ts");
const { FORMAT, fmt } = await import("../src/project/migrate/index.ts");
const { zipPack } = await import("../src/zip.ts");

/** --reread：已有样本的 zip 不动，expect.json 按本版读取器重记（读法变了的时候用，比如 graph 3.0 把页的身份改成路径；重记完要人看一眼 diff）。 */
const REREAD = process.argv.includes("--reread");
const ROOT = fileURLToPath(new URL("../test/fixtures/format/", import.meta.url));   // 仓路径带空格：pathname 不解码，必须 fileURLToPath
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);   // 只要字节，不必是合法图

async function expectOf(blob) {   // 用本版读取器读一遍，记下「应当读到什么」
  const r = await unpackProject(blob);
  if (r.kind !== "ok") throw new Error(`sample does not open: ${r.kind}`);
  const p = r.project;
  return {
    stamps: { graph: fmt(p.readStamps.graph), editorState: fmt(p.readStamps.editorState) },
    newerThanApp: p.newerThanApp,
    warnings: r.warnings,
    pages: [...p.contents.keys()].sort(),
    tree: p.tree,
    loose: p.loose,
    upgraded: !!p.upgrade,
    renamedOnUpgrade: p.upgrade?.renamed ?? [],
    editorState: p.editorState,
    graphExtra: p.graphExtra,
    editorStateExtra: p.editorStateExtra,
    pageExtra: Object.fromEntries([...p.nodes].filter(([, m]) => m.extra).map(([n, m]) => [n, m.extra])),
    hidden: [...p.nodes].filter(([, m]) => m.hidden).map(([n]) => n),
    cover: p.cover,
  };
}
async function write(dir, blob) {
  const d = path.join(ROOT, dir);
  if (fs.existsSync(d)) {
    if (!REREAD) { console.log(`exists, kept: ${dir}`); return; }
    const frozen = new Blob([fs.readFileSync(path.join(d, "sample.webxiaoheiwu.zip"))]);   // 样本字节不动，只把「本版读取器读到什么」重记一遍
    fs.writeFileSync(path.join(d, "expect.json"), JSON.stringify(await expectOf(frozen), null, 1) + "\n");
    console.log(`sample kept, expect.json re-read: ${dir}`); return;
  }
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, "sample.webxiaoheiwu.zip"), new Uint8Array(await blob.arrayBuffer()));
  fs.writeFileSync(path.join(d, "expect.json"), JSON.stringify(await expectOf(blob), null, 1) + "\n");
  console.log(`frozen: ${dir}`);
}

// ① 本版写出的样书（graph 3.0 起 pages/ 是文件夹树；不同父亲下同名；一棵不在主干上的树；一张散页；3.1 起正文页多一种 .md）
{
  const p = emptyProject(); const now = (() => { let t = 1700000000000; return () => (t += 1000); })();
  seedBook(p, "正文.txt", "", now);
  insertChild(p, "正文.txt", "第一话.txt", now); setNodeText(p, "正文/第一话.txt", "一\n", now);
  insertChild(p, "正文.txt", "第二话.txt", now); setNodeText(p, "正文/第二话.txt", "二\n", now);
  createBytesNode(p, "插图.png", PNG, now, { under: "正文/第一话.txt" }); createBytesNode(p, "插图.png", PNG, now, { under: "正文/第二话.txt" });
  insertSibling(p, "正文.txt", "设定.txt", now); setNodeText(p, "设定.txt", "设定\n", now);
  insertSibling(p, "设定.txt", "废稿.txt", now); insertChild(p, "废稿.txt", "旧开头.txt", now); detachSubtree(p, "废稿.txt");
  createNode(p, "随手记.txt", "记\n", now);
  insertChild(p, "设定.txt", "公式.md", now); setNodeText(p, "设定/公式.md", "# 公式\n\n**粗** 和 $x^2$\n\n- 一\n- 二\n", now); insertChild(p, "设定/公式.md", "附.txt", now);
  link(p, "正文/第一话.txt", "设定.txt", { now });
  setHidden(p, "正文/第二话.txt", true);
  p.moved.length = 0;
  p.readOnly = false; p.thumbnail = PNG; p.cover = "正文/第一话/插图.png";
  p.editorState = { last: "正文/第一话.txt", back: ["正文.txt"], refPanel: { open: false, left: 10, top: 20, width: 300, height: 200 }, lineWidth: { charsPerLine: 20 }, exportLineWidth: { charsPerLine: 14 }, font: "sans", exportFont: "pinyin", exportCovers: { "正文.txt": "正文/第二话/插图.png" }, exportEmbedText: false, exportBodyHeadings: "escape", advLines: 4, advBackdrop: "正文/第一话/插图.png" };
  await write(`graph-${fmt(FORMAT.graph)}+editor-${fmt(FORMAT.editorState)}`, await packProject(p));
}
// ② v2.3.45 及以前的形状（没拍子）
{
  const graph = { format: "webxiaoheiwu", version: 2, wroteWith: "v2.3.45-2026-10-19", cover: "插图.png", tree: [{ name: "正文.txt", children: ["第一话.txt"] }, "设定.txt"],
    pages: { "正文.txt": { links: [], created: 1, modified: 2 }, "第一话.txt": { links: ["设定.txt"], created: 3, modified: 4, hidden: true }, "设定.txt": { links: [], created: 5, modified: 6 }, "插图.png": { links: [], created: 7, modified: 8 } } };
  const es = { last: "第一话.txt", back: ["正文.txt"], lineWidth: { charsPerLine: 14 }, exportFont: "pinyin" };
  const blob = await zipPack([
    { path: "graph.json", data: JSON.stringify(graph, null, 1) },
    { path: "pages/正文.txt", data: "" }, { path: "pages/第一话.txt", data: "一\n" }, { path: "pages/设定.txt", data: "设定\n" }, { path: "pages/插图.png", data: PNG },
    { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify(es) },
    { path: "Thumbnails/thumbnail.png", data: PNG },
  ], { lastModDate: PINNED_MTIME });
  await write("graph-2.0.0+editor-unstamped", blob);
}
// ③ 更新版本写的：minor 更新 + 未知键
{
  const graph = { format: "webxiaoheiwu", version: 2, minor: 9, patch: 0, wroteWith: "v9.9.9-2099-01-01", futureTop: { mood: "☀" }, tree: ["正文.txt"],
    pages: { "正文.txt": { links: [], created: 1, modified: 2, futurePage: [1, 2] } } };
  const es = { version: 1, minor: 3, patch: 0, last: "正文.txt", back: [], futureEs: { a: 1 }, lineWidth: { charsPerLine: 20 } };
  const blob = await zipPack([
    { path: "graph.json", data: JSON.stringify(graph, null, 1) }, { path: "pages/正文.txt", data: "来自未来\n" },
    { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify(es) },
  ], { lastModDate: PINNED_MTIME });
  await write("graph-2.9.0+editor-1.3.0-future", blob);
}
// ④ 旧的平铺书，同一层不带扩展名同名（3.0 不许）→ 读进来时改名
{
  const graph = { format: "webxiaoheiwu", version: 2, minor: 1, patch: 0, wroteWith: "v3.1.3-2026-12-01", cover: "夏音.jpg", tree: [{ name: "人物.txt", children: ["夏音.txt", "夏音.jpg"] }],
    pages: { "人物.txt": { links: [], created: 1, modified: 2 }, "夏音.txt": { links: ["夏音.jpg"], created: 3, modified: 4 }, "夏音.jpg": { links: [], created: 5, modified: 6 }, "人物.png": { links: [], created: 7, modified: 8 } } };
  const es = { version: 1, minor: 2, patch: 0, last: "夏音.jpg", back: ["夏音.txt"] };
  const blob = await zipPack([
    { path: "graph.json", data: JSON.stringify(graph, null, 1) },
    { path: "pages/人物.txt", data: "" }, { path: "pages/夏音.txt", data: "设定\n" }, { path: "pages/夏音.jpg", data: PNG }, { path: "pages/人物.png", data: PNG },
    { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify(es) },
  ], { lastModDate: PINNED_MTIME });
  await write("graph-2.1.0+editor-1.2.0-same-stem", blob);
}
// --reread：以前各版冻下来、上面没点到名的目录也重记一遍（zip 不动）
if (REREAD) for (const dir of fs.readdirSync(ROOT).filter((x) => fs.statSync(path.join(ROOT, x)).isDirectory()).sort()) {
  const d = path.join(ROOT, dir);
  const frozen = new Blob([fs.readFileSync(path.join(d, "sample.webxiaoheiwu.zip"))]);
  const next = JSON.stringify(await expectOf(frozen), null, 1) + "\n";
  if (fs.readFileSync(path.join(d, "expect.json"), "utf8") !== next) { fs.writeFileSync(path.join(d, "expect.json"), next); console.log(`expect.json re-read: ${dir}`); }
}
