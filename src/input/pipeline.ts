// 输入管线（深模块）：所有「往文本框里打字」的路都从这里过。created 2026-09-29 by Claude Fable 5.1
//   2026-12-24（Claude Code，会话 wxhw-md8）：这里不再认文本框，只认 field.ts 的 Field——文本框、输入框、所见即所得的编辑面各是一份实现。下面说「框」= 一个 Field。
//   user 2026-09-29「加软键盘…可能得收一个深模块。以及一大堆输入上面的问题…不知道是插入的 hook 和 undo 还是没有收成窄接口」。
//   以前这一段住在 app.ts（setupImeOn / imeKeydown / routeSyntheticKey / commitText，按元素逐个挂）；现在：
//     · 入口只有三种：实体键盘（window 捕获阶段的 keydown，任何文本框自动接入，不用逐个登记）、系统层组字 / 系统软键盘（beforeinput / compositionend）、
//       app 自己的键（软键盘 / 候选条 / 退格钮 → press / literal / pick）。
//     · 出口只有一个：Field 的改字（文本框里 = text-edit 的 replaceRange：保 undo 栈、必发 input）。落盘节律 / 排版 / 章节名框都听 input，不再靠调用方事后「记一笔」。
//     · 输入法吃掉的键 = 在 window 捕获阶段就 preventDefault —— 后面的处理器（sheet 的 Esc / Enter、章节名框、全局快捷键）看 defaultPrevented 让路，
//       同「系统输入法组字中 keydown 的 isComposing」一个口径（ui/text-field.ts isCompositionKey 一并认）。
//     · app 自己的键排成一条队（上一个键连同它的上屏都做完，下一个键才开始）：连打「ni 空格 。」顺序不会乱。
//   不管的事：键盘长什么样（soft-keyboard.ts）、候选画在哪（dock.ts）、哪个框能不能改（deps.canEdit）。
import type { NaturalCodeIME, ImeResult } from "../ime.ts";
import { isProgrammaticEdit } from "../text-edit.ts";
import { quotesToStyle } from "../zh-punct.ts";
import { fieldAt, isOwnSyntheticKey, type Field } from "./field.ts";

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

const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn", "FnLock", "NumLock", "ScrollLock", "OS", "Hyper", "Super", "AltGraph"]);

export function createInputPipeline(d: PipelineDeps): InputPipeline {
  const ime = d.ime;
  let lastField: Field | null = null;
  let shiftCleanPress = false;
  let lastRealKeydownAt = 0;   // 系统软键盘路由判据：80 ms 内见过可辨认的 keydown = 实体键盘那条路已经处理过，beforeinput 不再重复路由

  const docs = new Set<Document>([document]);   // 挂着监听的文档：主页面 + 开着的小窗（attachWindow）
  const focused = (): Field | null => {
    for (const doc of docs) if (doc !== document && doc.hasFocus()) return fieldAt(doc.activeElement);   // 小窗有焦点 = 人在小窗里打字
    return fieldAt(document.activeElement);
  };
  function target(): Field | null {
    const a = focused();
    if (a) return a;
    const l = lastField;
    if (!l || !l.el.isConnected || l.el.offsetParent === null) return null;   // 已经不在屏上（sheet 关了 / 侧栏收了 / 换了显示）
    l.focus();
    return focused() === l ? l : null;
  }
  const editable = (f: Field): boolean => f.writable() && d.canEdit(f);

  // ── 两条道（v2.3.32，user 2026-10-04「关键是软键盘不应该被app卡」「我要的是app不拖垮键盘，而不是给app加一大堆瞎优化」→ 选「分两条道」）──
  //   键盘道 = 下面 enqueue 那条队：app 自己的键 → 输入法（worker）→ 画拼音 / 候选（d.onChange）。**从不碰文本框、从不等 app。**
  //   app 道 = textOps：上屏 / 落字 / 退格 / 回车 / 方向键这些「改文本框」的动作，按到达顺序排队，在键盘这一帧画完之后另起一拍一口气做完；
  //     改文本框会发 input → app 对它的反应（量排版、落盘计时、字数…）都在这一拍里，不再夹在两个键中间。worker 算下一个字母的同时主线程才去跑 app 的反应。
  //   顺序与数据：实体键盘 / 系统输入法的路仍同步（浏览器原生插字不能被我们排在后面），进来之前先把 app 道做完；
  //     在键盘以外按下手指、离开页面、落盘 / 换页之前（flushText）也先做完——字不会落进下一页；做的时候再问一次这个框还能不能改。
  //   物理上限：网页的触摸事件都在同一条主线程上，app 自己若跑一个很长的同步任务，键盘的下一帧也只能等它——只有系统键盘是独立进程。
  const textOps: Array<() => void> = [];
  let drainScheduled = false;
  /** 排一个改字；返回的 promise = 它真的做完（或因框不能改而跳过）。软键盘自己不等它；要等结果的调用方（语音退格钮）才等。 */
  function queueText(f: Field, op: () => void): Promise<void> {
    let done!: () => void; const p = new Promise<void>((r) => { done = r; });
    textOps.push(() => { try { if (f.el.isConnected && editable(f)) op(); } finally { done(); } });
    if (!drainScheduled) scheduleDrain();
    return p;
  }
  function scheduleDrain(): void {
    drainScheduled = true;
    let ran = false; const run = (): void => { if (ran) return; ran = true; drainText(); };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => { setTimeout(run, 0); });   // 这一帧（键盘的变化）先画出去
    setTimeout(run, 50);   // 页面在后台时 rAF 不来：兜底
  }
  function drainText(): void {
    drainScheduled = false;
    while (textOps.length) { const op = textOps.shift()!; try { op(); } catch (e) { console.warn("[input] text op failed", e); } }
  }
  const queueApply = (f: Field, r: ImeResult): Promise<void> => (r.type === "commit" ? queueText(f, () => apply(f, r)) : Promise.resolve());

  /** 输入法上屏落字：幽灵拼音（系统层组字残留在框里的裸字母）一并替换。 */
  function apply(f: Field, r: ImeResult): void {
    if (r.type !== "commit") return;
    const ghost = r.consumedBuffer, [start, end] = f.range();
    const from = ghost && start === end && start >= ghost.length && f.slice(start - ghost.length, start) === ghost ? start - ghost.length : start;
    f.replace(from, end, r.text);
    d.onCommit?.();
  }

  // ── 实体键盘 ──
  async function routeHardwareKey(f: Field, e: KeyboardEvent): Promise<void> {
    drainText();   // 软键盘排着的改字先落（实体键盘放行的键由浏览器当场插，不能插到它们前面）
    if (f.masked()) return;
    if (e.key !== "Unidentified" && e.key !== "Process") lastRealKeydownAt = Date.now();
    if (e.key === "Shift") { if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && ime.enabled) shiftCleanPress = true; return; }
    shiftCleanPress = false;
    if (!editable(f)) return;
    // CapsLock 当语音键时（app 设 foldCapsLock）：大小写锁被它翻来翻去，单字母一律折回小写再给输入法——不然拼音全大写进 RIME（2026-09-30）。
    //   e.key 只读 → 代理一层只改 key，方法绑回原事件（preventDefault 要在真事件上生效）。
    let ev = e;
    if (api.foldCapsLock && e.key.length === 1 && e.key >= "A" && e.key <= "Z" && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && e.getModifierState("CapsLock")) {
      const lower = e.key.toLowerCase();
      ev = new Proxy(e, { get: (t, prop) => { if (prop === "key") return lower; if (prop === "getModifierState") return (k: string) => (k === "CapsLock" ? false : t.getModifierState(k)); const v = Reflect.get(t, prop) as unknown; return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(t) : v; } });   // CapsLock 当语音键时它不算「大写锁」（v2.3.33 Caps Lock = 字母直出，这里得说没锁）
    }
    const r = await ime.onKeydown(ev);   // 要吃的键在它第一个 await 之前就 preventDefault（同步生效）
    apply(f, r);
    d.onChange();
  }
  // 整页监听都写成具名函数，统一由文件末尾的 bind() 挂（主窗口一份；小窗开着时 attachWindow 多挂一份）
  const onKeydown = (e: KeyboardEvent): void => {
    if (isOwnSyntheticKey(e)) return;
    const f = fieldAt(e.target);
    d.onActivity?.();
    if (e.key !== "Unidentified" && e.key !== "Process" && !MODIFIER_KEYS.has(e.key)) d.onKeydown?.(f, e);
    if (f) void routeHardwareKey(f, e);
  };
  const onKeyup = (e: KeyboardEvent): void => {
    if (e.key !== "Shift" || !shiftCleanPress) return;
    shiftCleanPress = false;
    const f = fieldAt(e.target);
    if (!f || f.masked()) return;
    void ime.toggleAsciiMode().then((r) => { apply(f, r); d.onChange(); });
  };
  const onBlur = (): void => { shiftCleanPress = false; };
  const onFocusin = (e: FocusEvent): void => { const f = fieldAt(e.target); if (f) lastField = f; shiftCleanPress = false; };

  // ── 系统层组字 / 系统软键盘（逃生开关「改用系统输入法」关着、但系统仍插手的平台：Quest / 安卓把实体键盘的字母也过一遍系统输入法）──
  //   纯 ASCII 组字 = 系统替我们攒的拼音 → 结束时删掉系统留下的裸字母、逐字喂给内置输入法；含非 ASCII（系统输入法已出汉字）→ 原样保留。
  //   insertCompositionText 不可 preventDefault，只能事后处理。不撤字（撤字 = 「无法输入」，user 2026-09-04 Quest 回归）。
  // ── 系统输入法（「改用系统输入法」开着 = ime.enabled 关）打的引号跟设置走（v2.3.57，user 2026-10-23「做，跟设置走」；规则 = zh-punct quotesToStyle；总开关 = api.autoTidy，v2.3.58）──
  //   能拦的（insertText：系统键盘直出的标点）在 beforeinput 里换好再落 → 撤销一步；组字上屏的拦不住 → compositionend 之后把刚上屏那一段换掉（撤销多一步）。组字途中一律不碰。
  const QUOTE_RE = /[“”‘’「」『』]/;
  const charBefore = (f: Field, at: number): string => [...f.slice(Math.max(0, at - 2), at)].pop() ?? "";
  const systemQuotes = (f: Field): boolean => api.autoTidy && !ime.enabled && !isProgrammaticEdit() && !f.masked() && editable(f);
  const onCompositionEnd = (event: Event): void => {
    const f = fieldAt(event.target), data = (event as CompositionEvent).data ?? "";
    if (f && systemQuotes(f)) {
      if (QUOTE_RE.test(data)) f.composed(data, (from, to) => {
        const out = quotesToStyle(data, charBefore(f, from));
        if (out !== data) { f.replace(from, to, out); d.onChange(); }
      });
      return;
    }
    if (!f || !ime.enabled || isProgrammaticEdit() || f.masked() || !/^[a-zA-Z0-9;]+$/.test(data)) return;
    f.composed(data, (from, to) => {
      f.replace(from, to, "");
      for (const ch of data) void press(ch.toLowerCase());
    });
  };
  const onBeforeInput = (event: Event): void => {
    if (!isProgrammaticEdit()) drainText();   // 系统层插字之前，软键盘排着的改字先落（自己落字时发的 beforeinput 不算）
    const f = fieldAt(event.target);
    const ie = event as InputEvent;
    if (f && systemQuotes(f)) {
      if (ie.inputType !== "insertText" || ie.isComposing || !ie.data || !QUOTE_RE.test(ie.data)) return;
      const [s, e] = f.range(), out = quotesToStyle(ie.data, charBefore(f, s));
      if (out !== ie.data) { event.preventDefault(); f.replace(s, e, out); d.onChange(); }
      return;
    }
    if (!f || !ime.enabled || isProgrammaticEdit() || f.masked()) return;   // 自己落的字别再路由一遍
    if (Date.now() - lastRealKeydownAt < 80) {   // 实体键盘：keydown 已路由；这里只挡组字中的裸字符
      if (!ime.isComposing()) return;
      if (ie.inputType !== "insertText" || !ie.data) return;
      if (/^[a-z0-9 ]$/i.test(ie.data)) event.preventDefault();
      return;
    }
    // 系统软键盘（没有可辨认的 keydown）：把 insertText / 删除 / 换行翻成按键问输入法；它要 → 拦下浏览器的插入
    let key: string | null = null;
    if (ie.inputType === "insertText" && ie.data && ie.data.length === 1) key = ie.data;
    else if (ie.inputType === "deleteContentBackward") key = "Backspace";
    else if (ie.inputType === "insertLineBreak" || ie.inputType === "insertParagraph") key = "Enter";
    if (!key || !editable(f)) return;
    const fake = new KeyboardEvent("keydown", { key, cancelable: true });
    const pending = ime.onKeydown(fake);
    if (!fake.defaultPrevented) return;   // 输入法放行 → 浏览器照常插入
    event.preventDefault();
    void pending.then((r) => { apply(f, r); d.onChange(); });
  };

  // ── app 自己的键（软键盘 / 候选条 / 退格钮）：一条队 ──
  let chain: Promise<void> = Promise.resolve();
  function enqueue(fn: (f: Field) => Promise<void> | void): Promise<void> {
    const run = async (): Promise<void> => {
      const f = target();
      if (!f || !editable(f)) return;
      d.onActivity?.();
      try { await fn(f); } finally { d.onChange(); }
    };
    const p = chain.then(run, run);
    chain = p.catch((e) => { console.warn("[input] key failed", e); });
    return chain;
  }
  const usesIme = (f: Field): boolean => ime.enabled && !f.masked();
  function defaultAction(f: Field, key: string): void {
    if (key === "Backspace") f.backspace();
    else if (key === "Enter") f.enter();
    else if (key === "Tab") f.indent();
    else if (key === "Shift+Tab") f.outdent();
    else if (key === "ArrowLeft") f.move(-1);
    else if (key === "ArrowRight") f.move(1);
    else if (key === "ArrowUp") f.line(-1);
    else if (key === "ArrowDown") f.line(1);
    else if ([...key].length === 1) f.insert(key);
  }
  // 返回的 promise = 这个键连同它的改字都做完（键盘道本身不等它：下一个键照常进输入法）
  function press(key: string): Promise<void> {
    let done: Promise<void> = Promise.resolve();
    return enqueue(async (f) => {
      if (usesIme(f)) {
        const back = key === "Shift+Tab", fake = new KeyboardEvent("keydown", { key: back ? "Tab" : key, shiftKey: back, cancelable: true });
        const pending = ime.onKeydown(fake);
        if (fake.defaultPrevented) { done = queueApply(f, await pending); return; }
      }
      done = queueText(f, () => defaultAction(f, key));
    }).then(() => done);
  }
  function literal(text: string): Promise<void> {
    let done: Promise<void> = Promise.resolve();
    return enqueue(async (f) => {
      if (usesIme(f) && ime.isComposing()) void queueApply(f, await ime.commitFirst());
      done = queueText(f, () => f.insert(text));
    }).then(() => done);
  }
  function edit(op: (f: Field) => void): Promise<void> {
    let done: Promise<void> = Promise.resolve();
    return enqueue((f) => { done = queueText(f, () => op(f)); }).then(() => done);
  }
  function pick(index: number): Promise<void> {
    let done: Promise<void> = Promise.resolve();
    return enqueue(async (f) => { if (usesIme(f)) done = queueApply(f, index < 0 ? await ime.commitFirst() : await ime.choose(index)); }).then(() => done);
  }
  function page(prev: boolean): Promise<void> {
    return enqueue(async (f) => { if (usesIme(f)) await ime.turnPage(prev); });
  }
  function toggleMode(): Promise<void> {
    const run = async (): Promise<void> => {
      const f = target();
      const r = await ime.toggleAsciiMode();
      if (f && editable(f) && !f.masked()) done = queueApply(f, r);
      d.onChange();
    };
    let done: Promise<void> = Promise.resolve();
    const p = chain.then(run, run);
    chain = p.catch((e) => { console.warn("[input] mode toggle failed", e); });
    return chain.then(() => done);
  }
  // 在键盘以外按下手指 / 离开页面：先把排着的改字落掉（手指可能正要去点下一页、另一个框）
  const onPointerdown = (e: PointerEvent): void => { if (textOps.length && !((e.target as Element | null)?.closest?.("[data-ime-ui]"))) drainText(); };   // 不用 instanceof：小窗里的元素是另一个 realm 的
  /** 整页监听挂到一个窗口上；返回解绑。主窗口一份（下面），小窗一份（attachWindow，v2.3.60）。离开页面的落字（pagehide / visibilitychange）只认主窗口：代码都在主页面里跑。 */
  function bind(win: Window): () => void {
    const doc = win.document;
    const subs: Array<[EventTarget, string, EventListener, boolean]> = [
      [win, "keydown", onKeydown as EventListener, true], [win, "keyup", onKeyup as EventListener, true], [win, "blur", onBlur, false],
      [doc, "focusin", onFocusin as EventListener, false], [win, "compositionend", onCompositionEnd, true], [win, "beforeinput", onBeforeInput, true],
      [doc, "pointerdown", onPointerdown as EventListener, true],
    ];
    for (const [t, type, fn, cap] of subs) t.addEventListener(type, fn, cap);
    docs.add(doc);
    return () => { for (const [t, type, fn, cap] of subs) t.removeEventListener(type, fn, cap); if (doc !== document) docs.delete(doc); };
  }
  bind(window);
  window.addEventListener("pagehide", drainText);
  document.addEventListener("visibilitychange", drainText);
  const api = { target, focused, press, literal, edit, pick, page, toggleMode, routeHardwareKey, settled: () => chain.then(drainText), flushText: drainText, attachWindow: bind, /** CapsLock 是语音键时开：实体键盘单字母折回小写（见 routeHardwareKey）。 */ foldCapsLock: false, autoTidy: true };
  return api;
}
