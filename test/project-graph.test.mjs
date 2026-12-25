// 图操作：页的身份 = 路径（契约 ai-docs/20261201-path-identity-contract.md）。created 2026-09-10 by Claude Fable 5.1；2026-12-01 Claude Fable 5.2 按路径契约重写
import { describe, it, eq, assert } from "./runner.mjs";
import { emptyProject, readNodeText } from "../src/project/format.ts";
import { createNode, seedBook, setNodeText, link, unlink, links, backlinks, renameNode, deleteNode, search, resolveName, uniqueNodeName, createBytesNode, replaceNodeBytes, discard, purge, isDiscardedPath, setHidden, isHidden, isHiddenInTree, hiddenAncestor, visibleOrder, visibleSubtreeOrder,
  inTree, treeParent, treeSiblings, treeChildren, treePath, dfsOrder, dfsPrev, dfsNext, moveUp, moveDown, reorderChildren, outdent, indent, detachSubtree, attachAfter, attachUnder, attachAtEnd, insertSibling, insertChild, exportSubtree, NameTakenError } from "../src/project/graph.ts";
const tick = () => { let t = 0; return () => ++t; };
const throws = (fn, re) => { try { fn(); } catch (e) { if (re && !re.test(e.message)) throw new Error(`threw the wrong thing: ${e.message}`); return e; } throw new Error("expected a throw"); };
const T = (p) => JSON.stringify(p.tree), L = (p) => JSON.stringify(p.loose);
const keys = (p) => [...p.contents.keys()].sort().join(" | ");
/** 不变量：页表和文件同一套键；结构里的每个名字都有文件；孩子的路径 = 父亲的文件夹 + 自己的名字；有文件夹的页都列在结构里。 */
function check(p) {
  eq([...p.nodes.keys()].sort().join("|"), [...p.contents.keys()].sort().join("|"), "页表和文件同一套键");
  const listed = new Set();
  const walk = (nodes, parent) => { for (const n of nodes) { const name = typeof n === "string" ? n : n.name; assert(p.contents.has(name), `结构里的 ${name} 没有文件`); const dir = name.includes("/") ? name.slice(0, name.lastIndexOf("/")) : ""; eq(dir, parent == null ? "" : parent.replace(/\.[^./]+$/, ""), `${name} 不在父亲的文件夹里`); listed.add(name); if (typeof n !== "string") walk(n.children, name); } };
  walk(p.tree, null); walk(p.loose, null);
  for (const k of p.contents.keys()) if (k.includes("/")) assert(listed.has(k), `文件夹里的 ${k} 没列在结构里`);
}
/** 正文 > 第一幕 > (一话, 二话)；正文 > 第二幕 > 三话；设定；散（散页）。 */
const book = () => {
  const p = emptyProject(); const now = tick();
  seedBook(p, "正文.txt", "正文", now);
  insertChild(p, "正文.txt", "第一幕.txt", now); insertChild(p, "正文/第一幕.txt", "一话.txt", now); insertChild(p, "正文/第一幕.txt", "二话.txt", now);
  insertChild(p, "正文.txt", "第二幕.txt", now); insertChild(p, "正文/第二幕.txt", "三话.txt", now);
  insertSibling(p, "正文.txt", "设定.txt", now);
  createNode(p, "散.txt", "散", now);
  p.moved.length = 0;
  return p;
};

describe("project/graph · 页的身份 = 路径；重名只在兄弟之间比", () => {
  it("搭出来的书：路径 = 文件夹结构；主干 / 散页；不变量成立", () => {
    const p = book(); check(p);
    eq(keys(p), "散.txt | 正文.txt | 正文/第一幕.txt | 正文/第一幕/一话.txt | 正文/第一幕/二话.txt | 正文/第二幕.txt | 正文/第二幕/三话.txt | 设定.txt");
    eq(T(p), JSON.stringify([{ name: "正文.txt", children: [{ name: "正文/第一幕.txt", children: ["正文/第一幕/一话.txt", "正文/第一幕/二话.txt"] }, { name: "正文/第二幕.txt", children: ["正文/第二幕/三话.txt"] }] }, "设定.txt"]));
    eq(L(p), "[]"); eq(inTree(p, "散.txt"), false); eq(inTree(p, "正文/第一幕/一话.txt"), true);
  });
  it("不同父亲下可以同名；同一个父亲下打已有的名字 = 不新建（不带扩展名、大小写不敏感）", () => {
    const p = book(); const now = tick();
    const a = insertChild(p, "正文/第二幕.txt", "一话.txt", now);
    eq(a.created, true); eq(a.name, "正文/第二幕/一话.txt", "第一幕下已有一话，第二幕下照样能建");
    const b = insertChild(p, "正文/第一幕.txt", "一话.txt", now);
    eq(b.created, false); eq(b.placed, false); eq(b.name, "正文/第一幕/一话.txt");
    const c = createBytesNode(p, "一话.jpg", new Uint8Array([1]), now, { under: "正文/第一幕.txt" });
    assert(/^正文\/第一幕\/一话-[0-9a-f]{4}\.jpg$/.test(c), "图片进门和同层的正文页不带扩展名同名 → 加 hex4：" + c);
    eq(resolveName(p, "正文/第一幕/一话.JPG"), "正文/第一幕/一话.txt", "找页不看扩展名");
    eq(createNode(p, "设定.txt", "别覆盖", now).created, false); eq(readNodeText(p, "设定.txt"), "");
    throws(() => createNode(p, "没有这个文件夹/x.txt"), /no page owns the folder/);
    check(p);
  });
  it("seedBook：建页 + 成为主干的第一个根 + 设为当前；已有同名 = 不重建、主干里不重复", () => {
    const p = emptyProject();
    eq(seedBook(p, "目录.txt", "字"), "目录.txt"); eq(T(p), '["目录.txt"]'); eq(p.editorState.last, "目录.txt");
    seedBook(p, "目录.txt"); eq(T(p), '["目录.txt"]'); eq(readNodeText(p, "目录.txt"), "字");
  });
});

describe("project/graph · 改名 / 搬家：文件夹跟着走，子树里的路径一起换", () => {
  it("renameNode：只换最后一段；文件夹改名、子页路径跟着换；cover / editor-state / links 跟着；p.moved 记下每一页", () => {
    const p = book(); const now = tick();
    p.cover = "正文/第一幕/一话.txt"; p.editorState.last = "正文/第一幕/二话.txt"; p.editorState.back = ["正文/第一幕.txt", "设定.txt"];
    link(p, "设定.txt", "正文/第一幕/一话.txt", { now });
    eq(renameNode(p, "正文/第一幕.txt", "序幕.txt", now), "正文/序幕.txt"); check(p);
    eq(keys(p).includes("正文/序幕/一话.txt"), true); eq(keys(p).includes("第一幕"), false);
    eq(p.cover, "正文/序幕/一话.txt"); eq(p.editorState.last, "正文/序幕/二话.txt"); eq(p.editorState.back.join(","), "正文/序幕.txt,设定.txt");
    eq(links(p, "设定.txt").join(","), "正文/序幕/一话.txt");
    eq(p.moved.map((m) => `${m.from}>${m.to}`).sort().join(" "), "正文/第一幕.txt>正文/序幕.txt 正文/第一幕/一话.txt>正文/序幕/一话.txt 正文/第一幕/二话.txt>正文/序幕/二话.txt");
  });
  it("renameNode：同一层已有同名的（不带扩展名）→ NameTakenError、什么都不动；别的层同名不管；只改大小写允许", () => {
    const p = book(); const before = keys(p);
    assert(throws(() => renameNode(p, "正文/第一幕.txt", "第二幕.txt")) instanceof NameTakenError);
    eq(keys(p), before);
    eq(renameNode(p, "正文/第二幕/三话.txt", "一话.txt"), "正文/第二幕/一话.txt", "第一幕下的一话不碍事");
    eq(renameNode(p, "设定.txt", "设定.TXT"), "设定.TXT"); check(p);
  });
  it("outdent / indent：文件夹跟着搬；到了那一层有同名的 → NameTakenError、不动", () => {
    const p = book();
    eq(outdent(p, "正文/第一幕/二话.txt"), true); check(p);
    eq(treeChildren(p, "正文.txt").join(","), "正文/第一幕.txt,正文/二话.txt,正文/第二幕.txt", "出到父亲那一层、排在父亲之后");
    eq(indent(p, "正文/二话.txt"), true); check(p);
    eq(treeChildren(p, "正文/第一幕.txt").join(","), "正文/第一幕/一话.txt,正文/第一幕/二话.txt");
    eq(outdent(p, "正文.txt"), false, "已是根"); eq(indent(p, "正文.txt"), false, "没有上一个兄弟");
    insertSibling(p, "正文/第一幕.txt", "一话.txt"); const before = keys(p);
    assert(throws(() => outdent(p, "正文/第一幕/一话.txt")) instanceof NameTakenError); eq(keys(p), before); check(p);
  });
  it("attachAfter / attachUnder / attachAtEnd：子树跟着走；散页收进主干；不能放进自己的子树；锚必须在主干上", () => {
    const p = book();
    attachUnder(p, "正文/第一幕.txt", "设定.txt"); check(p);
    eq(keys(p).includes("设定/第一幕/一话.txt"), true); eq(treeChildren(p, "设定.txt").join(","), "设定/第一幕.txt");
    attachAfter(p, "散.txt", "正文/第二幕.txt"); check(p); eq(treeChildren(p, "正文.txt").join(","), "正文/第二幕.txt,正文/散.txt");
    attachAtEnd(p, "设定/第一幕.txt"); check(p); eq(dfsOrder(p).slice(-3).join(","), "第一幕.txt,第一幕/一话.txt,第一幕/二话.txt");
    throws(() => attachUnder(p, "第一幕.txt", "第一幕/一话.txt"), /own subtree/);
    throws(() => attachAfter(p, "正文.txt", "正文.txt"), /itself/);
    createNode(p, "外面.txt"); throws(() => attachUnder(p, "设定.txt", "外面.txt"), /not in tree/);
  });
  it("移出主干 detachSubtree：整棵子树原样变成根下的另一棵树（不拆、不改名、links 不动）；能再收回来", () => {
    const p = book(); const now = tick(); link(p, "设定.txt", "散.txt", { now });
    eq(detachSubtree(p, "正文/第一幕.txt"), 2); check(p);
    eq(inTree(p, "第一幕.txt"), false); eq(L(p), JSON.stringify([{ name: "第一幕.txt", children: ["第一幕/一话.txt", "第一幕/二话.txt"] }]));
    eq(treeChildren(p, "第一幕.txt").join(","), "第一幕/一话.txt,第一幕/二话.txt"); eq(treeParent(p, "第一幕/一话.txt"), "第一幕.txt");
    eq(links(p, "第一幕.txt").length, 0, "不再把父子关系降成链接"); eq(links(p, "设定.txt").join(","), "散.txt");
    eq(detachSubtree(p, "散.txt"), null, "本来就不在主干上");
    eq(detachSubtree(p, "设定.txt"), 0); eq(L(p).includes("设定"), false, "没孩子的根不列");
    attachUnder(p, "第一幕.txt", "正文/第二幕.txt"); check(p); eq(L(p), "[]"); eq(keys(p).includes("正文/第二幕/第一幕/二话.txt"), true);
  });
});

describe("project/graph · 废弃 / 彻底删除（user 12-01「一个祖先废弃就全家完蛋」）", () => {
  const PRE = "_废-";
  it("discard：只给最上面那一页加前缀、连子树移出主干；里面的页名字不动；算不算废弃看路径里任一段", () => {
    const p = book();
    const r = discard(p, "正文/第一幕.txt", PRE); check(p);
    eq(r.detached, 2); eq(r.renamed[0].from, "正文/第一幕.txt"); eq(r.renamed[0].to, "_废-第一幕.txt"); eq(r.renamed.length, 3);
    eq(keys(p).includes("_废-第一幕/一话.txt"), true, "子页自己的名字没加前缀");
    eq(inTree(p, "_废-第一幕.txt"), false); eq(treeChildren(p, "正文.txt").join(","), "正文/第二幕.txt");
    eq(isDiscardedPath("_废-第一幕/一话.txt", [PRE]), true); eq(isDiscardedPath("正文/第二幕.txt", [PRE]), false);
    eq(discard(p, "_废-第一幕/一话.txt", PRE).renamed[0].to, "_废-第一幕/一话.txt", "住在废弃页里的不再套第二层");
    eq(discard(p, "_废-第一幕.txt", PRE).renamed[0].to, "_废-第一幕.txt");
    createNode(p, "第一幕.txt"); const again = discard(p, "第一幕.txt", PRE); assert(/^_废-第一幕-[0-9a-f]{4}\.txt$/.test(again.renamed[0].to), "根下撞名 → hex4");
    eq(discard(p, "散.txt", PRE).detached, 0);
  });
  it("purge：只对废弃的页；连它文件夹里的一起删；指向它们的边、cover、editor-state 清掉", () => {
    const p = book(); const now = tick();
    throws(() => purge(p, "正文/第一幕.txt", [PRE]), /not a discarded page/);
    link(p, "设定.txt", "正文/第一幕/一话.txt", { now }); p.cover = "正文/第一幕/二话.txt"; p.editorState.last = "正文/第一幕/一话.txt";
    discard(p, "正文/第一幕.txt", PRE);
    const gone = purge(p, "_废-第一幕.txt", [PRE]); check(p);
    eq(gone[0], "_废-第一幕.txt"); eq(gone.length, 3);
    eq(keys(p), "散.txt | 正文.txt | 正文/第二幕.txt | 正文/第二幕/三话.txt | 设定.txt");
    eq(links(p, "设定.txt").length, 0); eq(p.cover, null); eq(p.editorState.last, null); eq(L(p), "[]");
  });
  it("deleteNode：连子树一起删；不存在 → false", () => {
    const p = book(); eq(deleteNode(p, "正文.txt"), true); check(p); eq(keys(p), "散.txt | 设定.txt"); eq(T(p), '["设定.txt"]'); eq(deleteNode(p, "正文.txt"), false);
  });
});

describe("project/graph · 查询、顺序、hidden、links、字节页", () => {
  it("查询：inTree / treeParent / treeSiblings / treeChildren / treePath；散页全空", () => {
    const p = book();
    eq(treeParent(p, "正文/第一幕/一话.txt"), "正文/第一幕.txt"); eq(treeParent(p, "正文.txt"), null);
    eq(treeSiblings(p, "正文/第一幕.txt").join(","), "正文/第一幕.txt,正文/第二幕.txt");
    eq(treePath(p, "正文/第一幕/二话.txt").join(" > "), "正文.txt > 正文/第一幕.txt > 正文/第一幕/二话.txt");
    eq(treeSiblings(p, "散.txt").length, 0); eq(treePath(p, "散.txt").length, 0); eq(treeChildren(p, "散.txt").length, 0);
  });
  it("DFS 前序；prev / next 首尾 null；moveUp / moveDown 同层交换；reorderChildren 整层换序、不是排列就抛", () => {
    const p = book();
    eq(dfsOrder(p).join(","), "正文.txt,正文/第一幕.txt,正文/第一幕/一话.txt,正文/第一幕/二话.txt,正文/第二幕.txt,正文/第二幕/三话.txt,设定.txt");
    eq(dfsPrev(p, "正文.txt"), null); eq(dfsNext(p, "设定.txt"), null); eq(dfsNext(p, "正文/第一幕/二话.txt"), "正文/第二幕.txt"); eq(dfsNext(p, "散.txt"), null);
    eq(moveDown(p, "正文/第一幕.txt"), true); eq(treeChildren(p, "正文.txt").join(","), "正文/第二幕.txt,正文/第一幕.txt"); eq(moveDown(p, "正文/第一幕.txt"), false); eq(moveUp(p, "散.txt"), false);
    eq(reorderChildren(p, "正文.txt", ["正文/第一幕.txt", "正文/第二幕.txt"]), true); eq(reorderChildren(p, "正文.txt", ["正文/第一幕.txt", "正文/第二幕.txt"]), false);
    eq(reorderChildren(p, null, ["设定.txt", "正文.txt"]), true); eq(dfsOrder(p)[0], "设定.txt");
    throws(() => reorderChildren(p, "正文.txt", ["正文/第一幕.txt"]), /permutation/); check(p);
  });
  it("hidden：自己的旗子 + 祖先传播；出门的页序剪掉整支；点名导出的那一页一定在；搬家跟着走", () => {
    const p = book(); setHidden(p, "正文/第一幕.txt", true);
    eq(isHidden(p, "正文/第一幕/一话.txt"), false); eq(isHiddenInTree(p, "正文/第一幕/一话.txt"), true); eq(hiddenAncestor(p, "正文/第一幕/一话.txt"), "正文/第一幕.txt");
    eq(visibleOrder(p).join(","), "正文.txt,正文/第二幕.txt,正文/第二幕/三话.txt,设定.txt");
    eq(visibleSubtreeOrder(p, "正文/第一幕.txt").join(","), "正文/第一幕.txt,正文/第一幕/一话.txt,正文/第一幕/二话.txt");
    renameNode(p, "正文/第一幕.txt", "序幕.txt"); eq(isHidden(p, "正文/序幕.txt"), true);
  });
  it("links（界面这一版不显示，数据留着）：末尾追加、不重复、目标必须有文件；unlink；backlinks 是查询", () => {
    const p = book(); const now = tick();
    link(p, "设定.txt", "散.txt", { now }); link(p, "设定.txt", "正文.txt", { now }); eq(link(p, "设定.txt", "散.txt", { now }), false);
    eq(links(p, "设定.txt").join(","), "散.txt,正文.txt"); eq(backlinks(p, "散.txt").join(","), "设定.txt");
    throws(() => link(p, "设定.txt", "没有.txt"), /no such page/);
    eq(unlink(p, "设定.txt", "散.txt", now), true); eq(unlink(p, "设定.txt", "散.txt", now), false);
  });
  it("setNodeText 内容变了才 touch modified；search 搜页名（最后一段）或正文，图片页只搜名字；exportSubtree 拼 txt", () => {
    const p = book(); const now = tick();
    const m0 = p.nodes.get("设定.txt").modified; eq(setNodeText(p, "设定.txt", "", now), false); eq(p.nodes.get("设定.txt").modified, m0);
    setNodeText(p, "正文/第一幕/一话.txt", "夏音来了", now); setNodeText(p, "正文/第一幕.txt", "幕", now);
    eq(search(p, "夏音").join(","), "正文/第一幕/一话.txt"); eq(search(p, "正文").join(","), "正文.txt", "文件夹名不算页名");
    createBytesNode(p, "夏音.png", new TextEncoder().encode("正文"), now); eq(search(p, "夏音").includes("夏音.png"), true);
    eq(exportSubtree(p, "正文/第一幕.txt"), "幕\n\n夏音来了\n\n\n");
  });
  it("字节页：uniqueNodeName 在那个文件夹里查重；createBytesNode 落点 after / under / 根下散页；replaceNodeBytes 保名", () => {
    const p = book(); const now = tick();
    eq(uniqueNodeName(p, "正文/第二幕/一话.jpg"), "正文/第二幕/一话.jpg"); assert(/^正文\/第一幕\/一话-[0-9a-f]{4}\.jpg$/.test(uniqueNodeName(p, "正文/第一幕/一话.jpg")));
    const a = createBytesNode(p, "图.png", new Uint8Array([1]), now, { after: "正文/第一幕/一话.txt" });
    eq(a, "正文/第一幕/图.png"); eq(treeChildren(p, "正文/第一幕.txt").join(","), "正文/第一幕/一话.txt,正文/第一幕/图.png,正文/第一幕/二话.txt");
    eq(createBytesNode(p, "图.png", new Uint8Array([2]), now, { under: "设定.txt" }), "设定/图.png");
    eq(createBytesNode(p, "图.png", new Uint8Array([3]), now), "图.png"); eq(inTree(p, "图.png"), false);
    replaceNodeBytes(p, "图.png", new Uint8Array([9]), now); eq(p.contents.get("图.png")[0], 9); check(p);
  });
});

describe("project/graph · Markdown 页（.md，v4.0.1）：和 .txt 同是正文页，换扩展名 = 改名", () => {
  it("search 搜得到 .md 的正文；exportSubtree 拼进去；重名照旧不带扩展名比", () => {
    const p = book(); const now = tick();
    insertChild(p, "正文/第一幕.txt", "笔记.md", now); setNodeText(p, "正文/第一幕/笔记.md", "# 夏音\n", now);
    eq(search(p, "夏音").join(","), "正文/第一幕/笔记.md");
    assert(exportSubtree(p, "正文/第一幕.txt").includes("# 夏音"));
    const r = insertChild(p, "正文/第一幕.txt", "一话.md", now); eq(r.created, false); eq(r.name, "正文/第一幕/一话.txt", "已有一话.txt = 就是它"); check(p);
  });
  it("renameNode 只换扩展名：子页的路径不动、字节还是同一个对象、入链跟着、moved 记一条；换回来 = 原样", () => {
    const p = book(); const now = tick(); link(p, "散.txt", "正文/第一幕.txt", { now }); p.moved.length = 0;
    const bytes = p.contents.get("正文/第一幕.txt"), before = keys(p), tree = T(p);
    renameNode(p, "正文/第一幕.txt", "第一幕.md", now);
    assert(p.contents.get("正文/第一幕.md") === bytes, "字节对象没换（写回时原样塞回）"); eq(p.contents.has("正文/第一幕.txt"), false);
    eq(treeChildren(p, "正文/第一幕.md").join(","), "正文/第一幕/一话.txt,正文/第一幕/二话.txt"); eq(links(p, "散.txt").join(","), "正文/第一幕.md");
    eq(p.moved.filter((m) => m.from !== m.to).map((m) => `${m.from}→${m.to}`).join(), "正文/第一幕.txt→正文/第一幕.md", "路径变了的只有它自己"); check(p);
    renameNode(p, "正文/第一幕.md", "第一幕.txt", now); eq(keys(p), before); eq(T(p), tree); assert(p.contents.get("正文/第一幕.txt") === bytes); check(p);
  });
});
