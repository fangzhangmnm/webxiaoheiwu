// 目录的行（v4.0.29）。created 2026-12-29 by Claude Code
import { describe, it, eq } from "./runner.mjs";
const { tocRows, rowsAbove, foldableRows, placeBefore, BOOK, OUTSIDE } = await import("../src/project/toc-rows.ts");
const { unfoldTyped } = await import("../src/project/page-label.ts");

const src = (over = {}) => ({
  title: "样书", current: "b/b1.txt", figures: new Set(["n/图.png"]),
  tree: ["20260102 a.txt", { name: "b.txt", children: ["b/b1.txt", { name: "b/b2.txt", children: ["b/b2/深.txt"] }] }, { name: "n.md", children: ["n/图.png", "n/话.txt", "n/剩.png"] }],
  loose: [{ name: "_废-x.txt", children: ["_废-x/y.txt"] }],
  names: ["20260102 a.txt", "b.txt", "b/b1.txt", "b/b2.txt", "b/b2/深.txt", "n.md", "n/图.png", "n/话.txt", "n/剩.png", "_废-x.txt", "_废-x/y.txt", "散.txt"], ...over });
const view = (open, over = {}) => ({ open: new Set(open), hideDate: true, canEdit: true, hidden: () => false, discarded: (n) => n.startsWith("_废-"), tip: () => "tip", text: { outside: (n) => `外${n}`, used: (n) => `配${n}`, unused: (n) => `剩${n}` }, ...over });
const show = (rows) => rows.map((r) => " ".repeat(r.depth) + r.label + (r.caret === "open" ? "▾" : r.caret === "closed" ? "▸" : "") + (r.marks.includes("here") ? "*" : "")).join("\n");

describe("project/toc-rows · 整本书的树", () => {
  it("合着：书名、顶层、不在目录里的一组", () => eq(show(tocRows(src(), view([]))), "样书\n a\n b▸\n n▸\n外2▸"));
  it("展开：逐层缩进，当前页有记号；配图和没用到的图各收成一行，排在子节后面", () => {
    eq(show(tocRows(src(), view(["b.txt", "n.md"]))), "样书\n a\n b▾\n  b1*\n  b2▸\n n▾\n  话\n  配1▸\n  剩1▸\n外2▸");
  });
  it("主干外：散页在前，废弃的在后、变淡", () => {
    const rows = tocRows(src(), view([OUTSIDE, "_废-x.txt"]));
    eq(show(rows).split("\n").slice(-4).join("|"), "外2▾| 散| _废-x▾|  y"); eq(rows.at(-2).marks.join(), "hidden");
  });
  it("日期写在后面；锁着 = 不能拖、不能改名；书名那一行永远不能拖", () => {
    const a = tocRows(src(), view([]))[1]; assertTag(a); eq(a.drag && a.rename, true);
    const b = tocRows(src(), view([], { canEdit: false }))[1]; eq(b.drag || b.rename, false);
    eq(tocRows(src(), view([]))[0].drag, false);
  });
  it("露出一页要展开哪几行", () => {
    eq(rowsAbove(src(), "b/b2/深.txt").join(), "b.txt,b/b2.txt"); eq(rowsAbove(src(), "n/图.png").length, 2); eq(rowsAbove(src(), "散.txt").join(), OUTSIDE); eq(rowsAbove(src(), "_废-x/y.txt").join(), OUTSIDE + ",_废-x.txt"); eq(rowsAbove(src(), "b.txt").length, 0);
    const deep = tocRows(src({ current: "n/图.png" }), view(rowsAbove(src(), "n/图.png"))); eq(deep.some((r) => r.marks.includes("here")), true);
    eq(foldableRows(src()).join(), "b.txt,b/b2.txt,n.md,_废-x.txt"); eq(tocRows(src(), view([]))[0].id, BOOK);
  });
  it("放下的位置", () => { eq(placeBefore(["a", "b", "c"], "c", "a").join(), "c,a,b"); eq(placeBefore(["a", "b"], "a", null).join(), "b,a"); eq(placeBefore(["a", "b"], "x", "b").join(), "a,x,b"); eq(placeBefore(["a"], "x", "//used/n").join(), "a,x"); });
  it("收起日期时改名：改的是日期后面那一段；自己打了日期照打的算；空的不动", () => {
    eq(unfoldTyped("20260102 夏祭.txt", "秋祭", true), "20260102 秋祭"); eq(unfoldTyped("20260102-夏祭.txt", " 秋祭 ", true), "20260102-秋祭"); eq(unfoldTyped("20260102 夏祭.txt", "20260203 秋", true), "20260203 秋");
    eq(unfoldTyped("20260102 夏祭.txt", "秋祭", false), "秋祭"); eq(unfoldTyped("夏祭.txt", "秋祭", true), "秋祭"); eq(unfoldTyped("20260102 夏祭.txt", " ", true), "");
  });
});
function assertTag(r) { eq(r.tag.label, "tip"); eq(/1\/2$/.test(r.tag.text), true); }
