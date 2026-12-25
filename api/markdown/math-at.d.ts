import { type Compiled } from "./compile.ts";
export interface MathHere {
    /** 公式在原文里的位置，连定界符。还没关上的，to = 光标。 */
    from: number;
    to: number;
    tex: string;
    display: boolean;
    /** 还没关上。 */
    open: boolean;
}
/** 光标（选区）所在的公式。选区两头都在同一条里才算；光标紧跟在关上的定界符后面也算（从左往右写，写完停在这里）。 */
export declare function mathAt(text: string, compiled: Compiled, start: number, end?: number): MathHere | null;
/** 写到一半的公式补成画得出来的，从补得最少的开始试：把还开着的花括号、环境、\left 按顺序关上；还缺的那一格（分母、上标）留空。 */
export declare function completions(tex: string): string[];
