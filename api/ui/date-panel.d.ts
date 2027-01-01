/** 快捷钮：标签 + 日期（`yyyymmdd`）。日期是空的那一项不画。 */
export interface DateQuick {
    label: string;
    date: string;
}
export interface DatePanelOpts {
    anchor: HTMLElement;
    title: string;
    /** 现在的立项日期（`yyyymmdd`）；没有 = null。 */
    current: string | null;
    /** 排在「今天」前面的快捷钮。 */
    quick: DateQuick[];
    /** 锁着：只看，输入和钮全灰。 */
    readOnly: boolean;
    onPick: (date: string) => void;
}
export declare function closeDatePanel(): void;
export declare function toggleDatePanel(o: DatePanelOpts): void;
/** 起名字的框底下那一行日期（建页、分裂）：选了日期 = 框里名字的开头跟着变；框里手打了八位日期，这一行也跟着显示。signal = 框收起来时解绑。 */
export declare function nameDateRow(name: HTMLInputElement, signal: AbortSignal): HTMLElement;
