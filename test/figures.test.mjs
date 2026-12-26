// 正文里的贴图（工单 pictures-1，v4.0.25）：哪些算配图、侧栏和翻页怎么待它、自动起名、同一张只存一份、多大才问。created 2026-12-26 by Claude Code（会话 wxhw-kb5）
import { describe, it, eq, assert } from "./runner.mjs";
import { figuresIn } from "../src/markdown/figures.ts";
import { FIGURE_SHORT, fitShort } from "../src/image/policy.ts";
import { likeness } from "../src/image/import-image.ts";
import { createProjectSession } from "../src/project/session.ts";

const enc = (s) => new TextEncoder().encode(s), png = (n) => new Uint8Array([1, 2, n]);
const used = (o) => [...figuresIn(new Map(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? enc(v) : v])))].sort().join();

describe("哪些算配图", () => {
  it("在 Markdown 页的文件夹里、正文用着", () => eq(used({ "一.md": "![](一/a.png)", "一/a.png": png(1), "一/b.png": png(2) }), "一/a.png"));
  it("别的页借用的也算用着；代码里写着的不算", () => { eq(used({ "一.md": "", "一/a.png": png(1), "二.md": "![](一/a.png)" }), "一/a.png"); eq(used({ "一.md": "`![](一/a.png)`", "一/a.png": png(1) }), ""); });
  it("顶层的、纯文本页下面的图片页：还是单独的一页", () => { eq(used({ "a.png": png(1), "一.md": "![](a.png)" }), ""); eq(used({ "册.txt": "", "册/a.png": png(1), "一.md": "![](册/a.png)" }), ""); });
  it("名字有空格、转义过的地址", () => eq(used({ "第 一.md": "![](<第 一/图 1.png>) ![](%E7%AC%AC%20%E4%B8%80/b.png)", "第 一/图 1.png": png(1), "第 一/b.png": png(2) }), "第 一/b.png,第 一/图 1.png"));
});

describe("侧栏、翻页", () => {
  const book = () => {
    const s = createProjectSession({ read: async () => null, write: async () => ({}) });
    s.create("书.webxiaoheiwu.zip", "一.md"); s.newChild("细.md"); s.jump("一.md");
    for (const n of ["a.png", "b.png"]) s.addBytesPage(n, png(n.charCodeAt(0)), { under: "一.md" });
    s.newSibling("二.md"); s.jump("一.md"); return s;
  };
  it("用着的收进配图，没用到的留在子节里；删掉那一行又回来", () => {
    const s = book(), look = () => { const n = s.neighborhood(); return `${n.children.join()}|${n.figures.join()}`; };
    eq(look(), "一/细.md,一/a.png,一/b.png|"); s.setCurrentText("![](一/a.png)"); eq(look(), "一/细.md,一/b.png|一/a.png"); s.setCurrentText(""); eq(look(), "一/细.md,一/a.png,一/b.png|");
  });
  it("上一页、下一页跳过配图；站在配图上照样翻得出去", () => {
    const s = book(); s.setCurrentText("![](一/a.png) ![](一/b.png)");
    s.jump("一/细.md"); eq(s.neighborhood().next, "二.md"); s.jump("二.md"); eq(s.neighborhood().prev, "一/细.md");
    s.jump("一/a.png"); const n = s.neighborhood(); eq(`${n.prev} ${n.next} ${n.siblings.join()}`, "一/细.md 二.md 一/细.md,一/a.png");
  });
  it("拖着换子节的先后：没列出来的配图一张不少", () => {
    const s = book(); s.setCurrentText("![](一/a.png)"); eq(s.treeReorder("一.md", ["一/b.png", "一/细.md"]), true); eq(s.treeChildrenOf("一.md").join(), "一/b.png,一/细.md,一/a.png");
  });
});

describe("多大才问、像不像", () => {
  it("手机截图、1920×1080 的横屏都不到线", () => { for (const [w, h] of [[1080, 1920], [1080, 2400], [1920, 1080], [1080, 1350]]) assert(Math.min(w, h) <= FIGURE_SHORT); });
  it("按短边缩，比例不变，不放大", () => { eq(JSON.stringify(fitShort({ w: 2560, h: 1600 }, 1080)), '{"w":1728,"h":1080}'); eq(JSON.stringify(fitShort({ w: 400, h: 300 }, 1080)), '{"w":400,"h":300}'); });
  it("相关系数：自己和自己 = 1", () => { const v = Float64Array.from([0.6, -0.8]); eq(Math.round(likeness(v, v) * 1e6), 1e6); });
});
