// 公式键盘的表和规则：希腊字母、字母表、符号、修饰键、滚轮、实体键盘的映射。纯函数，不碰 DOM。created 2026-12-24 by Claude Code（会话 wxhw-kb3）
//   工单 ai-docs/workorders/keyboard.md 第 3 刀。画键、认手指在 keyboard.ts；动作怎么改公式在 edit.ts。
//   键位和映射都是试案，要改只改这里的表。
import { COVERS, FRACTIONS, SYMBOLS as NAMED, startsMode } from "./commands.ts";
import { selection, stops, type Action, type FormulaState } from "./edit.ts";

// ── 字母表 ──

/** it = 平常的斜体。caps = 这一套只有大写：小写键也写大写。 */
export type Face = "it" | "bf" | "cal" | "bb" | "frak";
export const FACES: readonly { id: Face; command: string; caps: boolean }[] = [
  { id: "it", command: "", caps: false },
  { id: "bf", command: "\\mathbf", caps: false },
  { id: "cal", command: "\\mathcal", caps: true },
  { id: "bb", command: "\\mathbb", caps: true },
  { id: "frak", command: "\\mathfrak", caps: false },
];
const faceOf = (face: Face): (typeof FACES)[number] => FACES.find((f) => f.id === face)!;
/** 键帽上的字：这一套字母表里写出来的就是它。 */
export const letterCap = (face: Face, ch: string, upper: boolean): string => (upper || faceOf(face).caps ? ch.toUpperCase() : ch);
export function letterTex(face: Face, ch: string, upper: boolean): string {
  const { command } = faceOf(face), c = letterCap(face, ch, upper);
  return command ? `${command}{${c}}` : c;
}

// ── 希腊字母 ──

export interface Greek { name: string; key: string; lower: string; upper: string }
/** 名字 · 实体键盘上的字母 · 小写 · 大写。大写和拉丁字母同形的写成拉丁字母：LaTeX 没有 \Alpha 这类命令，惯例就是正体的 A；小写 ο 同理就是 o。 */
const greek = (row: string): Greek[] => row.split(" / ").map((x) => { const [name, key, lower, upper] = x.split(" ") as [string, string, string, string]; return { name, key, lower, upper }; });
/** 照字母表的顺序，固定三排。 */
export const GREEK: readonly (readonly Greek[])[] = [
  greek("alpha a α A / beta b β B / gamma g γ Γ / delta d δ Δ / epsilon e ϵ E / zeta z ζ Z / eta h η H / theta q θ Θ"),
  greek("iota i ι I / kappa k κ K / lambda l λ Λ / mu m μ M / nu n ν N / xi x ξ Ξ / omicron o ο O / pi p π Π"),
  greek("rho r ρ P / sigma s σ Σ / tau t τ T / upsilon u υ Υ / phi f ϕ Φ / chi c χ X / psi y ψ Ψ / omega w ω Ω"),
];
/** 粗体对希腊字母也管用，别的字母表里没有希腊字母，照平常写。 */
export function greekTex(g: Greek, upper: boolean, face: Face): string {
  if (upper && /[A-Z]/.test(g.upper)) return `${face === "bf" ? "\\mathbf" : "\\mathrm"}{${g.upper}}`;
  if (!upper && g.name === "omicron") return letterTex(face === "bf" ? "bf" : "it", "o", false);
  const tex = `\\${upper ? g.name[0]!.toUpperCase() + g.name.slice(1) : g.name}`;
  return face === "bf" ? `\\boldsymbol{${tex}}` : tex;
}

// ── 符号 ──

export interface Mark { cap: string; action: Action }
const mark = (cap: string, tex = cap): Mark => ({ cap, action: { type: "insert", tex } });
const pair = (cap: string, open: string, close: string): Mark => ({ cap, action: { type: "pair", open, close } });
/** 每个键两样：平常的、上档的。 */
export const SYMBOLS: readonly (readonly (readonly [Mark, Mark])[])[] = [
  [[mark("′", "'"), mark("†", "\\dagger")], [mark("/"), mark("∖", "\\setminus")], [mark("|"), mark("∥", "\\|")], [mark("<"), mark("≪", "\\ll")], [mark(">"), mark("≫", "\\gg")],
    [mark(":"), mark("∝", "\\propto")], [mark(";"), mark("∧", "\\wedge")], [mark("."), mark("…", "\\dots")], [mark("!"), mark("ℏ", "\\hbar")], [mark("∗", "*"), mark("⋆", "\\star")]],
  [[mark("∂", "\\partial"), mark("∇", "\\nabla")], [mark("∞", "\\infty"), mark("ℓ", "\\ell")], [mark("⋅", "\\cdot"), mark("∘", "\\circ")], [mark("×", "\\times"), mark("⊗", "\\otimes")], [mark("±", "\\pm"), mark("⊕", "\\oplus")],
    [mark("→", "\\to"), mark("⇒", "\\Rightarrow")], [mark("↦", "\\mapsto"), mark("↔", "\\leftrightarrow")], [mark("∈", "\\in"), mark("∉", "\\notin")], [mark("⊂", "\\subset"), mark("⊆", "\\subseteq")], [mark("ε", "\\varepsilon"), mark("φ", "\\varphi")]],
  [[mark("≤", "\\le"), mark("∼", "\\sim")], [mark("≥", "\\ge"), mark("≃", "\\simeq")], [mark("≠", "\\ne"), mark("≅", "\\cong")], [mark("≡", "\\equiv"), mark("≈", "\\approx")],
    [mark("∑", "\\sum"), mark("∏", "\\prod")], [mark("∫", "\\int"), mark("∮", "\\oint")], [pair("⟨ ⟩", "\\langle", "\\rangle"), pair("{ }", "\\{", "\\}")]],
];

// ── 上标、下标 ──

/** own = 另列一个，不和前面的标叠在一列：f^{ab} 后面另列下标 → f^{ab}{}_c。空标里再按一次同一个标也是它。 */
export function script(which: "sub" | "sup", s: FormulaState, own = false): Action[] {
  const { row } = s.caret, again = s.holes.includes(row) && s.tex.slice(0, row).endsWith(which === "sub" ? "_{" : "^{");
  const add: Action = own || again ? { type: "script", which, own: true } : { type: "script", which };
  return again ? [{ type: "out" }, add] : [add];
}

// ── 修饰键：⇧、希腊、符号同一条规则（照 MoonSinger src/keyboard/latch.ts）──
//   点一下管一个字；连点两下锁住，再点一下关；按住期间写的都算，松手回去；按住没写 = 点了一下。

export interface Latch { readonly mode: "off" | "once" | "lock"; readonly at: number; readonly held: boolean; readonly wrote: boolean }
export const DOUBLE_TAP_MS = 350;
export const LATCH_OFF: Latch = { mode: "off", at: 0, held: false, wrote: false };
export const latchDown = (l: Latch, now: number): Latch => ({ mode: l.mode === "off" ? "once" : l.mode === "once" && now - l.at < DOUBLE_TAP_MS ? "lock" : "off", at: now, held: true, wrote: false });
export const latchUp = (l: Latch): Latch => (l.held && l.wrote && l.mode !== "lock" ? { ...LATCH_OFF, at: l.at } : { ...l, held: false });
/** 按了别的键。letter = 写了一个归它管的字；数字、运算符、挪光标不用掉「只管一个字」。 */
export const latchUsed = (l: Latch, letter: boolean): Latch => (l.held ? { ...l, wrote: true } : letter && l.mode === "once" ? { ...LATCH_OFF, at: l.at } : l);
/** 手指被系统拿走、滑出去了、窗口丢了焦点：没锁住就放开。 */
export const latchDrop = (l: Latch): Latch => (l.held && l.mode !== "lock" ? LATCH_OFF : { ...l, held: false });

// ── 滚轮（照 MoonSinger src/keyboard/wheel.ts）──

/** 这一下滚轮走几档。鼠标滚轮一格 = 一档；触控板攒够 40 px 走一档，acc = 攒下的零头。 */
export function wheelSteps(e: Pick<WheelEvent, "deltaMode" | "deltaY">, acc: number): { steps: number; acc: number } {
  if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50) return { steps: Math.sign(e.deltaY), acc: 0 };
  const sum = acc + e.deltaY, steps = Math.trunc(sum / 40);
  return { steps, acc: sum - steps * 40 };
}

// ── 打命令名：\frac 等于按分数键 ──

/** 命令名 → 做什么：一个动作，或者换字体写下一个字母。null = 不认得，或者这里写不了（\begin、\left、\text 这些）。 */
export function command(name: string): Action | Face | null {
  const face = FACES.find((f) => f.command && f.command === `\\${name}`);
  if (face) return face.id;
  if (FRACTIONS.has(name)) return name === "frac" ? { type: "fraction" } : { type: "fraction", command: name };
  if (name === "sqrt") return { type: "root" };
  if (COVERS.has(name)) return { type: "root", command: name };
  return NAMED.has(name) && !startsMode(`\\${name}`) ? { type: "insert", tex: `\\${name}` } : null;
}
/** \ 后面直接跟一个符号的那几个：\{ \} \| \, \; \: \! \% \# \& \_ \$ 。 */
export const isCommandMark = (ch: string): boolean => /^[{}|,;:!%#&_$]$/.test(ch);

// ── 实体键盘 ──

export type KeyLike = Pick<KeyboardEvent, "key" | "code" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey" | "repeat" | "getModifierState">;
/** 带 Ctrl / Alt / ⌘ 的归应用、语音和浏览器。AltGr 不算：有的键盘布局靠它打 [ 和 { 。 */
const chord = (e: KeyLike): boolean => (e.ctrlKey || e.altKey || e.metaKey) && !e.getModifierState("AltGraph");
/** 希腊修饰键 = 数字 1 左边那颗：公式里用不到 ` ，应用、语音、输入法都没占它，也按得住。同一颗加 Shift 打出来的 ~ 不算，那是 ∼。 */
export const isGreekKey = (e: KeyLike): boolean => (e.code === "Backquote" || e.key === "`") && e.key !== "~" && !chord(e);
export const isLetterKey = (e: KeyLike): boolean => /^[a-zA-Z]$/.test(e.key);
/** 键面上的键对应实体键盘的哪一颗，键帽角上写着。 */
export const HINTS = { greek: "`", sup: "^", sub: "_", own: "_ _", fraction: "%", root: "@", leave: "↵" } as const;

export interface Typing { greek: boolean; upper: boolean; face: Face; /** CapsLock 正当语音键用：大小写只看 Shift。 */ foldCaps: boolean }
const OPEN: Readonly<Record<string, readonly [string, string]>> = { "(": ["(", ")"], "[": ["[", "]"], "{": ["\\{", "\\}"] };
const MOVES: Readonly<Record<string, "left" | "right" | "up" | "down">> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };

/** 放进一对圆括号里：代入的时候用（Ctrl+Shift+V）。 */
export const bracketed = (tex: string): string => OPEN["("]!.join(tex);
/** 实体键盘按一下 → 依次做哪些动作。null = 不归公式，原样放行；空的 = 归公式，但没有事可做（这个字符在公式里不能直接写）。 */
export function physical(e: KeyLike, s: FormulaState, on: Typing): Action[] | null {
  if (chord(e)) return null;
  const k = e.key, extend = e.shiftKey, insert = (tex: string): Action[] => [{ type: "insert", tex }];
  if (MOVES[k]) return [{ type: "move", dir: MOVES[k], extend }];
  if (k === "Home" || k === "End") return [{ type: "place", caret: stops(s.tex).at(k === "Home" ? 0 : -1)!, extend }];
  if (k === "Backspace") return [{ type: "backspace" }];
  if (k === "Delete") {
    if (selection(s)) return [{ type: "backspace" }];
    const list = stops(s.tex), next = list[list.findIndex((c) => c.row === s.caret.row && c.at === s.caret.at) + 1];
    return next?.row === s.caret.row ? [{ type: "move", dir: "right" }, { type: "backspace" }] : [];   // 右边是一整块（分数、标）就不动
  }
  if (k === "Enter") return [{ type: "leave" }];
  if ([...k].length !== 1) return null;
  if (isLetterKey(e)) {
    if (e.repeat) return [];   // 按住字母不连打：「只管一个字」用掉之后，接着冒出来的会是另一种字
    const caps = on.foldCaps && e.getModifierState("CapsLock"), upper = on.upper || (caps ? e.shiftKey : k !== k.toLowerCase()), ch = k.toLowerCase();
    const g = on.greek ? GREEK.flat().find((x) => x.key === ch) : undefined;
    return insert(g ? greekTex(g, upper, on.face) : letterTex(on.face, ch, upper));
  }
  switch (k) {
    case " ": return [{ type: "out" }];
    case "^": return script("sup", s);
    case "_": return script("sub", s);
    case "%": return [{ type: "fraction" }];
    case "@": return [{ type: "root" }];
    case "$": return [{ type: "leave" }];   // 打惯 LaTeX 的人用它收尾
    case "(": case "[": case "{": { const [open, close] = OPEN[k]!; return selection(s) ? [{ type: "pair", open, close }] : insert(open); }
    case "}": return insert("\\}");
    case "~": return insert("\\sim");
    case "\\": case "#": case "&": case "\"": case "`": return [];
  }
  return insert(k);
}
