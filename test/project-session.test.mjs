// 书会话（ADR-0008/0009/0010/0014）：新建 / 跳转 / 落盘 / 修改锁 / 树动词。created 2026-09-10 by Claude Fable 5.1（v2 同日）
import { describe, it, eq, assert } from "./runner.mjs";
import { ensureZipLoaded } from "./zip-node.mjs";
ensureZipLoaded();
const { createProjectSession } = await import("../src/project/session.ts");

function fakeStore() {
  const files = new Map(); const writes = [];
  return { files, writes, deps: { read: async (n) => files.get(n) ?? null, write: async (n, blob, o) => { files.set(n, blob); writes.push({ n, push: o.push }); return { pushed: o.push }; }, now: (() => { let t = 0; return () => ++t; })() } };
}
const throwsName = (fn, name) => { try { fn(); } catch (e) { if (e?.name !== name) throw new Error(`expected ${name}, got ${e?.name}: ${e?.message}`); return true; } throw new Error(`expected ${name} to be thrown`); };

describe("project/session · 新建 / 跳转不标脏 / 正文改了才脏 / 整包落盘往返", () => {
  it("create → 一个空页为当前、树的第一个节点；flush 写整包；再 open 回来一样", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("夏音.webxiaoheiwu.zip", "作品.txt");
    eq(ps.current(), "作品.txt"); assert(ps.dirty); assert(ps.isInTree("作品.txt")); eq(ps.order().join(), "作品.txt");
    ps.setCurrentText("第一段");
    const r = await ps.flush(true); eq(r.wrote, true); eq(r.pushed, true); assert(!ps.dirty);
    const ps2 = createProjectSession(s.deps); const o = await ps2.open("夏音.webxiaoheiwu.zip");
    eq(o.kind, "ok"); eq(o.warnings.length, 0); eq(ps2.current(), "作品.txt"); eq(ps2.currentText(), "第一段"); eq(ps2.order().join(), "作品.txt");
  });
  it("jump 到已有页不标脏；jump 到没有的名字 → 抛（占位符已废）；正文没变 setCurrentText 不脏", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "a.txt"); ps.setCurrentText("A"); await ps.flush(false);
    ps.spawn("b.txt", "B"); await ps.flush(false); assert(!ps.dirty);
    eq(ps.jump("a.txt"), "a.txt"); assert(!ps.dirty, "跳转不标脏");
    eq(ps.setCurrentText("A"), false); assert(!ps.dirty);
    let threw = false; try { ps.jump("祭祀线.txt"); } catch { threw = true; } assert(threw, "没有这页 → 抛"); eq(ps.current(), "a.txt"); assert(!ps.dirty); eq(ps.exists("祭祀线.txt"), false);
  });
  it("spawn（分裂）：新页带选中文字、成为当前页的孩子（末尾）、光标跳过去；当前页下面已有这个名字 = 跳到已有的、正文不覆盖；不加链接", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "场景.txt"); ps.setCurrentText("她推开门。他在窗边。");
    eq(ps.spawn("夏音.txt", "她推开门。"), "场景/夏音.txt"); eq(ps.current(), "场景/夏音.txt"); eq(ps.currentText(), "她推开门。"); assert(ps.isInTree("场景/夏音.txt"));
    ps.jump("场景.txt"); ps.spawn("路人.txt", "他在窗边。"); ps.jump("场景.txt");
    eq(ps.neighborhood().children.join("|"), "场景/夏音.txt|场景/路人.txt", "最新在末尾"); eq(ps.sidebar().length, 0, "不加链接");
    eq(ps.childTaken("场景.txt", "夏音.jpg"), true); eq(ps.childTaken("场景.txt", "别人.txt"), false);
    ps.spawn("夏音.TXT", "again"); eq(ps.current(), "场景/夏音.txt"); eq(ps.currentText(), "她推开门。", "撞名不覆盖正文");
  });
  it("addLink 只准已有页 / removeLink / setLinksOrder / rename 文件夹跟着改、引用跟着换 / remove 连子树 / find / backlinksOf / siblingTaken / drainMoved", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "大纲.txt");
    let threw = false; try { ps.addLink("大纲/第一章.txt"); } catch { threw = true; } assert(threw, "连到没有的页 → 抛");
    ps.newChild("第一章.txt"); ps.newChild("1.txt"); ps.jump("大纲.txt"); ps.newChild("第二章.txt"); ps.jump("大纲.txt");
    assert(ps.addLink("大纲/第一章.txt")); assert(ps.addLink("大纲/第二章.txt")); eq(ps.sidebar().join("|"), "大纲/第一章.txt|大纲/第二章.txt");
    ps.setLinksOrder(["大纲/第二章.txt", "大纲/第一章.txt", "ghost.txt"]); eq(ps.sidebar().join("|"), "大纲/第二章.txt|大纲/第一章.txt", "重排；悬空丢");
    ps.jump("大纲/第一章/1.txt"); ps.setCurrentText("山田妖精");
    eq(ps.siblingTaken("大纲/第一章.txt", "第二章.txt"), true); eq(ps.siblingTaken("大纲/第一章.txt", "第二章.jpg"), true, "不带扩展名比"); eq(ps.siblingTaken("大纲/第一章.txt", "第一章.txt"), false, "自己不算"); eq(ps.siblingTaken("大纲/第一章/1.txt", "第二章.txt"), false, "别的层不管");
    ps.drainMoved();
    eq(ps.rename("大纲/第一章.txt", "第一章-初稿.txt"), "大纲/第一章-初稿.txt");
    eq(ps.current(), "大纲/第一章-初稿/1.txt", "当前页在改名那一页的文件夹里：路径跟着换");
    eq(ps.drainMoved().map((m) => m.to).sort().join("|"), "大纲/第一章-初稿.txt|大纲/第一章-初稿/1.txt"); eq(ps.drainMoved().length, 0, "取走就清空");
    ps.jump("大纲.txt");
    eq(ps.sidebar().join("|"), "大纲/第二章.txt|大纲/第一章-初稿.txt"); eq(ps.neighborhood().children.join("|"), "大纲/第一章-初稿.txt|大纲/第二章.txt");
    eq(ps.backlinksOf("大纲/第一章-初稿.txt").join(), "大纲.txt");
    eq(ps.find("妖精").join(), "大纲/第一章-初稿/1.txt");
    assert(ps.removeLink("大纲/第二章.txt")); eq(ps.sidebar().length, 1);
    ps.remove("大纲/第一章-初稿.txt"); eq(ps.sidebar().length, 0, "删了页，指向它的边也没了"); eq(ps.neighborhood().children.join(), "大纲/第二章.txt"); assert(!ps.exists("大纲/第一章-初稿/1.txt"), "文件夹里的一起没了");
  });
  it("flush(push, {force}) 不脏也写（推云节律：本地落盘清了 dirty 之后 15s 推云还得交字节）；adoptName 只换身份", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "a.txt"); ps.setCurrentText("A"); await ps.flush(false); assert(!ps.dirty);
    eq((await ps.flush(true)).wrote, false, "不脏默认不写");
    const r = await ps.flush(true, { force: true }); eq(r.wrote, true); eq(r.pushed, true); eq(s.writes.at(-1).push, true);
    ps.adoptName("q.webxiaoheiwu.zip"); eq(ps.name, "q.webxiaoheiwu.zip"); assert(!ps.dirty, "改身份不标脏");
    ps.setCurrentText("A2"); await ps.flush(false); eq(s.writes.at(-1).n, "q.webxiaoheiwu.zip", "之后写新名");
  });
  it("too-new → 只读：不许改、flush 不写；v1 → not-project", async () => {
    const s = fakeStore();
    const { zipPack } = await import("../src/zip.ts");
    s.files.set("new.webxiaoheiwu.zip", await zipPack([{ path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 99, wroteWith: "x", tree: [], pages: {} }) }]));
    s.files.set("old.webxiaoheiwu.zip", await zipPack([{ path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 1, wroteWith: "x", pages: {} }) }, { path: "pages/a.txt", data: "A" }]));
    const ps = createProjectSession(s.deps); const o = await ps.open("new.webxiaoheiwu.zip");
    eq(o.kind, "too-new"); assert(ps.readOnly);
    let threw = false; try { ps.spawn("x.txt", ""); } catch { threw = true; } assert(threw);
    eq((await ps.flush(true)).wrote, false);
    eq((await ps.open("old.webxiaoheiwu.zip")).kind, "not-project");
  });
  it("open：没记位置 → 树首（不是名字序第一）", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "正文.txt"); ps.newChild("b.txt"); ps.jump("正文.txt"); ps.newSibling("a.txt"); ps.setBack([]); ps.project.editorState.last = null; await ps.flush(false);
    const ps2 = createProjectSession(s.deps); await ps2.open("p.webxiaoheiwu.zip"); eq(ps2.current(), "正文.txt");
  });
  it("open 竞态：慢的旧 open 不覆盖新的", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("a.webxiaoheiwu.zip", "a.txt"); await ps.flush(false); ps.create("b.webxiaoheiwu.zip", "b.txt"); await ps.flush(false);
    let release; const slow = new Promise((r) => { release = r; });
    const deps2 = { ...s.deps, read: async (n) => { if (n === "a.webxiaoheiwu.zip") await slow; return s.files.get(n) ?? null; } };
    const p2 = createProjectSession(deps2);
    const pa = p2.open("a.webxiaoheiwu.zip"); const pb = p2.open("b.webxiaoheiwu.zip");
    await pb; release(); const ra = await pa;
    eq(ra.kind, "unavailable"); eq(p2.name, "b.webxiaoheiwu.zip"); eq(p2.current(), "b.txt");
  });
});

describe("project/session · 主干树动词（ADR-0014）+ 邻域查询", () => {
  it("newSibling / newChild 当场建空文件、跳过去；这一层已有的名字 = 不新建（根下的散页 → 收进主干；已在主干上 → 只跳）；别的层同名照样新建；neighborhood", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "正文.txt");
    let r = ps.newChild("第一幕.txt"); eq(r.created, true); eq(r.placed, true); eq(ps.current(), "正文/第一幕.txt"); eq(ps.currentText(), "");
    r = ps.newChild("一话.txt"); ps.jump("正文/第一幕.txt"); r = ps.newSibling("第二幕.txt"); eq(ps.current(), "正文/第二幕.txt");
    ps.jump("正文.txt"); ps.spawn("散.txt", "loose"); ps.treeDetach("正文/散.txt"); assert(!ps.isInTree("散.txt")); ps.jump("正文/第二幕.txt"); ps.addLink("散.txt");
    eq(ps.order().join("|"), "正文.txt|正文/第一幕.txt|正文/第一幕/一话.txt|正文/第二幕.txt");
    let n = ps.neighborhood(); eq(n.current, "正文/第二幕.txt"); eq(n.inTree, true); eq(n.parent, "正文.txt"); eq(n.siblings.join("|"), "正文/第一幕.txt|正文/第二幕.txt"); eq(n.children.length, 0); eq(n.links.join(), "散.txt"); eq(n.incoming.length, 0); eq(n.prev, "正文/第一幕/一话.txt"); eq(n.next, null);
    r = ps.newChild("一话.txt"); eq(r.created, true, "第一幕下有一话，第二幕下照样能叫一话"); eq(ps.current(), "正文/第二幕/一话.txt");
    ps.jump("正文/第一幕.txt"); r = ps.newChild("一话.txt"); eq(r.created, false); eq(r.placed, false); eq(ps.current(), "正文/第一幕/一话.txt", "这一层已有 → 只跳");
    ps.jump("正文.txt"); r = ps.newSibling("散.txt"); eq(r.created, false); eq(r.placed, true); assert(ps.isInTree("散.txt")); eq(ps.order().slice(0, 2).join("|") + "|" + ps.order().at(-1), "正文.txt|正文/第一幕.txt|散.txt", "根下的散页收进主干、排到这里");
    eq(ps.treeDetach("散.txt"), 0); ps.jump("散.txt"); n = ps.neighborhood(); eq(n.inTree, false); eq(n.parent, null); eq(n.siblings.length, 0); eq(n.prev, null); eq(n.next, null); eq(n.incoming.join(), "正文/第二幕.txt");
    let threw = false; try { ps.newSibling("x.txt"); } catch { threw = true; } assert(threw, "不在主干上的页没有「+ 兄弟」");
    assert(ps.dirty);
  });
  it("treeUp / treeDown / treeOutdent / treeIndent / treeDetach / archiveAfter / archiveUnder / archiveAtEnd 都标脏、文件夹跟着搬、往返落盘", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "正文.txt"); ps.newChild("a.txt"); ps.jump("正文.txt"); ps.newChild("b.txt"); ps.jump("正文.txt"); ps.newSibling("设定.txt"); ps.jump("正文.txt"); await ps.flush(false); assert(!ps.dirty);
    assert(ps.treeUp("正文/b.txt")); assert(ps.dirty); eq(ps.neighborhood().children.join("|"), "正文/b.txt|正文/a.txt");
    assert(ps.treeDown("正文/b.txt")); eq(ps.neighborhood().children.join("|"), "正文/a.txt|正文/b.txt");
    assert(ps.treeOutdent("正文/b.txt")); eq(ps.order().join("|"), "正文.txt|正文/a.txt|b.txt|设定.txt");
    assert(ps.treeIndent("设定.txt")); eq(ps.neighborhood().siblings.join("|"), "正文.txt|b.txt"); eq(ps.pathOf("b/设定.txt").join("|"), "b.txt|b/设定.txt"); eq(ps.order().join("|"), "正文.txt|正文/a.txt|b.txt|b/设定.txt");
    eq(ps.treeDetach("b.txt"), 1, "移出主干 = 带着子树，原样成为另一棵树"); eq(ps.order().join("|"), "正文.txt|正文/a.txt"); assert(ps.exists("b.txt") && ps.exists("b/设定.txt")); assert(!ps.isInTree("b/设定.txt"));
    ps.jump("b.txt"); eq(ps.sidebar().length, 0, "不再把父子关系降成链接"); eq(ps.neighborhood().children.join(), "b/设定.txt", "子树没拆"); ps.jump("正文.txt");
    ps.archiveAfter("b.txt", "正文.txt"); eq(ps.order().join("|"), "正文.txt|正文/a.txt|b.txt|b/设定.txt");
    ps.archiveUnder("b.txt", "正文/a.txt"); eq(ps.order().join("|"), "正文.txt|正文/a.txt|正文/a/b.txt|正文/a/b/设定.txt"); eq(ps.pathOf("正文/a/b.txt").join("|"), "正文.txt|正文/a.txt|正文/a/b.txt");
    ps.archiveAtEnd("正文/a/b/设定.txt"); eq(ps.order().join("|"), "正文.txt|正文/a.txt|正文/a/b.txt|设定.txt"); eq(ps.pathOf("设定.txt").join(), "设定.txt");
    await ps.flush(false);
    const ps2 = createProjectSession(s.deps); await ps2.open("p.webxiaoheiwu.zip"); eq(ps2.order().join("|"), "正文.txt|正文/a.txt|正文/a/b.txt|设定.txt"); eq(ps2.upgrade(), null);
    eq(ps2.exportBranch("正文.txt"), "\n\n\n\n\n");
  });
});

describe("project/session · 修改锁在工件层：锁住 = 所有改动动词一律拒绝（user 2026-09-10「不要 ad hoc add hooks」）", () => {
  it("setReadOnly(true) 后：正文/spawn/兄弟/子节/连边/断边/排序/改名/删/废弃/彻底删/树移动六件/归档/图片/封面/断入边 全部不动；解锁本身仍可；解锁后恢复", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "作品.txt"); ps.setCurrentText("A"); ps.newChild("b.txt"); ps.setCurrentText("B"); ps.jump("作品.txt"); ps.spawn("c.txt", "C"); ps.treeDetach("作品/c.txt"); ps.jump("作品.txt"); ps.addLink("c.txt"); await ps.flush(false);
    ps.setReadOnly(true); assert(ps.dirty, "上锁 = 正经改动"); await ps.flush(false); assert(!ps.canMutate());
    const snap = () => JSON.stringify([[...ps.project.contents.keys()].sort(), [...ps.project.nodes].map(([k, v]) => [k, v.links]), ps.project.tree, ps.project.loose, ps.project.thumbnail]);
    const before = snap();
    eq(ps.setCurrentText("A2"), false);
    const verbs = [() => ps.spawn("x.txt", "t"), () => ps.newSibling("x.txt"), () => ps.newChild("x.txt"), () => ps.addLink("作品/b.txt"), () => ps.removeLink("c.txt"), () => ps.setLinksOrder([]), () => ps.rename("作品/b.txt", "bb.txt"), () => ps.remove("作品/b.txt"), () => ps.discard("c.txt", "_废-"), () => ps.purge("c.txt", ["_废-"]),
      () => ps.treeUp("作品/b.txt"), () => ps.treeDown("作品/b.txt"), () => ps.treeOutdent("作品/b.txt"), () => ps.treeIndent("作品/b.txt"), () => ps.treeDetach("作品/b.txt"), () => ps.archiveAfter("c.txt", "作品.txt"), () => ps.archiveUnder("c.txt", "作品.txt"), () => ps.archiveAtEnd("c.txt"),
      () => ps.addBytesPage("a.png", new Uint8Array([1])), () => ps.replaceBytes("作品/b.txt", new Uint8Array([1])), () => ps.setThumbnail(new Uint8Array([1])), () => ps.cutIncoming("作品.txt")];
    eq(verbs.length, 22); for (const v of verbs) throwsName(v, "LockedBookError");
    eq(snap(), before, "图纹丝不动"); assert(!ps.dirty);
    eq(ps.jump("作品/b.txt"), "作品/b.txt", "跳到已有页不算改动，锁着也能导航"); eq(ps.neighborhood().parent, "作品.txt", "查询不受锁挡"); eq(ps.exportBranch("作品.txt"), "A\n\nB\n");
    ps.jump("作品.txt");
    ps.setReadOnly(false); assert(ps.canMutate()); eq(ps.setCurrentText("B2"), true); assert(ps.treeIndent("作品/b.txt") === false);
  });
});

describe("project/session · 2.1 图片页 / 封面 / 断入边（ADR-0012/0013 + user 2026-09-10）", () => {
  it("addBytesPage：撞名 hex4、当前页末尾长一条边、不跳转；replaceBytes 保名保边；整包往返字节相同", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("书.webxiaoheiwu.zip", "作品.txt"); await ps.flush(false);
    const n1 = ps.addBytesPage("夏音.jpg", new Uint8Array([1, 2, 3])); eq(n1, "夏音.jpg"); eq(ps.current(), "作品.txt");
    const n2 = ps.addBytesPage("夏音.jpg", new Uint8Array([4])); assert(/^夏音-[0-9a-f]{4}\.jpg$/.test(n2), n2);
    eq(ps.sidebar().join("|"), `夏音.jpg|${n2}`);
    ps.replaceBytes("夏音.jpg", new Uint8Array([7, 7, 7, 7])); eq(ps.bytesOf("夏音.jpg").length, 4); eq(ps.sidebar().length, 2);
    assert(ps.dirty); await ps.flush(false);
    const ps2 = createProjectSession(s.deps); eq((await ps2.open("书.webxiaoheiwu.zip")).kind, "ok"); eq(Array.from(ps2.bytesOf("夏音.jpg")).join(), "7,7,7,7"); eq(ps2.sidebar().length, 2);
  });
  it("setThumbnail 标脏并随整包落盘；null 清掉", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("书.webxiaoheiwu.zip", "作品.txt"); await ps.flush(false); assert(!ps.dirty);
    ps.setThumbnail(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0])); assert(ps.dirty); await ps.flush(false);
    const ps2 = createProjectSession(s.deps); await ps2.open("书.webxiaoheiwu.zip"); eq(ps2.thumbnail().length, 5);
    ps2.setThumbnail(null); eq(ps2.thumbnail(), null); assert(ps2.dirty);
  });
  it("cutIncoming：断掉 from → 当前页 的入边（纯断边，不改名）；来源不存在 → false", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("书.webxiaoheiwu.zip", "作品.txt"); ps.spawn("b.txt", ""); ps.addLink("作品.txt"); ps.jump("作品.txt");
    eq(ps.backlinksOf("作品.txt").join(), "作品/b.txt");
    assert(ps.cutIncoming("作品/b.txt")); eq(ps.backlinksOf("作品.txt").length, 0); eq(ps.exists("作品.txt"), true); eq(ps.current(), "作品.txt");
    eq(ps.cutIncoming("nope.txt"), false); eq(ps.cutIncoming("作品/b.txt"), false);
  });
});


describe("project/session · 删除模型三动词（ADR-0014 §8 改写）", () => {
  it("discard：最上面那一页加前缀、子树跟着走、名字不动，外部 links 跟着换；purge 连子树、非废弃的拒；removeLink 永不改名", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "正文.txt"); ps.newChild("第一幕.txt"); ps.newChild("一话.txt"); ps.jump("正文.txt"); ps.spawn("笔记.txt", ""); ps.treeDetach("正文/笔记.txt"); ps.addLink("正文/第一幕/一话.txt"); ps.jump("正文.txt"); ps.addLink("笔记.txt");
    const r = ps.discard("正文/第一幕.txt", "_废-"); eq(r.detached, 1); eq(r.renamed.map((x) => x.to).join("|"), "_废-第一幕.txt|_废-第一幕/一话.txt");
    eq(ps.isDiscarded("_废-第一幕/一话.txt", ["_废-"]), true, "住在废弃页里 = 废弃的");
    eq(ps.order().join("|"), "正文.txt"); ps.jump("笔记.txt"); eq(ps.sidebar().join(), "_废-第一幕/一话.txt", "外部 link 跟着换");
    let threw = false; try { ps.purge("正文.txt", ["_废-"]); } catch { threw = true; } assert(threw);
    eq(ps.purge("_废-第一幕.txt", ["_废-"]).sort().join("|"), "_废-第一幕.txt|_废-第一幕/一话.txt"); eq(ps.sidebar().length, 0); assert(!ps.exists("_废-第一幕/一话.txt"));
    assert(ps.removeLink("正文.txt") === false); ps.jump("正文.txt"); assert(ps.removeLink("笔记.txt")); assert(ps.exists("笔记.txt"), "断开链接不改名不删");
    await ps.flush(false); const ps2 = createProjectSession(s.deps); eq((await ps2.open("p.webxiaoheiwu.zip")).warnings.length, 0);
  });
});

// 2026-09-29（Claude Fable 5.1）：落盘途中又有改动 → 写完不许清 dirty（否则那些改动成了「没标脏的改动」，不再落盘，关掉就丢）
describe("project/session · 落盘途中的改动不被清脏", () => {
  it("flush 写盘期间 setCurrentText → flush 返回后仍 dirty；再 flush 才把新字写下去", async () => {
    const files = new Map(); let release; const gate = new Promise((r) => (release = r));
    let slow = true;
    const ps = createProjectSession({ read: async (n) => files.get(n) ?? null, write: async (n, blob) => { if (slow) await gate; files.set(n, blob); return { pushed: false }; } });
    ps.create("p.webxiaoheiwu.zip", "a.txt"); ps.setCurrentText("第一版");
    const f = ps.flush(false);
    await new Promise((r) => setTimeout(r, 20));
    ps.setCurrentText("第一版，途中又写了");
    release(); const r = await f; eq(r.wrote, true);
    assert(ps.dirty, "途中的改动不在写下去的那一版里，dirty 必须留着");
    slow = false; const r2 = await ps.flush(false); eq(r2.wrote, true); assert(!ps.dirty);
    const ps2 = createProjectSession({ read: async (n) => files.get(n) ?? null, write: async () => ({ pushed: false }) });
    await ps2.open("p.webxiaoheiwu.zip"); eq(ps2.currentText(), "第一版，途中又写了");
  });
  it("落盘期间没有改动 → 照旧清 dirty", async () => {
    const files = new Map();
    const ps = createProjectSession({ read: async (n) => files.get(n) ?? null, write: async (n, blob) => { files.set(n, blob); return { pushed: false }; } });
    ps.create("p.webxiaoheiwu.zip", "a.txt"); ps.setCurrentText("x");
    await ps.flush(false); assert(!ps.dirty);
  });
});

// ── 书级偏好动词 setEditorPrefs（2026-10-21，周账 F-23；Claude Fable 5.1）：直写 editorState 不标脏 → 关书前没打字就丢（10-06 审计）──
describe("project/session · 书级偏好 setEditorPrefs 标脏 + 往返；锁着 / 太新只改内存（F-23）", () => {
  it("lineWidth / font / exportCovers 标脏、flush 落进 editor-state、重开回来；undefined = 删键", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "a.txt"); ps.setCurrentText("A"); await ps.flush(false); assert(!ps.dirty);
    ps.setEditorPrefs({ lineWidth: { charsPerLine: 14 }, font: "pinyin", exportCovers: { "a.txt": "a.txt" } });
    assert(ps.dirty, "书级偏好 = 正经改动");
    const r = await ps.flush(false); eq(r.wrote, true); assert(!ps.dirty);
    const ps2 = createProjectSession(s.deps); eq((await ps2.open("p.webxiaoheiwu.zip")).kind, "ok");
    eq(ps2.project.editorState.lineWidth.charsPerLine, 14); eq(ps2.project.editorState.font, "pinyin"); eq(ps2.project.editorState.exportCovers["a.txt"], "a.txt");
    ps2.setEditorPrefs({ font: undefined, exportCovers: undefined }); assert(ps2.dirty); await ps2.flush(false);
    const ps3 = createProjectSession(s.deps); await ps3.open("p.webxiaoheiwu.zip");
    eq(ps3.project.editorState.font, undefined, "undefined 删键"); eq(ps3.project.editorState.exportCovers, undefined); eq(ps3.project.editorState.lineWidth.charsPerLine, 14, "没动的留着");
  });
  it("修改锁着：只改内存、不标脏、flush 不写；格式太新同理", async () => {
    const s = fakeStore(); const ps = createProjectSession(s.deps);
    ps.create("p.webxiaoheiwu.zip", "a.txt"); ps.setCurrentText("A"); ps.setReadOnly(true); await ps.flush(false); assert(!ps.dirty);
    ps.setEditorPrefs({ lineWidth: { charsPerLine: 28 } });
    eq(ps.project.editorState.lineWidth.charsPerLine, 28, "内存里生效（这次打开的显示）"); assert(!ps.dirty, "锁着不标脏");
    eq((await ps.flush(false)).wrote, false);
    const { zipPack } = await import("../src/zip.ts");
    s.files.set("new.webxiaoheiwu.zip", await zipPack([{ path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 99, wroteWith: "x", tree: [], pages: {} }) }]));
    const pn = createProjectSession(s.deps); eq((await pn.open("new.webxiaoheiwu.zip")).kind, "too-new");
    pn.setEditorPrefs({ font: "pinyin" }); assert(!pn.dirty); eq((await pn.flush(false)).wrote, false, "太新：禁覆盖");
  });
  it("接口纪律：editor-state 的键只经 session 动词写——app.ts / mode.ts 里不许直写 / delete（10-06 审计「越窄接口摸内部」）", async () => {
    const { readFileSync } = await import("node:fs");
    for (const f of ["src/app.ts", "src/project/mode.ts"]) {
      const src = readFileSync(f, "utf8");
      const bad = src.match(/editorState\.[A-Za-z]+\s*=[^=]|delete\s+[^;]*editorState\./g) ?? [];
      eq(bad.length, 0, `${f} 直写 editorState：${bad.join(" | ")}`);
    }
  });
});
