export interface DatePanelOpts {
    anchor: HTMLElement;
    /** 现在的立项日期（`yyyymmdd`）；没有 = null。 */
    current: string | null;
    /** 快捷钮：标签 + 日期（`yyyymmdd`）。日期是空的那一项不画。 */
    quick: {
        label: string;
        date: string;
    }[];
    /** 锁着：只看，输入和钮全灰。 */
    readOnly: boolean;
    labels: {
        title: string;
        ok: string;
        bad: string;
        pick: string;
    };
    onPick: (date: string) => void;
}
export declare function closeDatePanel(): void;
export declare function toggleDatePanel(o: DatePanelOpts): void;
