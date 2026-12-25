/** 撞名口径的基本件：大小写不敏感 + NFC。 */
export declare const nameKey: (name: string) => string;
/** 合法的单段名字（页的文件名 / 文件夹名）：无 /、非空、不以点开头、无路径字符。 */
export declare function isValidNodeName(name: string): boolean;
/** 渲染用扩展名（只看最后一段；最后一个点之后；没有 → ""）。 */
export declare const nodeExt: (path: string) => string;
/** 正文页的扩展名（v4.0.1）：txt = 纯文本，md = Markdown。两种都是人写的字：检索、拼正文、导出、参考窗一视同仁，区别只在以后怎么画。 */
export type TextExt = "txt" | "md";
export declare const TEXT_EXTS: readonly TextExt[];
/** 是不是正文页（.txt 或 .md，只看最后一段）。问「有没有字」一律问它，别再写 `=== "txt"`。 */
export declare const isTextPage: (path: string) => boolean;
/** 不带扩展名的页名（= 它的孩子住的文件夹名）。没有扩展名 → 原样。 */
export declare function pageStem(name: string): string;
/** 路径拆成段。 */
export declare const splitPath: (path: string) => string[];
/** 最后一段 = 页的完整文件名。 */
export declare const pathName: (path: string) => string;
/** 所在的文件夹（不带结尾的 "/"）；pages/ 根下 → ""。 */
export declare const pathDir: (path: string) => string;
/** 文件夹 + 名字 → 路径（文件夹 "" = 根）。 */
export declare const joinPath: (dir: string, name: string) => string;
/** 这一页的孩子住的文件夹。 */
export declare const childDir: (path: string) => string;
/** 层数：根下的页 = 0。 */
export declare const pathDepth: (path: string) => number;
/** 兄弟之间比重名用的键：不带扩展名，大小写不敏感 + NFC。 */
export declare const siblingKey: (name: string) => string;
/** 文件夹的键（每一段文件夹名大小写不敏感 + NFC）。 */
export declare const dirKey: (dir: string) => string;
/** 整条路径的键：两条路径键相同 = 指同一个位置（同一个文件夹下、不带扩展名同名）。 */
export declare const pathKey: (path: string) => string;
/** 合法的路径：每一段都是合法的单段名字（非空、不以点开头、无路径字符）。单段名字本身的验法仍是 format.ts 的 isValidNodeName。 */
export declare function isValidPagePath(path: string): boolean;
/** inner 是不是住在 outer 这一页的子树里（不含 outer 自己）。 */
export declare function isInsideSubtree(outer: string, inner: string): boolean;
/** 一页连同子树搬到新位置后，子树里某一页的新路径：from / to 是那一页（子树的根）的旧 / 新路径。path 不在这棵子树里 → 原样。 */
export declare function rebasePath(path: string, from: string, to: string): string;
