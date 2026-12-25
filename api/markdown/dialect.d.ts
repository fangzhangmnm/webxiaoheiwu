import type { Tree } from "@lezer/common";
/** 链接定义的名字（labelKey）→ 它指向哪；url / title 是原文，没去掉尖括号、引号和转义。 */
export type Definitions = ReadonlyMap<string, {
    url: string;
    title: string;
}>;
/** 链接名字的比法（CommonMark：空白折成一个、不分大小写）。 */
export declare const labelKey: (label: string) => string;
/** 全文 → 语法树和文里的链接定义。定义可能写在用到它的地方后面，所以文里有像定义的写法时解析两遍。 */
export declare function parse(text: string): {
    tree: Tree;
    definitions: Definitions;
};
