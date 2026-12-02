// 页的路径（契约 ai-docs/20261201-path-identity-contract.md §1）：纯函数。created 2026-12-01 by Claude Fable 5.2
import { describe, it, eq } from "./runner.mjs";
const { pageStem, pathName, pathDir, joinPath, childDir, pathDepth, siblingKey, pathKey, isValidPagePath, isInsideSubtree, rebasePath } = await import("../src/project/page-path.ts");

describe("project/page-path · 页的身份 = 从 pages/ 起的路径（user 2026-12-01「名字就是唯一真相」）", () => {
  it("pageStem：不带扩展名的页名；点在开头或结尾不算扩展名；名字里别的点留着", () => {
    eq(pageStem("第三章.txt"), "第三章");
    eq(pageStem("夏音.JPG"), "夏音");
    eq(pageStem("v1.2 笔记.txt"), "v1.2 笔记");
    eq(pageStem("没有扩展名"), "没有扩展名");
    eq(pageStem("结尾有点."), "结尾有点.");
  });
  it("拆和拼：名字、所在文件夹、孩子住的文件夹、层数", () => {
    eq(pathName("第三章/插图.jpg"), "插图.jpg");
    eq(pathName("第三章.txt"), "第三章.txt");
    eq(pathDir("第三章/第一节/1.jpg"), "第三章/第一节");
    eq(pathDir("第三章.txt"), "");
    eq(joinPath("", "第三章.txt"), "第三章.txt");
    eq(joinPath("第三章", "1.jpg"), "第三章/1.jpg");
    eq(childDir("第三章.txt"), "第三章");
    eq(childDir("第三章/第一节.txt"), "第三章/第一节");
    eq(pathDepth("第三章.txt"), 0);
    eq(pathDepth("第三章/第一节/1.jpg"), 2);
  });
  it("重名只在兄弟之间比，按不带扩展名的名字（大小写不敏感 + NFC）", () => {
    eq(siblingKey("夏音.txt"), siblingKey("夏音.jpg"), "不同扩展名也算重名（user「最好不同后缀名的东西也不重名」）");
    eq(siblingKey("Note.txt"), siblingKey("note.TXT"));
    eq(siblingKey("é.txt"), siblingKey("é.txt"), "NFC");
    eq(pathKey("第三章/1.jpg") === pathKey("第四章/1.jpg"), false, "不同父亲下可以都叫 1");
    eq(pathKey("第三章/1.jpg"), pathKey("第三章/1.txt"));
    eq(pathKey("Ch/1.jpg"), pathKey("ch/1.JPG"));
  });
  it("isValidPagePath：每一段都要是合法的单段名字", () => {
    eq(isValidPagePath("第三章/1.jpg"), true);
    eq(isValidPagePath("第三章.txt"), true);
    eq(isValidPagePath(""), false);
    eq(isValidPagePath("第三章//1.jpg"), false, "空段");
    eq(isValidPagePath("/第三章.txt"), false);
    eq(isValidPagePath("第三章/.隐藏.txt"), false, "段不以点开头");
    eq(isValidPagePath("第三章/a:b.txt"), false);
  });
  it("isInsideSubtree / rebasePath：一页搬家，子树里的路径跟着换开头", () => {
    eq(isInsideSubtree("第三章.txt", "第三章/1.jpg"), true);
    eq(isInsideSubtree("第三章.txt", "第三章/第一节/1.jpg"), true);
    eq(isInsideSubtree("第三章.txt", "第三章.txt"), false, "不含自己");
    eq(isInsideSubtree("第三章.txt", "第三章二/1.jpg"), false, "只是开头几个字一样");
    eq(rebasePath("第三章.txt", "第三章.txt", "卷一/终章.txt"), "卷一/终章.txt");
    eq(rebasePath("第三章/第一节/1.jpg", "第三章.txt", "卷一/终章.txt"), "卷一/终章/第一节/1.jpg");
    eq(rebasePath("第四章/1.jpg", "第三章.txt", "卷一/终章.txt"), "第四章/1.jpg", "不在这棵子树里的不动");
  });
});
