import type { Layout, PageImage, ViewDeps } from "./view.ts";
export interface LockedMarkdownDeps {
    /** 成品画在这里（正文框的兄弟）。 */
    host: HTMLElement;
    editor: HTMLTextAreaElement;
    /** 现在该显示成品的那一页：id = 是不是同一页，version = 书重新读过（字没变、图可能变了）就换一个。这会儿不该显示成品 = null。 */
    page(): {
        id: string;
        version: unknown;
    } | null;
    /** 原文里的图地址 → 图。地址是临时造的（blob:）就经 own 登记，成品收掉时一起回收。 */
    image(src: string, own: (url: string) => string): PageImage;
    brokenImage: ViewDeps["brokenImage"];
    mathError: ViewDeps["mathError"];
    /** 纸在哪滚；它上沿那条看得见的线（顶栏之下）在视口的哪里。 */
    scroller(): HTMLElement;
    /** 现在的行高、字号、对不对行。变了就重画（停在读到的那一行）。 */
    layout(): Layout;
    /** 正文框里第 offset 个字那一行的上沿，相对框上沿。 */
    rowTop(offset: number): number;
    /** 换了显示方式：纸面上的件重排。 */
    onSwitched(): void;
    onFailed(what: "view" | "math", error: unknown): void;
}
export interface LockedMarkdown {
    /** 照现在的状态对一遍：该换上换上，该收掉收掉，没变就什么都不做。随便多叫。 */
    sync(): void;
    shown(): boolean;
    focus(options?: FocusOptions): void;
}
export declare function createLockedMarkdown(d: LockedMarkdownDeps): LockedMarkdown;
