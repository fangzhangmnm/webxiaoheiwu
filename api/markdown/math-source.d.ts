import { type Compiled, type Range } from "./compile.ts";
export interface Edit extends Range {
    insert: string;
}
export interface MathSource extends Range {
    /** 打开时的 tex。 */
    readonly tex: string;
    readonly display: boolean;
    /** 换成 tex，要在打开时的原文上改哪里。tex 是空的 = 连定界符整条拿掉。写进去就不再是这一条公式了 = null。 */
    write(tex: string): Edit | null;
}
/** from = 公式（连定界符）在原文里的起点。那里没有公式 = null。 */
export declare function mathSource(source: string, from: number, compiled?: Compiled): MathSource | null;
