// 人打的名字 → 页的文件名（src/project/name-input.ts）。created 2026-12-24 by Claude Code
import { describe, it, eq } from "./runner.mjs";
const { normalizeNodeName, renamedNodeName } = await import("../src/project/name-input.ts");

describe("project/name-input · 新页：没打扩展名就补上选的那一种", () => {
  it("缺省 .txt、选了 Markdown 补 .md；明着打了认得的扩展名照打的算；点后面不是扩展名 = 名字的一部分", () => {
    eq(normalizeNodeName("夏祭"), "夏祭.txt"); eq(normalizeNodeName("夏祭", "md"), "夏祭.md"); eq(normalizeNodeName("  夏  祭 ", "md"), "夏 祭.md");
    eq(normalizeNodeName("夏祭.txt", "md"), "夏祭.txt"); eq(normalizeNodeName("夏祭.md"), "夏祭.md"); eq(normalizeNodeName("图.png"), "图.png");
    eq(normalizeNodeName("v4.0"), "v4.0.txt"); eq(normalizeNodeName("第1.5话", "md"), "第1.5话.md");
  });
  it("空 / 带斜杠 = 不合法", () => { eq(normalizeNodeName("  "), null); eq(normalizeNodeName("a/b"), null); });
});
describe("project/name-input · 改名不换页的种类", () => {
  it("正文页留着自己的扩展名；明着打另一种才换", () => {
    eq(renamedNodeName("卷/旧.md", "新"), "新.md"); eq(renamedNodeName("卷/旧.txt", "新"), "新.txt"); eq(renamedNodeName("旧.MD", "新"), "新.MD");
    eq(renamedNodeName("旧.md", "新.txt"), "新.txt"); eq(renamedNodeName("旧.txt", "新.md"), "新.md");
    eq(renamedNodeName("旧.md", "v4.0"), "v4.0.md"); eq(renamedNodeName("旧.md", "图.jpg"), "图.jpg.md", "正文页改不成图片页");
  });
  it("图片页扩展名锁死；认不出种类的页打同一个扩展名就留着；空名 = 不合法", () => {
    eq(renamedNodeName("图.png", "新图"), "新图.png"); eq(renamedNodeName("图.png", "新图.PNG"), "新图.png"); eq(renamedNodeName("图.png", "新图.jpg"), "新图.jpg.png");
    eq(renamedNodeName("杂.dat", "新.dat"), "新.dat"); eq(renamedNodeName("杂.dat", "新"), "新.txt"); eq(renamedNodeName("旧.md", " "), null);
  });
});
