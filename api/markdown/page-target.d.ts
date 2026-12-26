export type PageTarget = 
/** 书里的一页（完整路径，照书里的写法）。 */
{
    kind: "page";
    path: string;
}
/** 带协议的地址（https: data: mailto: ……）。能不能取、能不能点由用的人定。 */
 | {
    kind: "url";
    url: string;
}
/** 书里没有。suggest = 书里恰好有一页同名的，从这一页该怎么写；没有、或者不止一页 = null。 */
 | {
    kind: "missing";
    suggest: string | null;
};
/** 从 from 这一页写到 to 那一页的相对地址（原文里能直接用的写法：有空格、括号的套上尖括号）。 */
export declare function relativeAddress(from: string, to: string): string;
/** 地址（写在 from 这一页里）指着书里的哪一页；不是书里的 = null。 */
export type PageLookup = (address: string, from: string) => string | null;
/** 建一次，查很多次。 */
export declare function pageLookup(pages: Iterable<string>): PageLookup;
export declare function resolvePageTarget(address: string, from: string, pages: Iterable<string>): PageTarget;
