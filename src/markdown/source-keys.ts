// `.md` 页照原文写的时候，正文框里的四个键（回车、退格、Tab、Shift+Tab）：和所见即所得一样，规则都在 indent.ts。created 2026-12-25 by Claude Code（会话 wxhw-paper3；工单 markdown-paper 第 3 刀）
//   · 回车、退格从 beforeinput 接：实体键盘和系统软键盘是同一条路，输入法吃掉的键到不了这里。Tab 只有 keydown。
//   · 内置输入法、软键盘经 Field 进来：给正文框登记一份，别的动作照文本框原来的。
//   · 改字只经 text-edit 的 replaceRange（保撤销、发 input）。`.txt` 页、别的显示：seat() = null，什么都不接。
import { diffEdit } from "../adv/paragraphs.ts";
import { fieldAt, registerField } from "../input/field.ts";
import { isProgrammaticEdit, replaceRange } from "../text-edit.ts";
import { backspace, indent, leftBehind, newline, outdent, withLeftBehind, type KeyEdit } from "./indent.ts";

type Key = (source: string, from: number, to: number) => KeyEdit | null;

/** seat = 正文框里现在是哪一份 Markdown 原文（换一份就换一个字符串）；不是在照原文写 Markdown = null。正文框头一次拿到焦点之前叫一次。 */
export function createSourceKeys(editor: HTMLTextAreaElement, seat: () => string | null): void {
  const plain = fieldAt(editor)!;
  /** 程序补出来、人还没打字的那一行空白在哪；text = 那时候的全文，对不上就作废。 */
  let left: { seat: string; text: string; at: number } | null = null;
  let mine = false;

  const write = (from: number, to: number, text: string): void => { mine = true; try { replaceRange(editor, from, to, text); } finally { mine = false; } };
  function apply(page: string, key: KeyEdit): void {
    const before = editor.value, backward = editor.selectionDirection === "backward";
    const { from, to, insert, start, end, blank } = withLeftBehind(before, left?.seat === page && left.text === before ? left.at : null, key);
    write(from, to, insert);
    if (editor.selectionStart !== start || editor.selectionEnd !== end) editor.setSelectionRange(start, end, backward ? "backward" : "forward");
    left = blank === null ? null : { seat: page, text: editor.value, at: blank };
  }
  /** 按下这个键。false = 不归这里，照文本框原来的做。 */
  function press(key: Key): boolean {
    const page = seat(), edit = page === null ? null : key(editor.value, editor.selectionStart, editor.selectionEnd);
    if (page === null || !edit) return false;
    apply(page, edit);
    return true;
  }

  editor.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.altKey || e.metaKey || editor.readOnly || seat() === null) return;
    e.preventDefault();   // 没有可退的也不把焦点让出去
    press(e.shiftKey ? outdent : indent);
  });
  editor.addEventListener("beforeinput", (e) => {
    if (e.defaultPrevented || !e.cancelable || e.isComposing || isProgrammaticEdit()) return;
    const key = e.inputType === "insertLineBreak" || e.inputType === "insertParagraph" ? newline : e.inputType === "deleteContentBackward" ? backspace : null;
    if (key && press(key)) e.preventDefault();
  });
  // 别的改动：人离开那行空白、在别处打字了 → 删掉它
  editor.addEventListener("input", (event) => {
    if (mine || !left) return;
    const was = left, e = event as InputEvent, edit = diffEdit(was.text, editor.value);
    left = null;
    if (!edit || was.seat !== seat() || e.inputType?.startsWith("history")) return;
    const gone = leftBehind(was.text, was.at, { from: edit.at, to: edit.at + edit.del, insert: edit.ins });
    if (!gone) return;
    const at = edit.at < was.at ? was.at + edit.ins.length - edit.del : was.at, size = gone.to - gone.from;
    if (e.isComposing || isProgrammaticEdit()) { left = { ...was, text: editor.value, at }; return; }   // 组着字、程序正在改：等下一次
    const { selectionStart: s, selectionEnd: t, selectionDirection } = editor, back = (p: number): number => (p >= at + size ? p - size : p);
    write(at, at + size, "");
    editor.setSelectionRange(back(s), back(t), selectionDirection);
  });

  const replace = (from: number, to: number, text: string): void => {
    const page = seat(), end = from + text.length;
    if (page !== null && left) apply(page, { from, to, insert: text, start: end, end, blank: null }); else plain.replace(from, to, text);
  };
  registerField({
    ...plain, replace,
    insert: (text) => { if (text) replace(...plain.range(), text); },
    enter: () => { if (!press(newline)) plain.enter(); },
    backspace: () => { if (!press(backspace)) plain.backspace(); },
    indent: () => { press(indent); },
    outdent: () => { press(outdent); },
  });
}
