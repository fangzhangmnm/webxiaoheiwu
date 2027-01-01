// 立项日期（纯函数，无 DOM）。created 2026-12-01 by Claude Fable 5.2
//   user 2026-12-01：「立项日期，不是理想日期」「所以真相只有书名日期和修改时间对吧。干净。做」「统一显示立项日期…修改日期别的地方显示或者不显示」
//   「我还是习惯用页名日期…文件夹也方便看，这个比json里面的日期更硬」。
//   · **立项日期只有一个出处：页名开头的八位日期**（yyyymmdd）。graph.json 里不存任何日期字段；没有程序、只看文件名也读得出来。
//   · 修改时间（graph.json pages[*].modified）只由程序写，人不能改（原来的「改时间…」同版退役）。
//   · 拆法和书库封面同一条（doc-model.splitDatedName：八位日期 + 分隔 + 其余），另外认「整个名字就是八位日期」。
//   · 改立项日期 = 改页名的前缀（走书模式现有的改名）。
import { splitDatedName } from "../doc-model.ts";
import { nodeKind } from "./format.ts";
import { pathName, pageStem } from "./page-path.ts";

/** 完整页名拆成 stem + 扩展名（正文页 .txt / .md、图片页 = 它自己的扩展名；认不出种类的 = 整个名字都是 stem）。 */
function splitExt(path: string): { stem: string; ext: string } {
  const name = pathName(path);   // 传进来的可以是路径：日期只在最后一段（页名）里
  if (nodeKind(name) === "other") return { stem: name, ext: "" };
  const stem = pageStem(name);
  return { stem, ext: name.slice(stem.length + 1) };   // 扩展名照原来的大小写
}
const validYmd = (y: number, m: number, d: number): boolean => { if (m < 1 || m > 12 || d < 1 || d > 31) return false; const dt = new Date(y, m - 1, d); return dt.getMonth() === m - 1 && dt.getDate() === d; };

/** 页名里的立项日期：`yyyymmdd`；没有 = null。rest = 去掉日期和分隔之后的名字（整个名字就是日期时 = ""）。 */
export function pageDate(name: string): { date: string; rest: string } | null {
  const { stem } = splitExt(name);
  if (/^\d{8}$/.test(stem)) return Number(stem.slice(4, 6)) >= 1 && Number(stem.slice(4, 6)) <= 12 && Number(stem.slice(6, 8)) >= 1 && Number(stem.slice(6, 8)) <= 31 ? { date: stem, rest: "" } : null;
  const s = splitDatedName(stem);
  return s.date ? { date: s.date, rest: s.title } : null;
}
/** 换 / 加 / 去掉页名开头的日期，返回新的完整页名。已有日期 = 只换那八位（分隔照旧）；没有 = `日期 + 空格 + 原名`；date = null = 去掉日期和分隔。
 *  去掉之后名字是空的（整个名字就是日期）→ null（没法去）。 */
export function withPageDate(name: string, date: string | null): string | null {
  const { stem, ext } = splitExt(name);
  const dot = ext ? "." + ext : "";
  const has = pageDate(name);
  if (date == null) { if (!has) return pathName(name); return has.rest ? has.rest + dot : null; }
  if (has) return date + stem.slice(8) + dot;
  return `${date} ${stem}${dot}`;
}
/** 名字框里正打着的字 + 日期 → 新的字（建页时用：日期直接写进名字，框里看得见）。有日期 = 只换那八位；没有 = 加在前面；null = 去掉。打到一半的字也收：框空着 → `日期 + 空格`。 */
export function typedWithDate(typed: string, date: string | null): string {
  const s = typed.trimStart(), has = /^\d{8}/.test(s) && !!pageDate(s.trim());
  if (date == null) return has ? withPageDate(s.trim(), null) ?? "" : typed;
  return has ? date + s.slice(8) : `${date} ${s}`;
}
/** 短显示（v3.1.2，user 12-01「标题太窄，日期太宽」）：今年 = `1/2`，别的年 = `2025/1/2`。目录行尾和日期面板的快捷钮用。 */
export function shortPageDate(date: string): string { return Number(date.slice(0, 4)) === new Date().getFullYear() ? `${Number(date.slice(4, 6))}/${Number(date.slice(6, 8))}` : fmtPageDate(date); }
/** 显示：`20260102` → `2026/1/2`。 */
export function fmtPageDate(date: string): string { return `${Number(date.slice(0, 4))}/${Number(date.slice(4, 6))}/${Number(date.slice(6, 8))}`; }
/** 时间戳 → 那一天的 `yyyymmdd`（本地时区）；0 = ""。 */
export function dayOf(ms: number): string { if (!ms) return ""; const d = new Date(ms); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; }
/** `yyyymmdd` ↔ 日期选择器的 `yyyy-mm-dd`。 */
export const toIsoDate = (date: string): string => `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

/** 面板里手打的日期 → `yyyymmdd`。收：`20260102` / `2026-1-2` / `2026/1/2` / `2026.1.2` / `2026年1月2日` / `1/2`、`1-2`、`1月2日`（省略年 = 今年）。看不懂 / 不是真日期 → null。 */
export function parseDateInput(raw: string, now = new Date()): string | null {
  const s = raw.trim().replace(/[年月／.]/g, "/").replace(/日/g, "").replace(/-/g, "/").replace(/\s+/g, "");
  let y: number, m: number, d: number;
  let r = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (r) { y = +r[1]!; m = +r[2]!; d = +r[3]!; }
  else if ((r = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(s))) { y = +r[1]!; m = +r[2]!; d = +r[3]!; }
  else if ((r = /^(\d{1,2})\/(\d{1,2})$/.exec(s))) { y = now.getFullYear(); m = +r[1]!; d = +r[2]!; }
  else return null;
  if (y < 1000 || !validYmd(y, m, d)) return null;
  return `${y}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;
}
/** 「按日期排」的键：有立项日期用它，没有用修改时间那天。 */
export function dateSortKey(name: string, modified: number): string { return pageDate(name)?.date ?? dayOf(modified); }
