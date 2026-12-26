import { EditorState, StateEffect, type Extension } from "@codemirror/state";
import { EditorView, type KeyBinding } from "@codemirror/view";
import { type Action, type FormulaState, type Step } from "../formula/edit.ts";
import { type FormulaField } from "../formula/field.ts";
import type { Field } from "../input/field.ts";
import { type Compiled, type Range, type Span } from "./compile.ts";
import { type MathSpan } from "./math-at.ts";
import { type Layout, type Seat, type Tools } from "./view.ts";
/** 给键面（src/input/formula-panel.ts）、给探针的那一面。 */
export interface FormulaDesk {
    /** 公式要不要在排好的样子上改。缺省不要。 */
    enable(on: boolean): void;
    /** 开着的那一条现在的状态；没开着 = null。 */
    state(): FormulaState | null;
    /** 在光标处插一条空公式，光标进去。选着字就替掉。插不了（在代码、网址、别的公式里，公式引擎没取到）= false，稿子不动。引擎已经在就当场做完。 */
    insert(display: boolean): Promise<boolean>;
    /** 光标挨着的那一条公式打开来改。 */
    enter(): boolean;
    /** 回正文，光标在公式右边（独占一行的 = 下一行）。 */
    leave(): void;
    /** 改成露着 LaTeX 原文，手工修。光标离开那条公式就又排好。 */
    source(): boolean;
    /** 键面的每个键。回正文、走出去的那几下，光标也由这里放好。 */
    act(action: Action): Step | null;
    /** 光标下面写着正在打的命令名；null = 收掉。 */
    typing(text: string | null, wrong: boolean): void;
    /** 选中的那一段的 LaTeX，没选 = 整条。连着 $ 一起给：贴到正文是一条公式，贴进公式时 paste 会去掉。选中的一段一律当行内的。 */
    copy(): string;
    /** 粘进公式里：外面带着 $…$ 之类的会去掉。读不准 = false，什么都不动。 */
    paste(text: string): boolean;
    /** 稿纸的撤销、重做。 */
    undo(): boolean;
    redo(): boolean;
}
export interface DeskDeps {
    view(): EditorView;
    tools(): Tools;
    layout(): Layout;
    /** 去取公式引擎。取到没有，看 tools()。 */
    loadMath(): Promise<void>;
    compiled(state: EditorState): Compiled;
    /** 哪一条公式正露着原文（它的起点）。 */
    bare(state: EditorState): number | null;
    /** 正在组字、鼠标还按着：先别换样子。 */
    busy(): boolean;
    /** 内置输入法里还有没选完的拼音：点公式不进去。 */
    hold(): boolean;
    /** 样子对一遍。 */
    refresh(): void;
    follow(): void;
    /** 当成在稿纸上按了这个键。 */
    strike(key: string): void;
    /** 从 lineStart 开始的那一行，字的开头（空白、> 、- 后面）。 */
    textStart(state: EditorState, lineStart: number): number;
    /** 公式开了 / 关了：登记它，输入管线才认得。 */
    onFormula(face: Field | null): void;
}
/** 这一条露原文（起点）。画的人是 edit.ts。 */
/** 这一下补出了一行空白，人还没在上面打字：那一行的开头（indent.ts 的 blank）；null = 没有。 */
export declare const carried: import("@codemirror/state").AnnotationType<number | null>;
export declare const bareAt: import("@codemirror/state").StateEffectType<number>;
/** 这次改动是这里发的，不是人在正文里打的字。 */
export declare const fromDesk: (effects: readonly StateEffect<unknown>[]) => boolean;
export declare function createFormulaDesk(doc: Document, d: DeskDeps): {
    desk: FormulaDesk;
    extension: Extension;
    keys: KeyBinding[];
    /** 画的时候要的三样：正在改哪一条、哪些公式光标碰到也不露原文、第几版（变了就要重画）。 */
    seat(state: EditorState): Seat | null;
    can(s: Span): s is MathSpan;
    version(): number;
    /** 点在画好的公式上；at = 它在原文的哪里。接过去了 = true。 */
    press(e: MouseEvent, ink: Element, at: number): boolean;
    /** 上下走到了这一块公式。 */
    meet(block: Range, forward: boolean): boolean;
    /** 光标停在公式里面（点、跳、拿到焦点）→ 进去。随便多叫。 */
    land(): void;
    field(): FormulaField | null;
    /** 收掉，不动选区；焦点原来在公式里就还给稿纸。 */
    close(): void;
    /** 同上，不经过稿纸的状态：整份状态正要换掉的时候用。 */
    shut(refocus: boolean): void;
    /** 开着就把焦点给它。 */
    focus(): boolean;
    /** 整个编辑面不要了。 */
    destroy(): void;
};
