// 公式键面接在正文上：什么时候露、键面的每个键交给谁、实体键盘先给谁。created 2026-12-25 by Claude Code（会话 wxhw-kb5；工单 ai-docs/workorders/keyboard.md 第 5 刀）
//   键面自己 = src/formula/keyboard.ts；公式和稿纸之间的事 = src/markdown/edit-formula.ts（FormulaDesk）；画在屏幕底下哪一块 = dock.ts。这里只把三样接起来。
//   · 只有正在改一条公式的时候才露；正文、别的框还是原来那块键盘，中英文状态谁也不碰。
//   · 展开还是只留最上面一排：软键盘露着的时候跟软键盘，每进一条公式都是展开的；手边有实体键盘的时候缺省收着，人展开过就记住（kept）。
//   · 键面收着、整个不露（设置里不用软键盘），实体键盘照样先经过它：希腊字母、换字体要靠它。
import { createFormulaKeyboard } from "../formula/keyboard.ts";
import { open as blank, type FormulaState } from "../formula/edit.ts";
import type { FormulaDesk } from "../markdown/edit-formula.ts";
import type { Field } from "./field.ts";

export interface FormulaPanelDeps {
  /** 设置里开着「原版＋公式」，而且用的是内置键盘。 */
  enabled(): boolean;
  desk(): FormulaDesk | null;
  /** 焦点所在的那条公式给输入管线的那一面；焦点不在公式里 = null。 */
  field(): Field | null;
  /** 软键盘这会儿该露着。 */
  softKeys(): boolean;
  /** 设置里不用软键盘：键面一点都不露。 */
  hidden(): boolean;
  /** 有实体键盘的时候，人上一次把键面留在展开还是收着。跟设备记。 */
  kept(): boolean;
  keep(open: boolean): void;
  foldCaps(): boolean;
  copyText(text: string): Promise<void>;
  readText(): Promise<string>;
  /** 说一句。none = 剪贴板里没有字、读不到；unread = 粘贴的读不准；copied = 复制好了；failed = 系统剪贴板没写进去，只在键面里能粘；empty = 空公式没有原文可修。 */
  tell(what: "none" | "unread" | "copied" | "failed" | "empty"): void;
}
export interface FormulaPanel {
  /** 照现在的焦点对一遍；要露在屏幕底下的那一块，不露 = null。随便多叫。 */
  sync(): HTMLElement | null;
  /** 实体键盘按下，f = 按在哪个框里。true = 键面接走了。 */
  keydown(f: Field | null, e: KeyboardEvent): boolean;
  keyup(e: KeyboardEvent): void;
}

const NOTHING: FormulaState = blank("")!;

export function createFormulaPanel(d: FormulaPanelDeps): FormulaPanel {
  let at: Field | null = null, soft = false, following = false;
  let copied = "";   // 键面上复制过的：系统剪贴板读不到（没给权限、浏览器不让读）时用它
  const keys = createFormulaKeyboard({
    state: () => d.desk()?.state() ?? NOTHING,
    onAction: (action) => { d.desk()?.act(action); },
    onCommand(command) {
      const desk = d.desk();
      if (!desk?.state()) return;
      if (command === "undo") desk.undo();
      else if (command === "source") { if (!desk.source()) d.tell("empty"); }
      else if (command === "copy") void copy(desk.copy());
      else void paste(desk);
    },
    onOpen: (open) => { if (!following && !soft) d.keep(open); },
    onTyping: (text, wrong) => d.desk()?.typing(text, wrong),
    foldCaps: d.foldCaps,
  });
  async function copy(tex: string): Promise<void> {
    if (!tex) return;
    copied = tex;
    try { await d.copyText(tex); d.tell("copied"); } catch { d.tell("failed"); }
  }
  async function paste(desk: FormulaDesk): Promise<void> {
    const into = at;
    let text = "";
    try { text = await d.readText(); } catch { /* 读不到：用键面上复制过的 */ }
    if (!into || d.field() !== into || d.desk() !== desk) return;   // 等的时候离开了这条公式
    text = text.trim() ? text : copied;
    if (!text) d.tell("none");
    else if (!desk.paste(text)) d.tell("unread");
  }
  const follow = (open: boolean): void => { following = true; try { keys.setOpen(open); } finally { following = false; } };

  function sync(): HTMLElement | null {
    const field = d.enabled() ? d.field() : null, now = d.softKeys();
    if (field !== at) {
      at = field; keys.reset();
      if (field) follow(now || d.kept());
    } else if (field && now !== soft) follow(now || d.kept());   // 改着公式的时候实体键盘接手了，或者软键盘又叫出来了
    soft = now;
    return field && !d.hidden() ? keys.el : null;
  }
  return {
    sync,
    keydown(f, e) { return !!f && d.enabled() && f === d.field() && keys.keydown(e); },
    keyup: (e) => keys.keyup(e),
  };
}
