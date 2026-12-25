// 人打的名字 → 页的文件名（纯函数，无 DOM）。created 2026-12-24 by Claude Code（v4.0.1；normalizeNodeName 原来住 mode.ts）
//   页名显示时不带扩展名（naming.ts nodeDisplayName），所以从框里拿到的字要把扩展名接回来：新页看人选的种类，改名看这一页现在的种类。
import { isValidNodeName, nodeKind, nodeExt, isTextPage } from "./format.ts";
import { pathName, pageStem, type TextExt } from "./page-path.ts";

/** 用户输入 → 合法的新页名（非法 → null）。打了认得的扩展名（.txt / .md / 图片）照打的算；没打、或者点后面不是扩展名（「v4.0」「第1.5话」）= 补上 ext。 */
export function normalizeNodeName(raw: string, ext: TextExt = "txt"): string | null {
  let n = raw.normalize("NFC").trim().replace(/\s+/g, " ");
  if (!n) return null;
  if (nodeKind(n) === "other") n += `.${ext}`;
  return isValidNodeName(n) ? n : null;
}
/** 章节名框里打的字 → 这一页改名后的文件名（非法 → null）。**改名不换页的种类**（v4.0.1；框里显示的名字不带扩展名，所以要从现在的文件名接回来）：
 *  图片页 = 扩展名锁死（打了 .jpg 也剥掉再补真实扩展名）；正文页 = 留着自己的 .txt / .md，人明着打了另一个才换过去，打 .jpg 之类算名字的一部分；认不出种类的页 = 打了同一个扩展名就留着，不然照新页算。 */
export function renamedNodeName(cur: string, raw: string): string | null {
  const own = nodeExt(cur), typed = raw.normalize("NFC").trim().replace(/\s+/g, " ");
  if (!typed) return null;
  if (nodeKind(cur) === "image") { const stem = typed.replace(new RegExp(`\\.${own}$`, "i"), ""); const n = `${stem}.${own}`; return stem && isValidNodeName(n) ? n : null; }
  if (nodeKind(cur) === "other") return own && nodeExt(typed) === own && isValidNodeName(typed) ? typed : normalizeNodeName(raw);
  const n = isTextPage(typed) ? typed : typed + pathName(cur).slice(pageStem(pathName(cur)).length);
  return isValidNodeName(n) ? n : null;
}
