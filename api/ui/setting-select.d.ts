export interface SettingSelect<V extends string> {
    /** 现在显示着哪一项。写 = 只重画，不算人选的。 */
    value: V;
    /** 当作人选了这一项。 */
    pick(v: V): void;
}
/** 按按钮的 id 取（测试和探针用）。 */
export declare const settingSelectOf: (id: string) => SettingSelect<string> | undefined;
export declare function mountSettingSelect<V extends string>(id: string, items: readonly {
    value: V;
    label: string;
}[], first: V, onPick: (v: V) => void): SettingSelect<V>;
