// 公式键盘探针里顶替宿主的那一头：拿着状态、撤销、剪贴板替身。created 2026-12-24 by Claude Code（会话 wxhw-kb3）
//   只给 formula-keyboard.mjs 打包用，不进 app。真的宿主是工单 keyboard.md 第 4、5 刀。
import { apply, open, selection, texOf, type Action, type FormulaState } from "../../src/formula/edit.ts";
import { createFormulaKeyboard } from "../../src/formula/keyboard.ts";
import { setLang } from "../../src/i18n/index.ts";

declare const katex: { render(tex: string, el: HTMLElement, opts: object): void };
let s: FormulaState = open("")!, past: FormulaState[] = [], clip = "", log: string[] = [], passed: string[] = [];
const paper = document.getElementById("paper")!;
const draw = (): void => { katex.render(texOf(s) || "\\,", paper, { throwOnError: false, displayMode: true }); };
function act(a: Action): void {
  const step = apply(s, a);
  if (step.did === "text") past.push(s);
  s = step.state; log.push(`${a.type}:${step.did}`); draw();
}
const kb = createFormulaKeyboard({
  state: () => s, onAction: act,
  onCommand(c) {
    log.push(c);
    if (c === "copy") { const r = selection(s); clip = r ? s.tex.slice(r.from, r.to) : texOf(s); }
    else if (c === "paste") act({ type: "insert", tex: clip });
    else { s = past.pop() ?? s; draw(); }
  },
  onOpen: (on) => log.push(on ? "open" : "closed"),
  foldCaps: () => probe.foldCaps,
});
document.getElementById("dock")!.append(kb.el);
addEventListener("keydown", (e) => { const name = e.key; if (!kb.keydown(e)) passed.push(name + (e.defaultPrevented ? "!" : "")); });
addEventListener("keyup", (e) => kb.keyup(e));
const probe = {
  kb, setLang, foldCaps: false,
  start(tex: string) { kb.reset(); kb.setOpen(true); s = open(tex)!; past = []; log = []; passed = []; draw(); },
  look: () => ({ tex: texOf(s), raw: s.tex, caret: s.caret, log, passed, clip, page: kb.el.dataset.page, face: kb.el.dataset.alphabet, open: kb.open,
    modes: [...new Set([...kb.el.querySelectorAll<HTMLElement>("[data-mode]")].filter((n) => n.dataset.mode !== "off" && n.getClientRects().length).map((n) => `${n.getAttribute("aria-label")}:${n.dataset.mode}`))],
    pressed: kb.el.querySelectorAll(".pressed").length, list: !kb.el.querySelector<HTMLElement>(".fk-faces")!.hidden }),
};
(window as unknown as { probe: typeof probe }).probe = probe;
draw();
