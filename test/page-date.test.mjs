// 立项日期（v3.1.1）：出处只有页名开头的八位日期。created 2026-12-01 by Claude Fable 5.2
import { describe, it, eq } from "./runner.mjs";
const { pageDate, withPageDate, fmtPageDate, parseDateInput, dateSortKey, dayOf, typedWithDate } = await import("../src/project/page-date.ts");

describe("project/page-date · 立项日期只从页名开头读（user 2026-12-01「真相只有书名日期和修改时间」）", () => {
  it("pageDate：八位日期 + 分隔 + 其余；整个名字就是日期也认；不像日期的不认；图片页看扩展名之前", () => {
    eq(JSON.stringify(pageDate("20260102 夏祭.txt")), JSON.stringify({ date: "20260102", rest: "夏祭" }));
    eq(JSON.stringify(pageDate("20260102-夏祭.txt")), JSON.stringify({ date: "20260102", rest: "夏祭" }));
    eq(JSON.stringify(pageDate("20260102.txt")), JSON.stringify({ date: "20260102", rest: "" }));
    eq(JSON.stringify(pageDate("20260102 立绘.png")), JSON.stringify({ date: "20260102", rest: "立绘" }));
    eq(JSON.stringify(pageDate("20260102 夏祭.md")), JSON.stringify({ date: "20260102", rest: "夏祭" }));
    eq(JSON.stringify(pageDate("20260102.md")), JSON.stringify({ date: "20260102", rest: "" }));
    eq(pageDate("夏祭.txt"), null);
    eq(pageDate("20261302 夏祭.txt"), null, "13 月不是日期");
    eq(pageDate("202601021 夏祭.txt"), null, "九位数字不是日期");
    eq(pageDate("夏祭 20260102.txt"), null, "只看开头");
  });
  it("withPageDate：有日期只换那八位（分隔照旧）；没有就加在前面；去掉；名字只有日期时去不掉", () => {
    eq(withPageDate("20260102-夏祭.txt", "20251231"), "20251231-夏祭.txt");
    eq(withPageDate("夏祭.txt", "20260102"), "20260102 夏祭.txt");
    eq(withPageDate("立绘.png", "20260102"), "20260102 立绘.png");
    eq(withPageDate("夏祭.md", "20260102"), "20260102 夏祭.md"); eq(withPageDate("20260102-夏祭.md", "20251231"), "20251231-夏祭.md"); eq(withPageDate("20260102 夏祭.md", null), "夏祭.md");
    eq(withPageDate("20260102 夏祭.txt", null), "夏祭.txt");
    eq(withPageDate("夏祭.txt", null), "夏祭.txt");
    eq(withPageDate("20260102.txt", null), null);
    eq(withPageDate("20260102.txt", "20260203"), "20260203.txt");
  });
  it("typedWithDate：建页时日期写进名字框；打到一半、空着、带扩展名都行", () => {
    eq(typedWithDate("夏祭", "20270101"), "20270101 夏祭");
    eq(typedWithDate("", "20270101"), "20270101 ");
    eq(typedWithDate("20270101 ", "20261231"), "20261231 ");
    eq(typedWithDate("20260102-夏祭.md", "20270101"), "20270101-夏祭.md");
    eq(typedWithDate("20260102 夏祭.md", null), "夏祭.md");
    eq(typedWithDate("20260102 ", null), "");
    eq(typedWithDate("夏祭 ", null), "夏祭 ");
  });
  it("parseDateInput：八位 / 带分隔 / 中文 / 省略年 = 今年；不是真日期的不收", () => {
    const now = new Date(2026, 11, 1);
    eq(parseDateInput("20260102", now), "20260102");
    eq(parseDateInput(" 2026-1-2 ", now), "20260102");
    eq(parseDateInput("2026/01/02", now), "20260102");
    eq(parseDateInput("2026.1.2", now), "20260102");
    eq(parseDateInput("2026年1月2日", now), "20260102");
    eq(parseDateInput("1/2", now), "20260102");
    eq(parseDateInput("1月2日", now), "20260102");
    eq(parseDateInput("2026-02-30", now), null);
    eq(parseDateInput("昨天", now), null);
    eq(parseDateInput("", now), null);
  });
  it("显示和排序键：2026/1/2；有立项日期用它，没有用修改时间那天", () => {
    eq(fmtPageDate("20260102"), "2026/1/2");
    const ms = new Date(2025, 4, 6, 23, 59).getTime();
    eq(dayOf(ms), "20250506"); eq(dayOf(0), "");
    eq(dateSortKey("20260102 夏祭.txt", ms), "20260102");
    eq(dateSortKey("夏祭.txt", ms), "20250506");
  });
});
