import type { Field } from "../input/field.ts";
import type { FigureDesk } from "../figure-desk.ts";
import type { ProjectMode } from "../project/mode.ts";
export interface BoardDeskDeps {
    root: HTMLElement;
    project: ProjectMode;
    figures: FigureDesk;
    body(): Field | null;
    focusBody(): void;
    setStatus(text: string, opts?: {
        error?: boolean;
    }): void;
    /** 键盘盖住窗口底下多高（px）。 */
    covered(): number;
    /** 画好了一张图：它要是封面，封面跟着换。 */
    redrawn(path: string): void;
}
export declare function createBoardDesk(d: BoardDeskDeps): {
    show: (path: string | null) => Promise<void>;
    flush: () => void;
    sync: () => void;
    /** 切到后台、闲下来：别等「完成」，先把图画了。 */
    rest(): void;
    refreshTheme: () => void | undefined;
    relayout: () => void | undefined;
};
export type BoardDesk = ReturnType<typeof createBoardDesk>;
