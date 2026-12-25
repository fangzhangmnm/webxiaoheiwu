import { type Compiled, type Range } from "./compile.ts";
export interface Edit extends Range {
    insert: string;
}
export interface MathSource extends Range {
    /** write 照着算的那份原文：打开时的全文。 */
    readonly source: string;
    /** 打开时的 tex。 */
    readonly tex: string;
    readonly display: boolean;
    /** 独占整行。 */
    readonly block: boolean;
    /** 换成 tex，要在打开时的原文上改哪里。tex 是空的 = 连定界符整条拿掉。写进去就不再是这一条公式了 = null。 */
    write(tex: string): Edit | null;
}
/** from = 公式（连定界符）在原文里的起点。那里没有公式 = null。 */
export declare function mathSource(source: string, from: number, compiled?: Compiled): MathSource | null;
/** 在 text 的第 at 个字处新开一条空公式。稿子先不动：交回的这一份照「那里已经写着一条」算（source 里垫了一个字），从空的写起；write("") 正好是 text 原样，所以什么都没写就走开，稿子里什么都不剩。
 *  display：那一行没有别的字就独占一行，有就夹在字里。开不了（在代码、网址、别的公式里，或者开了会改掉别的公式）= null。 */
export declare function blankSource(text: string, at: number, display: boolean): MathSource | null;
