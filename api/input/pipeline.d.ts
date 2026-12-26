import type { NaturalCodeIME } from "../ime.ts";
import { type Field } from "./field.ts";
export interface PipelineDeps {
    ime: NaturalCodeIME;
    /** 这个框现在能不能改（写正文的框问 app 的锁 / 只读 / 世界线守卫；其余框看它自己收不收字）。 */
    canEdit(f: Field): boolean;
    /** 键盘敲了一个键（不含修饰键；不含本模块自己合成的回车）：语音模式退场；e.isTrusted = 真的实体键盘 → 软键盘据此让位。f = 当时焦点所在的框（没有 = null）。 */
    onKeydown?(f: Field | null, e: KeyboardEvent): void;
    /** 任何一次输入活动（闲置计时用）。 */
    onActivity?(): void;
    /** 输入法上屏了一个词（用户词库节流推）。 */
    onCommit?(): void;
    /** 组字状态可能变了：重画顶栏中 / 英、候选。 */
    onChange(): void;
}
export interface InputPipeline {
    /** CapsLock 是语音键时 app 设 true：实体键盘打进内置输入法的单字母折回小写（CapsLock 翻大小写锁；2026-09-30）。 */
    foldCapsLock: boolean;
    /** 系统输入法下打字时自动规整的总开关（v2.3.58，user 2026-10-23「引号正则之类的有一个总体的开关，以后别的正则也一起控制」）：现在管引号，以后别的规整也挂这里。app 按设置设。 */
    autoTidy: boolean;
    /** app 自己的键要打进哪个框：焦点所在的那个；焦点丢了就回到上一个还在屏上的框并把焦点还给它。没有 → null。 */
    target(): Field | null;
    /** 只看不动（画候选用）：焦点所在的框。 */
    focused(): Field | null;
    /** 按一个键（KeyboardEvent.key 词汇："a" / "Backspace" / "Enter" / " " / "ArrowLeft" / "Tab" = 缩进；退一级 = "Shift+Tab"）：先问输入法，它不要就做默认动作。 */
    press(key: string): Promise<void>;
    /** 原样落字（符号层 / 大写字母）：组字中先把首选上屏，再落字；不经输入法。 */
    literal(text: string): Promise<void>;
    /** 排在前面的键都落好之后，在框上做一件别的改动（代码里点的候选要看那时候光标前面是什么）。 */
    edit(op: (f: Field) => void): Promise<void>;
    /** 点第 index 个候选（当前页，0 起）；index < 0 = 首选上屏。 */
    pick(index: number): Promise<void>;
    /** 候选翻页。 */
    page(prev: boolean): Promise<void>;
    /** 中 ↔ 英（同实体键盘单击 Shift）。 */
    toggleMode(): Promise<void>;
    /** 把一个已经到手的 keydown 交给输入法（焦点不在任何框上时 app 把第一击救回正文用）。 */
    routeHardwareKey(f: Field, e: KeyboardEvent): Promise<void>;
    /** 等 app 自己的键（软键盘、候选）都处理完，改字也落好。之后再看 ime 在不在组字、光标在哪，才是准的。 */
    settled(): Promise<void>;
    /** app 道里排着的改字现在就做完（落盘 / 换页 / 离开之前：文本框此刻必须是最新的）。 */
    flushText(): void;
    /** 再挂一个窗口（小窗，v2.3.60）：实体键盘 / 系统组字 / 焦点这些整页监听多挂一份；「焦点所在的框」也认这个窗口。返回解绑。 */
    attachWindow(win: Window): () => void;
}
export declare function createInputPipeline(d: PipelineDeps): InputPipeline;
