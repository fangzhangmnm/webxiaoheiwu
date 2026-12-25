/** 渲染用名字：剥正文页的扩展名（.txt / .md）。 */
export declare const nodeDisplayName: (name: string) => string;
/** 「十一」→ 11、「二百零五」→ 205、「一二三」→ 123（没有单位 = 逐位读）、「三万」→ 30000。读不通的原样返回 null。 */
export declare function cnNumber(s: string): number | null;
/** 自然序的比较函数（稳定排序配它用：键相同的保持原来的先后）。 */
export declare function naturalCompare(a: string, b: string): number;
