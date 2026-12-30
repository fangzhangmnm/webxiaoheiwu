// 页名怎么写在目录、子节、章节名框里（纯函数，无 DOM）。created 2026-12-29 by Claude Code（从 sidebar.ts 搬来，右栏拆掉）
import { nodeDisplayName } from "./naming.ts";
import { pageDate } from "./page-date.ts";

/** 列表里显示的页名：开着「收起页名开头的日期」且页名里有立项日期、去掉之后还有名字 → 只显示其余；否则原样。只管显示。 */
export function listName(name: string, hide: boolean): string { return foldDatePrefix(nodeDisplayName(name), hide); }
/** 同一条规则，吃的是已经去掉扩展名的名字（章节名框用，v3.1.2）。 */
export function foldDatePrefix(shown: string, hide: boolean): string {
  if (!hide) return shown;
  const pd = pageDate(shown);
  return pd && pd.rest ? pd.rest : shown;
}
/** 目录里改名：框里是收起日期之后的那一段，人改的也是那一段，原来的日期和分隔接回去；人自己打了日期就照打的算。 */
export function unfoldTyped(name: string, typed: string, hide: boolean): string {
  const full = nodeDisplayName(name), shown = foldDatePrefix(full, hide), v = typed.trim();
  return !v || shown === full || !full.endsWith(shown) || pageDate(v) ? v : full.slice(0, full.length - shown.length) + v;
}
/** 页时间戳的短显示：今年 → M/D HH:mm；别的年 → YYYY/M/D。0 = 不知道 → 空。 */
export function fmtTime(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms), now = new Date(); const p2 = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() === now.getFullYear() ? `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}` : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}
