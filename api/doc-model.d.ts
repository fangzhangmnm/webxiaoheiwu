export interface ParsedDocName {
    /** 所在夹（"" = 根）。 */
    dir: string;
    /** 文件名（不含夹）。 */
    base: string;
    /** 名字里若以 8 位日期开头则给出（只作参考，不再是结构）；否则 null。 */
    date: string | null;
    /** 显示名 = 去扩展名的整个名字（有名保名）。历史字段名 title；语义自 ADR-0007 起 = 文件名，不是稿的标题。 */
    title: string;
    /** 去扩展名的显示名（不含夹）= title。 */
    stem: string;
}
/** 单篇稿的两种。 */
export type TextDocKind = "txt" | "md";
/** 单篇稿 / zip 工程（ADR-0008 §8 并存）。种类标签 = identifiers.ts 里那张表的 kind。 */
export type DocKind = TextDocKind | "project";
/** 身份 → 种类；不是本 app 的文档 → null。（v2.1.23 起由 store 的种类表推导，此前是三个手写正则。） */
export declare function docKind(name: string): DocKind | null;
/** 单篇稿的身份 → 哪一种（认不出的按纯文本算）。 */
export declare function textKind(name: string): TextDocKind;
/** 人打的稿名 / 拖进来的文件名 → 主干 + 明着打出来的种类（没打 = null）。「v4.0」「第1.5话」的点后面不是种类，整个算主干。 */
export declare function splitTypedKind(raw: string): {
    title: string;
    kind: TextDocKind | null;
};
/** 提示文案里用：全路径去掉单篇稿的扩展名（书的不动）。 */
export declare function stripTextExt(name: string): string;
export declare function splitDocPath(path: string): {
    dir: string;
    base: string;
};
export declare function joinDocPath(dir: string, base: string): string;
/** 稿 / 书 = 任一夹下后缀在种类表里的文件（隐藏项由库滤掉；这里再挡一次空段/点头段）。 */
export declare function isDocName(name: string): boolean;
export declare function parseDocName(name: string): ParsedDocName;
export declare function formatDate(ts: number): string;
/** 文件名里合法的标题片段：去路径字符、压空白、去前导点、截 200。 */
export declare function sanitizeTitle(s: string): string;
/** 4 位随机 hex（无名稿消歧；WeebPaint v217 惯例）。 */
export declare function hex4(): string;
/** 有名保名，无名日期：名 → `<名>` + 种类的后缀；空 → `yyyymmdd-hex4` + 后缀（日期码）。dir 非空则带夹前缀（不含碰撞后缀）。 */
export declare function makeDocName(date: string, title: string, dir?: string, suffix?: string, kind?: DocKind): string;
/** 是否已是日期码名（`yyyymmdd-hex4`，可带碰撞后缀 ` n`）——加密稿藏标题的出生名；已是则转加密时不再改名。 */
export declare function isOpaqueStem(stem: string): boolean;
export declare function splitDatedName(stem: string): {
    date: string | null;
    title: string;
};
/** 拆出来的「其余」是不是消歧码（四位 hex，可带碰撞后缀）——也就是这份稿没起名。 */
export declare function isCodeTitle(title: string): boolean;
/** 文件夹名：去路径字符、压空白、去前导点、截 80；空 → ""。 */
export declare function sanitizeFolderName(s: string): string;
/** 第 n 个碰撞候选：n=0 原名，n≥1 追加 `-hex4`（2.1 起；user 2026-09-10「撞名加 hash，我最讨厌 123 这种的序号焦虑。如果是四位数 hash 就不会 pile of shame」，取代 WeebPaint 式 " 1" " 2"）。 */
export declare function collisionCandidate(name: string, n: number): string;
/** 降序自然序比较器（新在前）。 */
export declare function compareDocNamesDesc(a: string, b: string): number;
/** 字数：CJK 按字、拉丁按词，标点空白不算。 */
export declare function statsForText(text: string): {
    cjk: number;
    en: number;
};
export type TextEncodingName = "utf-8" | "utf-8-bom" | "utf-16le" | "utf-16be" | "gb18030" | "big5" | "utf-8-lossy";
/** BOM → UTF-8 严格 → GB18030 → Big5 → UTF-8 有损。写回永远 UTF-8（无 BOM）。 */
export declare function decodeTextBytes(buf: ArrayBuffer | Uint8Array): {
    text: string;
    encoding: TextEncodingName;
};
export declare function encodeText(text: string): Uint8Array;
/** 采纳云端字节前的验真（store validateAdopt，收**明文**）：挡 captive-portal HTML / 二进制垃圾覆盖好本地。
 *  txt 无魔数 → 判据 = 能按上面的编码链解出（非 lossy）且开头不是 HTML 文档。空文件合法。 */
export declare function looksLikeTextDoc(bytes: Uint8Array): boolean;
