// 页名显示（src/project/naming.ts）。created 2026-09-10 by Claude Fable 5.1
import { describe, it, eq } from "./runner.mjs";
const { nodeDisplayName, naturalCompare, cnNumber } = await import("../src/project/naming.ts");
describe("project/naming · 显示名去 .txt / .md（无任何自动起名，2026-09-10 user 拍板）", () => {
  it("nodeDisplayName 只剥正文页的扩展名", () => { eq(nodeDisplayName("作品.txt"), "作品"); eq(nodeDisplayName("图.jpg"), "图.jpg"); eq(nodeDisplayName("a.TXT"), "a"); eq(nodeDisplayName("卷/笔记.md"), "笔记"); eq(nodeDisplayName("v4.0"), "v4.0"); });
});
describe("project/naming · 自然排序（v3.1.0，user 2026-12-01「一键自然排序」）", () => {
  it("cnNumber：单位读法 / 逐位读法 / 读不通 = null", () => {
    eq(cnNumber("十"), 10); eq(cnNumber("十一"), 11); eq(cnNumber("二十"), 20); eq(cnNumber("一百零五"), 105); eq(cnNumber("两千"), 2000); eq(cnNumber("三万"), 30000); eq(cnNumber("一二三"), 123); eq(cnNumber("〇"), 0);
  });
  it("naturalCompare：数字按大小、中文数字按大小、倒序排回正序、.txt 不参与、键相同保持原先后", () => {
    const sort = (xs) => [...xs].sort(naturalCompare).join("|");
    eq(sort(["第10章.txt", "第2章.txt", "第1章.txt"]), "第1章.txt|第2章.txt|第10章.txt");
    eq(sort(["第十一章.txt", "第十章.txt", "第二章.txt", "第一章.txt"]), "第一章.txt|第二章.txt|第十章.txt|第十一章.txt");
    eq(sort(["20261130.txt", "20261001.txt", "20260905.txt"]), "20260905.txt|20261001.txt|20261130.txt");
    eq(sort(["b10.txt", "B2.txt", "a.txt"]), "a.txt|B2.txt|b10.txt");
    eq(sort(["第1话.txt", "第一话.txt"]), "第1话.txt|第一话.txt", "键相同 = 原先后");
  });
});
