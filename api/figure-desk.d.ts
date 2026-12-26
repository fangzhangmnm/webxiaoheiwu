import type { ProjectMode } from "./project/mode.ts";
import type { Field } from "./input/field.ts";
export interface FigureDeskDeps {
    project: ProjectMode;
    /** 正文现在往哪写（编辑面、原文框、逐段的框）；null = 光标在公式里，或者现在写不了。 */
    body(): Field | null;
    focusBody(): void;
    setStatus(text: string, opts?: {
        error?: boolean;
    }): void;
    humanSize(bytes: number): string;
    /** 图加进来了：侧栏重画。 */
    added(): void;
}
export declare function createFigureDesk(d: FigureDeskDeps): {
    takes: () => boolean;
    link: (path: string) => string;
    place: (items: Parameters<ProjectMode["addFigures"]>[0]) => {
        path: string;
        twin: boolean;
    }[] | null;
    insert: (files: readonly Blob[], { ask }?: {
        ask?: boolean | undefined;
    }) => Promise<boolean>;
};
export type FigureDesk = ReturnType<typeof createFigureDesk>;
