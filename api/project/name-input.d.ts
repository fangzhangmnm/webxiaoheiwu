import { type TextExt } from "./page-path.ts";
/** 用户输入 → 合法的新页名（非法 → null）。打了认得的扩展名（.txt / .md / 图片）照打的算；没打、或者点后面不是扩展名（「v4.0」「第1.5话」）= 补上 ext。 */
export declare function normalizeNodeName(raw: string, ext?: TextExt): string | null;
/** 章节名框里打的字 → 这一页改名后的文件名（非法 → null）。**改名不换页的种类**（v4.0.1；框里显示的名字不带扩展名，所以要从现在的文件名接回来）：
 *  图片页 = 扩展名锁死（打了 .jpg 也剥掉再补真实扩展名）；正文页 = 留着自己的 .txt / .md，人明着打了另一个才换过去，打 .jpg 之类算名字的一部分；认不出种类的页 = 打了同一个扩展名就留着，不然照新页算。 */
export declare function renamedNodeName(cur: string, raw: string): string | null;
