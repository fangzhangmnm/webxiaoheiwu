export interface DatePanelOpts {
    anchor: HTMLElement;
    /** 现在的立项日期（`yyyymmdd`）；没有 = null。 */
    current: string | null;
    /** 快捷钮：标签 + 日期（`yyyymmdd`）。日期是空的那一项不画。 */
    quick: {
        label: string;
        date: string;
    }[];
    /** 能不能去掉（整个页名就是日期时不能）。 */
    canClear: boolean;
    /** 锁着：只看，输入和钮全灰。 */
    readOnly: boolean;
    /** 底下灰字（修改 / 创建时间）。 */
    footer: string;
    labels: {
        title: string;
        placeholder: string;
        ok: string;
        clear: string;
        bad: string;
        pick: string;
    };
    onPick: (date: string | null) => void;
}
export declare function closeDatePanel(): void;
export declare function toggleDatePanel(o: DatePanelOpts): void;
