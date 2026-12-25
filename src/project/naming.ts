// 页名显示（app 层小工具，无 DOM）。created 2026-09-10 by Claude Fable 5.1
//   · 显示名不带扩展名（user 2026-09-10「吃书：还是不显示扩展名吧」）：正文页（`.txt`；v4.0.1 起 `.md` 也是）剥掉，别的扩展名照显。
//     两种正文页的区别侧栏行自己画（名字后面淡色的 .md，sidebar.ts）；同一层不带扩展名不许同名，所以剥掉不会混。
//     身份仍是带扩展名的完整文件名（ADR-0009 §1/§5 不动，只改渲染）。
//   · 2026-09-10 深夜起**没有任何自动起名**：加页 / 分裂一律用户自己打；唯一的默认 = 新建书的第一页 = 「目录」及各语言对应词（2026-09-30 起；此前「作品」）（同书的默认名，app.ts 用 t("project.defaultName")；
//     user「不用自动第 xx 章命名。不同的人会用节，幕，所以不要替用户做决定」「只有一个 default 就是默认节点」「默认节点命名是《作品》and their language counterpart 吗」）。
import { pathName, pageStem, isTextPage } from "./page-path.ts";
/** 渲染用名字：剥正文页的扩展名（.txt / .md）。 */
export const nodeDisplayName = (name: string): string => { const n = pathName(name); return isTextPage(n) ? pageStem(n) : n; };   // 2026-12-01 起传进来的是路径：只显示最后一段

// ── 自然排序（v3.1.0，user 2026-12-01「可以再加一个一键自然排序按钮」）：按显示名比，数字按大小（2 < 10），中文数字也按大小（二 < 十 < 十一）。
//   只是排序键，不改名字。中文数字连写一段（零〇一二两三四五六七八九十百千万）折成阿拉伯数字再比；文字部分交给 Intl.Collator（numeric）。
const CN_DIGIT: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const CN_UNIT: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
/** 「十一」→ 11、「二百零五」→ 205、「一二三」→ 123（没有单位 = 逐位读）、「三万」→ 30000。读不通的原样返回 null。 */
export function cnNumber(s: string): number | null {
  if (!/[十百千万]/.test(s)) { let v = 0; for (const c of s) { const d = CN_DIGIT[c]; if (d == null) return null; v = v * 10 + d; } return v; }
  let total = 0, section = 0, digit = -1;
  for (const c of s) {
    if (c in CN_DIGIT) digit = CN_DIGIT[c]!;
    else if (c in CN_UNIT) { section += (digit < 0 ? 1 : digit) * CN_UNIT[c]!; digit = -1; }
    else if (c === "万") { section += Math.max(digit, 0); total += (section || 1) * 10000; section = 0; digit = -1; }
    else return null;
  }
  return total + section + Math.max(digit, 0);
}
const sortKey = (name: string): string => nodeDisplayName(name).normalize("NFC").replace(/[零〇一二两三四五六七八九十百千万]+/g, (m) => { const v = cnNumber(m); return v == null ? m : String(v); });
let collator: Intl.Collator | null = null;
/** 自然序的比较函数（稳定排序配它用：键相同的保持原来的先后）。 */
export function naturalCompare(a: string, b: string): number {
  collator ??= new Intl.Collator(["zh-Hans-u-co-pinyin", "en"], { numeric: true, sensitivity: "base" });
  return collator.compare(sortKey(a), sortKey(b));
}
