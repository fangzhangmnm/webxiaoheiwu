/** 页名里的立项日期：`yyyymmdd`；没有 = null。rest = 去掉日期和分隔之后的名字（整个名字就是日期时 = ""）。 */
export declare function pageDate(name: string): {
    date: string;
    rest: string;
} | null;
/** 换 / 加 / 去掉页名开头的日期，返回新的完整页名。已有日期 = 只换那八位（分隔照旧）；没有 = `日期 + 空格 + 原名`；date = null = 去掉日期和分隔。
 *  去掉之后名字是空的（整个名字就是日期）→ null（没法去）。 */
export declare function withPageDate(name: string, date: string | null): string | null;
/** 名字框里正打着的字 + 日期 → 新的字（建页时用：日期直接写进名字，框里看得见）。有日期 = 只换那八位；没有 = 加在前面；null = 去掉。打到一半的字也收：框空着 → `日期 + 空格`。 */
export declare function typedWithDate(typed: string, date: string | null): string;
/** 短显示（v3.1.2，user 12-01「标题太窄，日期太宽」）：今年 = `1/2`，别的年 = `2025/1/2`。目录行尾和日期面板的快捷钮用。 */
export declare function shortPageDate(date: string): string;
/** 显示：`20260102` → `2026/1/2`。 */
export declare function fmtPageDate(date: string): string;
/** 时间戳 → 那一天的 `yyyymmdd`（本地时区）；0 = ""。 */
export declare function dayOf(ms: number): string;
/** `yyyymmdd` ↔ 日期选择器的 `yyyy-mm-dd`。 */
export declare const toIsoDate: (date: string) => string;
/** 面板里手打的日期 → `yyyymmdd`。收：`20260102` / `2026-1-2` / `2026/1/2` / `2026.1.2` / `2026年1月2日` / `1/2`、`1-2`、`1月2日`（省略年 = 今年）。看不懂 / 不是真日期 → null。 */
export declare function parseDateInput(raw: string, now?: Date): string | null;
/** 「按日期排」的键：有立项日期用它，没有用修改时间那天。 */
export declare function dateSortKey(name: string, modified: number): string;
