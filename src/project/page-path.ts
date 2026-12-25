// 页的路径（纯函数，无 DOM、不碰 Project）：页的身份 = 从 pages/ 起的路径（契约 = ai-docs/20261201-path-identity-contract.md §1）。
// created 2026-12-01 by Claude Fable 5.2
//   · 路径 = 若干段用 "/" 连起来；最后一段 = 页的完整文件名（带扩展名），前面每一段 = 文件夹名。
//   · 有孩子的页 = 一个文件 + 一个同名文件夹：`第三章.txt` 的孩子住 `第三章/`。文件夹名 = 不带扩展名的页名（pageStem）。
//   · 重名只在兄弟之间禁，按不带扩展名的名字比（大小写不敏感 + NFC）：同一个父亲下 `夏音.txt` 和 `夏音.jpg` 算重名（user 12-01「最好不同后缀名的东西也不重名」）。
//   · 本文件不 import 别的模块（format.ts / migrate/ 都用它）。

/** 撞名口径的基本件：大小写不敏感 + NFC。 */
export const nameKey = (name: string): string => name.normalize("NFC").toLowerCase();
/** 合法的单段名字（页的文件名 / 文件夹名）：无 /、非空、不以点开头、无路径字符。 */
export function isValidNodeName(name: string): boolean {
  return name.length > 0 && !name.includes("/") && !name.startsWith(".") && !/[\\:*?"<>|\r\n]/.test(name);
}
/** 渲染用扩展名（只看最后一段；最后一个点之后；没有 → ""）。 */
export const nodeExt = (path: string): string => { const name = path.slice(path.lastIndexOf("/") + 1); const i = name.lastIndexOf("."); return i > 0 && i < name.length - 1 ? name.slice(i + 1).toLowerCase() : ""; };

/** 正文页的扩展名（v4.0.1）：txt = 纯文本，md = Markdown。两种都是人写的字：检索、拼正文、导出、参考窗一视同仁，区别只在以后怎么画。 */
export type TextExt = "txt" | "md";
export const TEXT_EXTS: readonly TextExt[] = ["txt", "md"];
/** 是不是正文页（.txt 或 .md，只看最后一段）。问「有没有字」一律问它，别再写 `=== "txt"`。 */
export const isTextPage = (path: string): boolean => (TEXT_EXTS as readonly string[]).includes(nodeExt(path));
/** 不带扩展名的页名（= 它的孩子住的文件夹名）。没有扩展名 → 原样。 */
export function pageStem(name: string): string { const e = nodeExt(name); return e ? name.slice(0, name.length - e.length - 1) : name; }
/** 路径拆成段。 */
export const splitPath = (path: string): string[] => path.split("/");
/** 最后一段 = 页的完整文件名。 */
export const pathName = (path: string): string => { const i = path.lastIndexOf("/"); return i < 0 ? path : path.slice(i + 1); };
/** 所在的文件夹（不带结尾的 "/"）；pages/ 根下 → ""。 */
export const pathDir = (path: string): string => { const i = path.lastIndexOf("/"); return i < 0 ? "" : path.slice(0, i); };
/** 文件夹 + 名字 → 路径（文件夹 "" = 根）。 */
export const joinPath = (dir: string, name: string): string => (dir ? dir + "/" + name : name);
/** 这一页的孩子住的文件夹。 */
export const childDir = (path: string): string => joinPath(pathDir(path), pageStem(pathName(path)));
/** 层数：根下的页 = 0。 */
export const pathDepth = (path: string): number => splitPath(path).length - 1;
/** 兄弟之间比重名用的键：不带扩展名，大小写不敏感 + NFC。 */
export const siblingKey = (name: string): string => nameKey(pageStem(name));
/** 文件夹的键（每一段文件夹名大小写不敏感 + NFC）。 */
export const dirKey = (dir: string): string => (dir ? splitPath(dir).map(nameKey).join("/") : "");
/** 整条路径的键：两条路径键相同 = 指同一个位置（同一个文件夹下、不带扩展名同名）。 */
export const pathKey = (path: string): string => joinPath(dirKey(pathDir(path)), siblingKey(pathName(path)));
/** 合法的路径：每一段都是合法的单段名字（非空、不以点开头、无路径字符）。单段名字本身的验法仍是 format.ts 的 isValidNodeName。 */
export function isValidPagePath(path: string): boolean { return path.length > 0 && splitPath(path).every(isValidNodeName); }
/** inner 是不是住在 outer 这一页的子树里（不含 outer 自己）。 */
export function isInsideSubtree(outer: string, inner: string): boolean {
  const d = dirKey(childDir(outer)), id = dirKey(pathDir(inner));
  return id === d || id.startsWith(d + "/");
}
/** 一页连同子树搬到新位置后，子树里某一页的新路径：from / to 是那一页（子树的根）的旧 / 新路径。path 不在这棵子树里 → 原样。 */
export function rebasePath(path: string, from: string, to: string): string {
  if (pathKey(path) === pathKey(from)) return to;
  if (!isInsideSubtree(from, path)) return path;
  return childDir(to) + path.slice(childDir(from).length);
}
