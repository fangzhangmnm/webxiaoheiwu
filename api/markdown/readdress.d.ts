/** 写着地址的那一截（带尖括号）和它的意思（去掉尖括号、反斜杠）。 */
export interface Address {
    from: number;
    to: number;
    address: string;
}
/** 图、链接、链接定义里的地址，按先后。围栏代码块、行内代码、反斜杠挡掉的不算。 */
export declare function addressesIn(source: string): Address[];
export interface Move {
    /** 写着这段字的那一页：以前在哪、现在在哪。 */
    was: string;
    now: string;
    /** 书里的页以前叫什么、现在叫什么（只列变了的）。 */
    moved: ReadonlyMap<string, string>;
    /** 以前、现在书里的全部页。 */
    before: readonly string[];
    after: readonly string[];
}
/** 改好的正文、改了几处（0 = 原样），和原文里的一个位置现在在哪（放回光标用）。 */
export declare function readdress(source: string, { was, now, moved, before, after }: Move): {
    text: string;
    count: number;
    at: (offset: number) => number;
};
