// 公式键盘的界面：画键、认手指、接实体键盘，吐出第 1 刀的动作。created 2026-12-24 by Claude Code（会话 wxhw-kb3）
//   工单 ai-docs/workorders/keyboard.md 第 3 刀。键位表和映射在 keys.ts；动作怎么改公式在 edit.ts；宿主（第 4、5 刀）拿着状态、撤销、剪贴板，决定什么时候露。
//
//   手指的规则（和 src/input/soft-keyboard.ts 同一套，改一边看一眼另一边）：
//     · 抬手才算数，滑出键面（外放 SLOP）再抬 = 取消。第二根手指或者实体键按下时，前一根还没抬的键先算数，快打不丢字、不乱序。
//     · 退格按下即删；退格和方向键按住连走。
//     · 键一次建好就不换：换面只是显示哪一排。按着的键被换走了，照按下时的位置和按下时的那个字算。
//   KaTeX 的字体由宿主先取好（markdown/packages.ts loadKatex），没到之前键帽落在系统的衬线字体上。
import { iconHtml } from "@internal/workbench-elements";
import { isCompositionKey } from "../ui/text-field.ts";
import { t, type Key as Text } from "../i18n/index.ts";
import type { Action, FormulaState } from "./edit.ts";
import {
  FACES, GREEK, HINTS, LATCH_OFF, SYMBOLS, command, greekTex, isCommandMark, isGreekKey, isLetterKey, latchDown, latchDrop, latchUp, latchUsed, letterCap, letterTex, physical, script, wheelSteps,
  type Face, type Greek, type Latch, type Mark,
} from "./keys.ts";

export interface FormulaKeyboardDeps {
  /** 正在编辑的公式。每个动作之前现问一次。 */
  state(): FormulaState;
  onAction(action: Action): void;
  /** copy = 选了一段就复制那一段，没选就是整式；source = 露出 LaTeX 原文手工修。剪贴板、撤销、露原文都归宿主。 */
  onCommand(command: "copy" | "paste" | "undo" | "source"): void;
  /** 收起、展开了。收起后只剩最上面一排，实体键盘照常能打。 */
  onOpen?(open: boolean): void;
  /** 正在打命令名（\frac）：给人看的字，连反斜杠；null = 没在打。wrong = 不认得。 */
  onTyping?(text: string | null, wrong: boolean): void;
  /** CapsLock 正当语音键用：打字母不看它，只看 Shift。 */
  foldCaps?(): boolean;
}
export interface FormulaKeyboard {
  readonly el: HTMLElement;
  readonly open: boolean;
  setOpen(open: boolean): void;
  /** 光标在公式里时，把实体键盘的按下递进来。true = 归公式，已经 preventDefault；false = 没碰，照原来的路走。 */
  keydown(e: KeyboardEvent): boolean;
  keyup(e: KeyboardEvent): void;
  /** 换了一条公式、离开了公式：按着的都作废，修饰键放开，字母表回到斜体。 */
  reset(): void;
}

type Hold = "shift" | "greek" | "symbols";
type Page = "letters" | "greek" | "symbols";
/** 窄 = 80 格，一个字母 8 格；宽（≥ 600px）= 88 格，每排 11 个键宽。[起点, 占几格]，null = 这种宽度没有这个键。 */
type Cells = readonly [number, number] | null;
interface Spec {
  narrow: Cells; wide: Cells;
  cls?: string;
  /** 键帽上的字；随 ⇧ 和字母表变的写成函数。 */
  cap?: string | (() => string); icon?: string;
  /** 给读屏和悬停看的名字。没写 = 键帽上的字。 */
  name?: Text; hint?: string;
  /** 按下时问一次：抬手时做哪些事。 */
  press?(): () => void;
  /** 写的是归哪些修饰键管的字。 */
  uses?: readonly Hold[];
  hold?: Hold;
  /** down = 按下就做一次；up = 抬手才做。按住都连做。 */
  repeat?: "down" | "up";
  drum?: true;
}
interface Key { spec: Spec; node: HTMLElement; text: HTMLElement | null }
interface Press { key: Key; box: DOMRect; run: (() => void) | null; /** 按着连做过了：抬手不再做。 */ done: boolean; y: number }

const HOLD_MS = 420, REPEAT_MS = 70, DRUM_STEP = 28;
/** 手指压着会晃一点；落点又是取过整的，正好压在缝上时会量在按下的那个键外面一丝。这么近都不算滑出去。 */
const SLOP = 8;
const FACE_NAME: Record<Face, Text> = { it: "fk.face.it", bf: "fk.face.bf", cal: "fk.face.cal", bb: "fk.face.bb", frak: "fk.face.frak" };

export function createFormulaKeyboard(d: FormulaKeyboardDeps): FormulaKeyboard {
  const el = document.createElement("div");
  el.className = "fk"; el.setAttribute("role", "group"); el.setAttribute("aria-label", t("fk.name"));
  const panel = document.createElement("div");
  panel.className = "fk-panel"; el.append(panel);

  let open = true, face: Face = "it", listOpen = false, wheel = 0;
  const latch: Record<Hold, Latch> = { shift: LATCH_OFF, greek: LATCH_OFF, symbols: LATCH_OFF };
  const on = (h: Hold): boolean => latch[h].mode !== "off";
  const page = (): Page => (on("symbols") ? "symbols" : on("greek") ? "greek" : "letters");

  // ── 键 ──

  const keys: Key[] = [];
  const run = (actions: readonly Action[]): void => { for (const a of actions) d.onAction(a); };
  const act = (...actions: Action[]) => () => () => run(actions);
  const insert = (tex: string) => act({ type: "insert", tex });
  const same = (from: number, span: number): Pick<Spec, "narrow" | "wide"> => ({ narrow: [from, span], wide: [from, span] });

  function row(cls: string, specs: readonly Spec[]): HTMLElement {
    const node = document.createElement("div");
    node.className = `fk-row ${cls}`;
    for (const spec of specs) {
      const cell = document.createElement("div");
      cell.className = `fk-key ${spec.cls ?? ""}${spec.narrow ? "" : " wide-only"}${spec.wide ? "" : " narrow-only"}`;
      for (const [name, cells] of [["--narrow", spec.narrow], ["--wide", spec.wide]] as const) if (cells) cell.style.setProperty(name, `${cells[0] + 1} / span ${cells[1]}`);
      cell.setAttribute("role", "button");
      const cap = document.createElement("span"), text = document.createElement("span");
      cap.className = "fk-cap"; text.className = "fk-text";
      if (spec.icon) cap.innerHTML = iconHtml(spec.icon, { cls: "ico" });
      else { cap.append(text); if (typeof spec.cap === "string") text.textContent = spec.cap; }
      const name = spec.name ? t(spec.name) : typeof spec.cap === "string" ? spec.cap : "";
      if (name) cell.setAttribute("aria-label", name);
      if (spec.hint) {
        const hint = document.createElement("span");
        hint.className = "fk-hint"; hint.textContent = spec.hint; hint.setAttribute("aria-hidden", "true"); cap.append(hint);
      }
      if (spec.hint || spec.name) cell.title = spec.hint ? t("fk.titleKey", { name, key: spec.hint }) : name;
      cell.append(cap); node.append(cell);
      keys.push({ spec, node: cell, text: spec.icon ? null : text });
    }
    panel.append(node);
    return node;
  }
  /** 数字、空格这类位置平均分的一排。 */
  const evenly = (specs: Omit<Spec, "narrow" | "wide">[]): Spec[] => specs.map((s, i) => ({ ...s, ...same(i, 1) }));
  const backspace: Omit<Spec, "narrow" | "wide"> = { icon: "backspace", name: "fk.backspace", cls: "fn", repeat: "down", press: act({ type: "backspace" }) };

  row("fk-tools", evenly([
    { cap: () => letterCap(face, "a", true), cls: "fn drum", name: "fk.faces", drum: true },
    { cap: t("fk.greek"), cls: "fn", hint: HINTS.greek, hold: "greek" },
    { cap: t("fk.copy"), cls: "fn", press: () => () => d.onCommand("copy") },
    { cap: t("fk.paste"), cls: "fn", press: () => () => d.onCommand("paste") },
    { cap: t("fk.undo"), cls: "fn", press: () => () => d.onCommand("undo") },
    { cap: t("fk.source"), cls: "fn", name: "fk.sourceName", press: () => () => d.onCommand("source") },
    { cap: t("fk.leave"), cls: "fn accent", hint: HINTS.leave, press: act({ type: "leave" }) },
    { icon: "keyboard", cls: "fn toggle", name: "fk.toggle", press: () => () => setOpen(!open) },
  ]));
  row("fk-marks", evenly([
    { cap: t("fk.sup"), cls: "fn", hint: HINTS.sup, press: () => () => run(script("sup", d.state())) },
    { cap: t("fk.sub"), cls: "fn", hint: HINTS.sub, press: () => () => run(script("sub", d.state())) },
    { cap: t("fk.ownSub"), cls: "fn", hint: HINTS.own, press: () => () => run(script("sub", d.state(), true)) },
    { cap: t("fk.fraction"), cls: "fn", hint: HINTS.fraction, press: act({ type: "fraction" }) },
    { cap: "√", cls: "fn math", name: "fk.root", hint: HINTS.root, press: act({ type: "root" }) },
    { cap: "( )", cls: "math", press: act({ type: "pair", open: "(", close: ")" }) },
    { cap: "[ ]", cls: "math", press: act({ type: "pair", open: "[", close: "]" }) },
    { cap: ",", cls: "math", press: insert(",") },
    { cap: "+", cls: "math", press: insert("+") },
    { cap: "−", cls: "math", press: insert("-") },
    { cap: "=", cls: "math", press: insert("=") },
  ]));
  row("fk-cells", [
    ...[..."1234567890"].map((n, i): Spec => ({ narrow: [i * 7, 7], wide: [i * 8, 8], cap: n, cls: "math", press: insert(n) })),
    { ...backspace, narrow: [70, 10], wide: [80, 8] },
  ]);

  const letter = (ch: string, narrow: number, wide: number): Spec => ({
    narrow: [narrow, 8], wide: [wide, 8], cls: "letter", cap: () => letterCap(face, ch, on("shift")), uses: ["shift"],
    press: () => { const tex = letterTex(face, ch, on("shift")); return () => run([{ type: "insert", tex }]); },
  });
  const greekKey = (g: Greek, i: number): Spec => ({
    narrow: [12 + i * 7, 7], wide: [8 + i * 9, 9], cls: "greek", cap: () => (on("shift") ? g.upper : g.lower), hint: g.key, uses: ["shift", "greek"],
    press: () => { const tex = greekTex(g, on("shift"), face); return () => run([{ type: "insert", tex }]); },
  });
  const symbolKey = (marks: readonly [Mark, Mark], narrow: Cells, wide: Cells): Spec => {
    const now = (): Mark => marks[on("shift") ? 1 : 0];
    return { narrow, wide, cls: "math symbol", cap: () => now().cap, uses: ["shift", "symbols"], press: () => { const { action } = now(); return () => run([action]); } };
  };
  const shift = (narrow: number, wide: number): Spec => ({ narrow: [narrow, 12], wide: [wide, 8], icon: "key-shift", name: "kb.shift", cls: "fn", hold: "shift" });
  /** 三面叠在同一排里，一次只显示一面。 */
  const paged = (specs: Partial<Record<Page, Spec[]>>): Spec[] => (Object.entries(specs) as [Page, Spec[]][]).flatMap(([p, list]) => list.map((s) => ({ ...s, cls: `${s.cls ?? ""} on-${p}` })));
  row("fk-cells", [
    ...paged({
      letters: [..."qwertyuiop"].map((c, i) => letter(c, i * 8, i * 8)),
      greek: GREEK[0]!.map(greekKey),
      symbols: SYMBOLS[0]!.map((m, i) => symbolKey(m, [i * 8, 8], [i * 8, 8])),
    }),
    { ...backspace, narrow: null, wide: [80, 8] },   // iPad 的退格在 p 右边
  ]);
  row("fk-cells", paged({
    letters: [..."asdfghjkl"].map((c, i) => letter(c, 4 + i * 8, 4 + i * 8)),
    greek: GREEK[1]!.map(greekKey),
    symbols: SYMBOLS[1]!.map((m, i) => symbolKey(m, [i * 8, 8], [i * 8, 8])),
  }));
  row("fk-cells", [
    shift(0, 0),
    ...paged({
      letters: [
        ...[..."zxcvbnm"].map((c, i) => letter(c, 12 + i * 8, 8 + i * 8)),
        { narrow: null, wide: [64, 8], cap: "′", cls: "math", press: insert("'") },
        { narrow: null, wide: [72, 8], cap: "/", cls: "math", press: insert("/") },
      ],
      greek: GREEK[2]!.map(greekKey),
      symbols: SYMBOLS[2]!.map((m, i) => symbolKey(m, [12 + i * 8, 8], [9 + i * 10, 10])),
    }),
    shift(68, 80),
  ]);
  const move = (dir: "left" | "right" | "up" | "down", icon: string, name: Text, narrow: number, wide: number): Spec =>
    ({ narrow: [narrow, 10], wide: [wide, 11], icon, name, cls: "fn", repeat: "up", press: act({ type: "move", dir }) });
  row("fk-cells", [
    { narrow: [0, 12], wide: [0, 12], cap: t("fk.symbols"), cls: "fn", hold: "symbols" },
    move("left", "back", "fk.left", 12, 12), move("right", "forward", "fk.right", 22, 23),
    { narrow: [32, 16], wide: [34, 20], cap: t("fk.out"), hint: t("kb.space"), cls: "fn out", press: act({ type: "out" }) },
    move("up", "chevron-up", "fk.up", 48, 54), move("down", "chevron-down", "fk.down", 58, 65),
    { narrow: [68, 12], wide: [76, 12], cap: t("fk.hide"), cls: "fn", press: () => () => setOpen(false) },
  ]);

  // ── 字母表：拨一格、滚轮、点开直选 ──

  const list = document.createElement("div");
  list.className = "fk-faces"; list.hidden = true; list.setAttribute("role", "listbox"); list.setAttribute("aria-label", t("fk.faces"));
  for (const f of FACES) {
    const item = document.createElement("div");
    item.className = "fk-face"; item.dataset.face = f.id; item.setAttribute("role", "option");
    const sample = document.createElement("span"), name = document.createElement("span");
    sample.className = "fk-sample"; sample.dataset.alphabet = f.id; sample.textContent = f.caps ? "ABC" : "Aa";
    name.className = "fk-face-name"; name.textContent = t(FACE_NAME[f.id]);
    item.append(sample, name); list.append(item);
  }
  const drum = keys.find((k) => k.spec.drum)!;
  panel.append(list); drum.node.setAttribute("aria-haspopup", "listbox");
  drum.node.querySelector(".fk-cap")!.insertAdjacentHTML("beforeend", `<span class="fk-roll">${iconHtml("chevron-up", { cls: "ico" })}${iconHtml("chevron-down", { cls: "ico" })}</span>`);

  /** 到头就停，不绕回去。 */
  function turn(steps: number): void {
    const i = Math.max(0, Math.min(FACES.length - 1, FACES.findIndex((f) => f.id === face) + steps));
    setFace(FACES[i]!.id);
  }
  function setFace(f: Face): void { if (f !== face) { face = f; paint(); } }
  /** 命令名后面只管一个字母的字体（\mathbb 再打 R）：写完回到 back。 */
  let back: Face | null = null;
  const lettered = (): void => { if (back !== null) { const f = back; back = null; setFace(f); } };
  function setList(on: boolean): void {
    if (listOpen === on) return;
    listOpen = on; list.hidden = !on; drum.node.setAttribute("aria-expanded", String(on));
  }
  drum.node.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = wheelSteps(e, wheel); wheel = r.acc;
    if (r.steps) turn(r.steps);
  }, { passive: false });
  drum.node.addEventListener("pointerleave", () => { wheel = 0; });

  // ── 画 ──

  /** 只改字和样子，不换节点。 */
  function paint(): void {
    Object.assign(el.dataset, { page: page(), open: String(open), alphabet: face, upper: String(on("shift")) });
    drum.node.setAttribute("aria-label", `${t("fk.faces")} · ${t(FACE_NAME[face])}`); drum.node.title = t(FACE_NAME[face]);
    for (const item of list.children) item.setAttribute("aria-selected", String((item as HTMLElement).dataset.face === face));
    for (const { spec, node, text } of keys) {
      if (typeof spec.cap === "function" && text) { const cap = spec.cap(); if (text.textContent !== cap) { text.textContent = cap; if (!spec.name) node.setAttribute("aria-label", cap); } }
      if (spec.hold) { const { mode } = latch[spec.hold]; node.dataset.mode = mode; node.setAttribute("aria-pressed", String(mode !== "off")); }
      if (spec.cls?.includes("toggle")) node.setAttribute("aria-expanded", String(open));
    }
  }

  // ── 修饰键 ──

  function setLatch(h: Hold, next: Latch): void {
    latch[h] = next;
    if (next.mode !== "off" && h !== "shift") latch[h === "greek" ? "symbols" : "greek"] = LATCH_OFF;   // 两面只露一面
    paint();
  }
  /** 做了一件事：按着的修饰键算用过，「只管一个字」的用掉。 */
  function used(governs: readonly Hold[]): void {
    for (const h of ["shift", "greek", "symbols"] as const) latch[h] = latchUsed(latch[h], governs.includes(h));
    paint();
  }

  // ── 手指 ──

  const pending = new Map<number, Press>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stopRepeat = (): void => { clearTimeout(timer); timer = undefined; };
  const inside = (r: DOMRect, x: number, y: number): boolean => x >= r.left - SLOP && x < r.right + SLOP && y >= r.top - SLOP && y < r.bottom + SLOP;

  function finish(id: number, commit: boolean): void {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id); p.key.node.classList.remove("pressed");
    if (p.key.spec.repeat) stopRepeat();
    try { el.releasePointerCapture(id); } catch { /* 已经放了 */ }
    const { hold } = p.key.spec;
    if (hold) setLatch(hold, commit || latch[hold].wrote ? latchUp(latch[hold]) : latchDrop(latch[hold]));
    else if (commit && p.run && !p.done) { p.run(); used(p.key.spec.uses ?? []); }
  }
  /** 还没抬的键先算数。按着的修饰键不动。 */
  function settle(): void { for (const [id, p] of [...pending]) if (!p.key.spec.hold) finish(id, !p.key.spec.drum); }
  /** 都作废：收起、换公式、窗口丢了焦点。之后再抬手就没有它们的事了。 */
  function drop(): void {
    stopRepeat(); setTyped(null); lettered();
    for (const id of [...pending.keys()]) finish(id, false);
    for (const h of ["shift", "greek", "symbols"] as const) latch[h] = latchDrop(latch[h]);
    setList(false); paint();
  }

  const keyAt = (target: EventTarget | null): Key | undefined => { const node = target instanceof Element ? target.closest(".fk-key") : null; return node ? keys.find((k) => k.node === node) : undefined; };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (e.button > 0) return;
    if (listOpen) {   // 点中一种就换、就收；点别处只收，这一下不写字
      const item = e.target instanceof Element ? e.target.closest<HTMLElement>(".fk-face") : null;
      setList(false);
      if (item) setFace(item.dataset.face as Face);
      return;
    }
    const key = keyAt(e.target);
    if (!key) return;
    setTyped(null);
    settle();
    const { spec } = key, press: Press = { key, box: key.node.getBoundingClientRect(), run: spec.press?.() ?? null, done: false, y: e.clientY };
    pending.set(e.pointerId, press); key.node.classList.add("pressed");
    try { el.setPointerCapture(e.pointerId); } catch { /* 合成事件没有捕获：只是滑出键盘再抬手收不到 */ }
    if (spec.hold) setLatch(spec.hold, latchDown(latch[spec.hold], e.timeStamp));
    if (spec.repeat && press.run) {
      const again = (): void => { press.done = true; press.run!(); used([]); timer = setTimeout(again, REPEAT_MS); };
      stopRepeat();
      if (spec.repeat === "down") { press.done = true; press.run(); used([]); }
      timer = setTimeout(again, HOLD_MS);
    }
  });
  el.addEventListener("pointermove", (e) => {
    const p = pending.get(e.pointerId);
    if (!p) return;
    if (p.key.spec.repeat) { if (!inside(p.box, e.clientX, e.clientY)) stopRepeat(); return; }
    const pulled = p.key.spec.drum && !p.done ? p.y - e.clientY : 0;   // 往上推 = 下一种；一次最多一格，过半格就算
    if (Math.abs(pulled) >= DRUM_STEP / 2) { p.done = true; turn(Math.sign(pulled)); }
  });
  el.addEventListener("pointerup", (e) => {
    const p = pending.get(e.pointerId);
    if (!p) return;
    const hit = inside(p.box, e.clientX, e.clientY);
    finish(e.pointerId, hit);
    if (p.key.spec.drum && hit && !p.done) setList(true);
  });
  el.addEventListener("pointercancel", (e) => finish(e.pointerId, false));
  el.addEventListener("lostpointercapture", (e) => finish(e.pointerId, false));
  // 焦点留在正文；iOS 的原生文字手势不穿过键盘
  el.addEventListener("mousedown", (e) => e.preventDefault());
  el.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("blur", drop);

  // ── 打命令名 ──
  //   \ 开始，字母接着打，空格、Tab、回车写下去；别的字符先写下去、再打它自己。Esc、方向键不要了。不认得就标出来留着，不往公式里写。

  //   " 开始的是函数名：字母都写成正体，和 \sin 一样排（\operatorname{ad}）。打全名 \operatorname 也进到这里。

  let typed: string | null = null, upright = false;
  function setTyped(next: string | null, wrong = false): void { if (typed === next && !wrong) return; typed = next; d.onTyping?.(next === null ? null : `${upright ? "\"" : "\\"}${next}`, wrong); }
  const name = (straight: boolean): void => { typed = null; upright = straight; setTyped(""); };
  /** 写下去。不认得 = false，留着。 */
  function commit(): boolean {
    if (upright && typed) { const tex = `\\operatorname{${typed}}`; setTyped(null); run([{ type: "insert", tex }]); return true; }
    if (typed === "operatorname") { name(true); return true; }
    const what = typed ? command(typed) : null;
    if (!what) { setTyped(typed, true); return false; }
    setTyped(null);
    if (typeof what === "string") { if (back === null) back = face; setFace(what); } else run([what]);
    return true;
  }
  /** true = 这个键用在命令名上了；false = 接着照平常的键走。 */
  function naming(e: KeyboardEvent): boolean {
    const plain = !(e.ctrlKey || e.altKey || e.metaKey) || e.getModifierState("AltGraph"), k = e.key;
    if (typed === null) { if (!plain || (k !== "\\" && k !== "\"")) return false; settle(); setList(false); name(k === "\""); return true; }
    if (/^(?:Shift|Control|Alt|Meta|AltGraph|CapsLock)$/.test(k)) return false;
    if (!plain) { setTyped(null); return false; }
    if (isLetterKey(e)) { const upper = d.foldCaps?.() && e.getModifierState("CapsLock") ? e.shiftKey : k !== k.toLowerCase(); setTyped(typed + (upper ? k.toUpperCase() : k.toLowerCase())); return true; }
    if (k === "Escape") { setTyped(null); return true; }
    if (k === "Backspace") { setTyped(typed ? typed.slice(0, -1) : null); return true; }
    if (!typed) { setTyped(null); if (!upright && isCommandMark(k)) run([{ type: "insert", tex: `\\${k}` }]); return [...k].length === 1; }
    if (k === " " || k === "Tab" || k === "Enter" || (upright && k === "\"")) { commit(); return true; }
    if ([...k].length !== 1) { setTyped(null); return false; }
    if (!commit() || typed !== null) return true;
    if (k === "\\" || k === "\"") { name(k === "\""); return true; }   // 紧接着又一个名字
    return k === "{";   // \frac{ 的 { 只当名字打完了
  }

  // ── 实体键盘 ──

  function keydown(e: KeyboardEvent): boolean {
    if (isCompositionKey(e) || /^(?:Process|Unidentified|Dead)$/.test(e.key)) return false;
    const mine = (): true => { e.preventDefault(); el.classList.add("typed"); return true; };
    if (naming(e)) return mine();
    if (e.key === "Escape" && listOpen) { setList(false); return mine(); }
    if (isGreekKey(e) || (latch.greek.held && e.code === "Backquote")) {   // 按着 ` 再按 Shift，连发的会变成 ~
      if (!e.repeat) { settle(); setLatch("greek", latchDown(latch.greek, e.timeStamp)); }
      return mine();
    }
    const read = (): Action[] | null => physical(e, d.state(), { greek: on("greek"), upper: on("shift"), face, foldCaps: !!d.foldCaps?.() });
    if (!read()) return false;
    setList(false); settle();
    const actions = read()!;   // 没抬的键刚算过数，照现在的公式再问一次
    run(actions); used(isLetterKey(e) && actions.length ? ["shift", "greek"] : []);
    if (actions.length) lettered();
    return mine();
  }

  function setOpen(next: boolean): void {
    if (next === open) return;
    drop(); open = next; paint(); d.onOpen?.(open);
  }

  paint();
  return {
    el, get open() { return open; }, setOpen, keydown,
    keyup(e) { if (latch.greek.held && (e.code === "Backquote" || e.key === "`")) setLatch("greek", latchUp(latch.greek)); },
    reset() { drop(); latch.shift = latch.greek = latch.symbols = LATCH_OFF; face = "it"; back = null; wheel = 0; paint(); },
  };
}
