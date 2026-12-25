import type { ProjectMode } from "./mode.ts";
export interface EdgeSidebarDeps {
    el: HTMLElement;
    mode: ProjectMode;
    setStatus: (text: string, opts?: {
        error?: boolean;
    }) => void;
    focusEditor: () => void;
    /** 顶部三个入口（书库 / 导出 / 设置）。导出 = 当前页（txt 稿整篇 / 书的这一页 / 图片页的图）进剪贴板，app 层做。 */
    onLibrary: () => void;
    onExport: () => void;
    /** 「规整标点」（2026-10-16，user「一键把标点符号或者选中的标点符号全部正则化」）：有选区只改选区，否则整页；app 层做。 */
    /** 「小窗」（v2.3.60，Alt+P 同一个动作）：纸搬进置顶小窗 / 收回。这个浏览器没有小窗 API → 入口不露。 */
    onPip: () => void;
    /** 对话框模式开 / 关（v3.0.2 从顶栏搬来，同 Alt+T）。可见 / 按下态由宿主直接改 #edgeAdv。 */
    onAdv: () => void;
    /** Markdown 页「所见即所得」开 / 关（v4.0.8）。可见 / 按下态由宿主直接改 #edgeWysiwyg。 */
    onWysiwyg: () => void;
    pipSupported: () => boolean;
    onSettings: () => void;
    /** 设置面板里的「返回」：回到侧栏的导航。 */
    onSettingsBack: () => void;
    /** 「+ 兄弟」「+ 子节」（问名字 → mode.newSibling / newChild；散页上的子节 = 链出去）。返回 true = 已建/已跳。 */
    onAddSibling: () => Promise<boolean>;
    onAddChild: () => Promise<boolean>;
    /** 「挪到…」（app 层：pick sheet 搜主干里的页 → 之下 / 之后 / 书的末尾；散页首行 + 树行菜单共用）。返回 true = 已挪。 */
    onMove: (name: string) => Promise<boolean>;
    /** 「导出这一支…」（app 层：问名字 → 落库 / 下载）。 */
    onExportBranch: (name: string) => Promise<void>;
    /** 单篇稿模式：现在这一篇是哪一种（null = 书开着 / 锁着 / 不可用，整块藏）；换成另一种（v4.0.3，只换扩展名）。 */
    draftKind: () => "txt" | "md" | null;
    onConvertDraft: () => Promise<boolean>;
    /** 单篇稿模式：把这篇草稿变成书（user 2026-09-10）。canLift = 有正文可 lift。 */
    onLift: () => Promise<boolean>;
    canLift: () => boolean;
    /** 无地的书：「下载一份」入口（store 的书不显示）。 */
    onDownload?: () => void;
    /** 参考窗（ADR-0016）：顶部入口开 / 关；页行菜单「发到参考窗」= 推模型（user 2026-09-29「在页面上加一个 send to reference」）。 */
    onReference: () => void;
    onSendToReference: (name: string) => void;
    /** 孤儿页入口（user 2026-09-30「一个系统的列举所有孤儿的入口」，翻案 ADR-0014「不做孤儿面板」）：导航底部一行「孤儿页 · n」。 */
    orphanCount: () => number;
    onOrphans: () => void;
    /** 视图开关：侧栏 / 目录里收起页名开头的日期（v3.1.1；日期只在右边那格出现）。 */
    hideDatePrefix: () => boolean;
}
/** 列表里显示的页名：开着「收起页名开头的日期」且页名里有立项日期、去掉之后还有名字 → 只显示其余；否则原样。只管显示。 */
export declare function listName(name: string, hide: boolean): string;
/** 同一条规则，吃的是已经去掉扩展名的名字（章节名框用，v3.1.2）。 */
export declare function foldDatePrefix(shown: string, hide: boolean): string;
/** 页时间戳的短显示：今年 → M/D HH:mm；别的年 → YYYY/M/D。0 = 不知道 → 空。 */
export declare function fmtTime(ms: number): string;
export declare function createEdgeSidebar(d: EdgeSidebarDeps): {
    render: () => void;
    el: HTMLElement;
};
export type EdgeSidebar = ReturnType<typeof createEdgeSidebar>;
