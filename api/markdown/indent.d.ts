export interface Edit {
    from: number;
    to: number;
    insert: string;
}
/** 在 from–to 按下回车要改什么。光标停在空白中间：只抄光标左边的那些。 */
export declare function newline(source: string, from: number, to: number): Edit;
