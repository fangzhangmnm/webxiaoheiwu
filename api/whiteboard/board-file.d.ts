export interface BoardFile {
    /** 引擎的字节。 */
    deck: Uint8Array;
    /** 图是照这份原稿画的。false = 上次没来得及画（没点「完成」就关了），图里少几笔。 */
    drawn: boolean;
    /** 图在纸上多大（CSS px）；文件里没写 = null。 */
    size: {
        w: number;
        h: number;
    } | null;
}
/** 是白板就给出原稿；普通的图 = null。 */
export declare function readBoard(png: Uint8Array): BoardFile | null;
/** 把原稿放进 png（原来有的换掉），像素不动。ratio = 图上几个像素对纸上 1 px；不给 = 照文件里原来写的。 */
export declare function writeBoard(png: Uint8Array, { deck, drawn, ratio }: {
    deck: Uint8Array;
    drawn: boolean;
    ratio?: number;
}): Uint8Array;
/** 还没画过图的新白板先用它垫着：1×1 的白点。 */
export declare const BLANK_PNG: Uint8Array<ArrayBuffer>;
