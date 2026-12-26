export interface Field {
    /** 拿焦点的那个元素。同一个元素永远是同一个 Field。 */
    readonly el: HTMLElement;
    /** 密码框：不走内置输入法（密码是 ASCII，拼音组字会把它吃掉），候选不显示。 */
    masked(): boolean;
    /** 它自己收不收字（只读、停用、正在换稿）。app 的锁另问（pipeline 的 canEdit）。 */
    writable(): boolean;
    focus(): void;
    /** 打开 = 点进来不叫出系统的软键盘。 */
    hideSystemKeyboard(on: boolean): void;
    /** 选区，小的在前；没选字时两个一样 = 光标。 */
    range(): [number, number];
    slice(from: number, to: number): string;
    /** 把 [from, to) 换成 text，光标落在它后面。进撤销；听改动的人（落盘、排版）照常听得到。 */
    replace(from: number, to: number, text: string): void;
    /** 在光标处落字，有选区就换掉选区。放不下（maxLength）就不落。 */
    insert(text: string): void;
    backspace(): void;
    enter(): void;
    /** 缩进、退一级（= 实体键的 Tab、Shift+Tab）。几个空格由编辑面定，发动作的人不管。没有缩进可言的框：什么都不做。 */
    indent(): void;
    outdent(): void;
    /** 左右挪一个字；有选区 → 收到选区那一头。 */
    move(dir: -1 | 1): void;
    /** 上下挪一行（= 实体键的 ↑ ↓）；没有上下行可言的框：什么都不做。 */
    line(dir: -1 | 1): void;
    /** 系统输入法刚上屏了 text（compositionend 当场叫）：等这几个字读得到了，叫 then，给出它在哪。光标前面不是它 = 不叫。 */
    composed(text: string, then: (from: number, to: number) => void): void;
}
/** 登记一个不是文本框的编辑面。元素没了自己就没了，不用注销。 */
export declare function registerField(field: Field): void;
/** 上一行 / 下一行的同一个位置；那一行短 = 行尾，没有那一行 = 稿子的头 / 尾。 */
export declare function lineAway(text: string, at: number, dir: -1 | 1): number;
/** x（事件的 target、activeElement）在哪个能打字的地方里；不在 = null。编辑面里点到的是里头的小块，所以往外找。 */
export declare function fieldAt(x: unknown): Field | null;
/** 这个 keydown 是不是本模块自己发的（软键盘的回车在单行框里 = 合成一次 Enter 让框自己的处理器去提交）。输入管线据此不再路由它。 */
export declare const isOwnSyntheticKey: (e: Event) => boolean;
