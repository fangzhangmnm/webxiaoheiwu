// in-app 模态原语：busy 遮罩 / 确认 / 输入 / 多选 / sync gate。守家规「禁系统 alert/prompt/confirm」（Quest 沉浸态弹不出）。
// created 2026-09-03 by Claude Fable 5.1（WeebPaint sheets.ts + fullscreen-busy.ts 塌成一个文件；纯 DOM，自持元素引用）。
//
// busy/sheet 互斥护栏（WeebPaint 2026-06-12 死锁修复）：busy 遮罩盖住输入框 → await 永不 resolve。
//   → 交互输入必须在 withBusy 之外；这里对 confirm/input/choice **响亮 throw**。gate 不受此限（自带 spinner，与 busy 协同）。

import { createGateFaces, type Face, type GateFaces } from "./gate-faces.ts";
import { isCompositionKey } from "./ui/text-field.ts";   // v2.1.13：系统输入法合成态守卫（窄接口）
import { APP_ID } from "./config.ts";   // 密码管理器的账号键默认值（口令态 sheetUser.value）

const $ = (id: string) => document.getElementById(id) as HTMLElement;

// ── busy 遮罩（可重入 ref-count；store 深模块内部也会嵌套调 busy）──
let _busyDepth = 0;
export function showBusy(label: string, hint = ""): void {
  $("busyOverlay").classList.remove("hidden");
  $("busyOverlayText").textContent = label;
  $("busyOverlayHint").textContent = hint;
}
export function hideBusy(): void { $("busyOverlay").classList.add("hidden"); }
export function isBusyActive(): boolean { return !$("busyOverlay").classList.contains("hidden"); }
export async function withBusy<T>(label: string, fn: () => Promise<T> | T, hint = ""): Promise<T> {
  _busyDepth++;
  showBusy(label, hint);
  try { return await fn(); }
  finally { _busyDepth--; if (_busyDepth <= 0) { _busyDepth = 0; hideBusy(); } }
}

function _assertNotBusy(what: string): void {
  if (isBusyActive()) throw new Error(`sheet "${what}" opened while busy overlay is active (would deadlock) — move the interaction outside withBusy`);
}

// ── 通用 sheet（#sheet：title / message / input / choices / confirm / cancel）──
const g = {
  sheet: () => $("sheet"),      // 全屏容器（.crypto-modal 自带 dim 背景）；点容器空白处 = 取消
  card: () => $("sheetCard") as HTMLFormElement,   // 真 <form>（2026-10-21）：submit 事件 = 确定；永不真提交（initSheets 里 preventDefault）
  user: () => $("sheetUser") as HTMLInputElement,   // 密码管理器的账号键（sr-only、只读）；只在口令态有值
  title: () => $("sheetTitle"),
  message: () => $("sheetMessage"),
  input: () => $("sheetInput") as HTMLInputElement,
  input2: () => $("sheetInput2") as HTMLInputElement,
  error: () => $("sheetError"),
  extra: () => $("sheetExtra"),
  choices: () => $("sheetChoices"),
  pick: () => $("sheetPick") as HTMLUListElement,
  check: () => $("sheetCheck"),
  checkInput: () => $("sheetCheckInput") as HTMLInputElement,
  checkLabel: () => $("sheetCheckLabel"),
  confirm: () => $("sheetConfirm") as HTMLButtonElement,
  cancel: () => $("sheetCancel") as HTMLButtonElement,
};
let _open: (() => void) | null = null;   // 当前 sheet 的 cancel 路径（backdrop / Escape 用）
let _submit: (() => void) | null = null;   // 当前输入 sheet 的确定路径（form submit 事件用；别的 sheet 为 null = 只拦默认提交）

let _beforeModal: (() => void) | null = null;
/** 弹面之前先做的事（v2.3.60：小窗开着 → 先把纸收回大窗；面只画在主页面上，人在小窗里看不见）。sheet 和冲突锁屏面都走它。 */
export function setBeforeModal(fn: (() => void) | null): void { _beforeModal = fn; }
function _show(): void { _beforeModal?.(); g.sheet().classList.remove("hidden"); }
/** 有 sheet 开着（别的流程想弹面前先看一眼，别盖住冲突面）。 */
export function isSheetOpen(): boolean { return !g.sheet().classList.contains("hidden"); }
function _hide(): void {
  g.sheet().classList.add("hidden");
  if (document.activeElement instanceof HTMLElement && g.sheet().contains(document.activeElement)) document.activeElement.blur();
  _open = null;
}
function _reset(): void {
  g.message().classList.add("hidden"); g.message().classList.remove("warning");
  g.input().classList.add("hidden"); g.input2().classList.add("hidden");
  g.error().classList.add("hidden"); g.error().textContent = "";
  g.extra().classList.add("hidden"); g.extra().replaceChildren();
  g.choices().classList.add("hidden"); g.choices().innerHTML = "";
  g.pick().classList.add("hidden"); g.pick().innerHTML = "";
  g.check().classList.add("hidden"); g.checkInput().checked = false;
  g.confirm().classList.remove("hidden", "danger"); g.cancel().classList.remove("hidden");
  g.input().value = ""; g.input2().value = ""; g.user().value = "";
  g.input().type = "text"; g.input().autocomplete = "off"; g.input().name = ""; g.input2().type = "text"; g.input2().autocomplete = "off"; g.input2().name = "";
}
export function initSheets(labels: { ok: string; cancel: string }): void {
  g.confirm().textContent = labels.ok;
  g.cancel().textContent = labels.cancel;
  g.sheet().addEventListener("click", (e) => { if (e.target === g.sheet()) _open?.(); });
  g.card().addEventListener("submit", (e) => { e.preventDefault(); _submit?.(); });   // 真表单：确定钮 type=submit / Enter → 这里；永不导航
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && _open && !e.defaultPrevented) { e.preventDefault(); _open(); }
  }, true);
}

export interface ConfirmOpts { danger?: boolean; okLabel?: string; cancelLabel?: string; warning?: boolean; /** 一个勾（2.1「保留高清」）：结果经 openConfirmSheetEx 拿。 */ checkbox?: { label: string; checked?: boolean } }
export function openConfirmSheet(title: string, message: string, opts: ConfirmOpts = {}): Promise<boolean> {
  return openConfirmSheetEx(title, message, opts).then((r) => r.ok);
}
/** confirm + 可选一个复选框；返回 { ok, checked }。 */
export function openConfirmSheetEx(title: string, message: string, opts: ConfirmOpts = {}): Promise<{ ok: boolean; checked: boolean }> {
  _assertNotBusy("confirm");
  return new Promise((resolve) => {
    _reset();
    g.title().textContent = title;
    g.message().textContent = message; g.message().classList.remove("hidden");
    g.message().classList.toggle("warning", !!opts.warning);
    const okDefault = g.confirm().textContent, cancelDefault = g.cancel().textContent;
    if (opts.okLabel) g.confirm().textContent = opts.okLabel;
    if (opts.cancelLabel) g.cancel().textContent = opts.cancelLabel;
    g.confirm().classList.toggle("danger", !!opts.danger);
    if (opts.checkbox) { g.checkLabel().textContent = opts.checkbox.label; g.checkInput().checked = !!opts.checkbox.checked; g.check().classList.remove("hidden"); }
    const done = (v: boolean) => {
      const checked = g.checkInput().checked;
      g.confirm().removeEventListener("click", onOk); g.cancel().removeEventListener("click", onCancel);
      g.confirm().textContent = okDefault; g.cancel().textContent = cancelDefault;
      _hide(); resolve({ ok: v, checked });
    };
    const onOk = () => done(true), onCancel = () => done(false);
    g.confirm().addEventListener("click", onOk); g.cancel().addEventListener("click", onCancel);
    _open = onCancel;
    _show();
    setTimeout(() => g.confirm().focus(), 0);
  });
}

export interface InputOpts {
  message?: string; placeholder?: string; password?: boolean; defaultValue?: string; okLabel?: string;
  /** 口令态细分：设密码 / 换密码 = new-password（密码管理器问「要更新吗」）；解锁 = current-password（默认）。 */
  newPassword?: boolean;
  /** 密码管理器的账号键（sheetUser.value）；默认 app 名——一个账号一个口令。 */
  account?: string;
  /** 密码二次确认（首次设密码）。 */
  confirmField?: boolean;
  /** 同步校验：返回错误文案则不关 sheet（显示在 #sheetError）。 */
  validate?: (value: string, second: string) => string | null;
  /** 初始错误提示（上一轮密码错时重开）。 */
  error?: string;
  /** 副按钮（2.1 加页 sheet 的「从图片…」）：点了 resolve INPUT_SECONDARY。 */
  secondary?: { label: string };
  /** 一个勾（v2.1.11 新建书「加密」）：勾态经 openInputSheetEx 的结果拿；openInputSheet 只返字串。 */
  checkbox?: { label: string; checked?: boolean };
  /** 输入框底下挂一行调用方自己的控件（建页的日期）。它只改输入框里的字；signal 在 sheet 收起时触发，用来解绑。 */
  below?: (input: HTMLInputElement, signal: AbortSignal) => HTMLElement;
}
/** openInputSheet 的副按钮结果哨兵（不会和用户输入撞：含 NUL）。 */
export const INPUT_SECONDARY = "\u0000secondary";
/** 输入 sheet → string | null（取消）。口令态 = 真 type=password + autocomplete=current-password（newPassword → new-password）+ 账号键 sheetUser，
 *  让浏览器密码管理器能记能填（2026-10-21 user「口令面板改成真表单让 Edge 密码管理器记住 做，全家做」；之前用 -webkit-text-security 躲记密码弹窗，撤）。 */
export function openInputSheet(title: string, opts: InputOpts = {}): Promise<string | null> { return openInputSheetEx(title, opts).then((r) => (r ? r.value : null)); }
/** 输入 sheet 带勾态 → { value, checked } | null（取消）；副按钮 → value = INPUT_SECONDARY。 */
export function openInputSheetEx(title: string, opts: InputOpts = {}): Promise<{ value: string; checked: boolean } | null> {
  _assertNotBusy("input");
  return new Promise((resolve) => {
    _reset();
    g.title().textContent = title;
    if (opts.message) { g.message().textContent = opts.message; g.message().classList.remove("hidden"); }
    const inp = g.input(), inp2 = g.input2();
    inp.classList.remove("hidden");
    inp.placeholder = opts.placeholder ?? ""; inp.value = opts.defaultValue ?? "";
    if (opts.password) {   // 真口令框（_reset 已把两框复位成 text / off）
      inp.type = "password"; inp.autocomplete = opts.newPassword || opts.confirmField ? "new-password" : "current-password"; inp.name = inp.autocomplete;
      inp2.type = "password"; inp2.autocomplete = "new-password"; inp2.name = "confirm-password";
      g.user().value = opts.account ?? APP_ID;
    }
    if (opts.confirmField) inp2.classList.remove("hidden");
    if (opts.error) { g.error().textContent = opts.error; g.error().classList.remove("hidden"); }
    const okDefault = g.confirm().textContent;
    if (opts.okLabel) g.confirm().textContent = opts.okLabel;
    let secondaryBtn: HTMLButtonElement | null = null;
    if (opts.secondary) {
      secondaryBtn = document.createElement("button"); secondaryBtn.type = "button"; secondaryBtn.className = "sheet-choice"; secondaryBtn.id = "sheetSecondary"; secondaryBtn.textContent = opts.secondary.label;
      g.choices().appendChild(secondaryBtn); g.choices().classList.remove("hidden");
    }
    if (opts.checkbox) { g.checkLabel().textContent = opts.checkbox.label; g.checkInput().checked = !!opts.checkbox.checked; g.check().classList.remove("hidden"); }
    const closing = new AbortController();
    if (opts.below) { g.extra().append(opts.below(inp, closing.signal)); g.extra().classList.remove("hidden"); }
    const cleanup = () => {
      _submit = null; closing.abort(); g.cancel().removeEventListener("click", onCancel);
      inp.removeEventListener("keydown", onKey); inp2.removeEventListener("keydown", onKey);
      g.confirm().textContent = okDefault;
      inp.value = ""; inp2.value = "";
    };
    if (secondaryBtn) secondaryBtn.addEventListener("click", () => { const checked = g.checkInput().checked; cleanup(); _hide(); resolve({ value: INPUT_SECONDARY, checked }); });
    const onOk = () => {
      const err = opts.validate?.(inp.value, inp2.value) ?? null;
      if (err) { g.error().textContent = err; g.error().classList.remove("hidden"); return; }
      const v = inp.value, checked = g.checkInput().checked; cleanup(); _hide(); resolve({ value: v, checked });
    };
    const onCancel = () => { cleanup(); _hide(); resolve(null); };
    const onKey = (e: KeyboardEvent) => {
      if (isCompositionKey(e)) return;   // 系统输入法组字中的 Enter = 上屏、Esc = 取消组字，不是确认 / 取消（v2.1.13：以前拿半截拼音当名字 / 密码确认）
      if (e.key === "Enter") { e.preventDefault(); if (opts.confirmField && e.target === inp) inp2.focus(); else if (typeof g.card().requestSubmit === "function") g.card().requestSubmit(); else onOk(); }   // 走 submit 事件：密码管理器认「提交了」
      else if (e.key === "Escape") { e.preventDefault(); onCancel(); }
    };
    _submit = onOk; g.cancel().addEventListener("click", onCancel);   // 确定钮 type=submit → form submit → _submit
    inp.addEventListener("keydown", onKey); inp2.addEventListener("keydown", onKey);
    _open = onCancel;
    _show();
    setTimeout(() => { inp.focus(); inp.select(); }, 0);
  });
}

/** onPick（2026-09-09，对账 WeebPaint sheets）：在按钮 click 监听器里**同步**调——iOS 的 redirect 登录起跳 必须在手势同步栈起跳，resolve 之后的微任务续体会丢手势。 */
export interface Choice<T> { label: string; value: T; primary?: boolean; danger?: boolean; onPick?: () => void }
export function openChoiceSheet<T>(title: string, message: string, choices: Choice<T>[]): Promise<T | null> {
  _assertNotBusy("choice");
  return new Promise((resolve) => {
    _reset();
    g.title().textContent = title;
    if (message) { g.message().textContent = message; g.message().classList.remove("hidden"); }
    const box = g.choices(); box.classList.remove("hidden");
    g.confirm().classList.add("hidden");
    const onCancel = () => { g.cancel().removeEventListener("click", onCancel); _hide(); resolve(null); };
    for (const c of choices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sheet-choice" + (c.primary ? " primary" : "") + (c.danger ? " danger" : "");
      btn.textContent = c.label;
      btn.addEventListener("click", () => { g.cancel().removeEventListener("click", onCancel); _hide(); c.onPick?.(); resolve(c.value); });
      box.appendChild(btn);
    }
    g.cancel().addEventListener("click", onCancel);
    _open = onCancel;
    _show();
  });
}

/** 「范围 + 动作」sheet（created 2026-10-01 by Claude Fable 5.1；user「长图的选项帮我精简一下…页 支 本 字 图 pdf」）：
 *  一条段选（scopes，只有一项就不画）+ 一行小字（note(scope)，范围一换就重算）+ 一排动作钮（choices(scope)）。
 *  范围 × 动作是两条正交的轴：m + n 个控件，不是 m × n 个钮，也不用两层 sheet。取消 / Esc / 点空白 = null。 */
/** 第二条段选（可选）：一个和范围无关的小选项（导出的行宽）。带一个行首小标签；一点就 onChange（要记住的话调用方在这里记）。 */
export interface SegRow<X> { label: string; options: { label: string; value: X }[]; initial: X; onChange?: (value: X) => void }
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- 每条段选的值类型各不相同，结果经各自的 onChange 交出去
export interface ScopedChoiceOpts<S, T> { scopes: { label: string; value: S }[]; initial: S; extras?: SegRow<any>[]; note: (scope: S) => string; choices: (scope: S) => Choice<T>[]; /** 一颗跟范围走的小钮（选项行下面、动作钮上面）；点了和动作钮一样收 sheet、返回它的 value。null = 这个范围没有。 */ aux?: (scope: S) => Choice<T> | null; /** 一个勾（改了就 onChange，要记的话调用方自己记）。 */ check?: { label: string; checked: boolean; onChange: (checked: boolean) => void } }
export function openScopedChoiceSheet<S, T>(title: string, opts: ScopedChoiceOpts<S, T>): Promise<{ scope: S; value: T } | null> {
  _assertNotBusy("scoped-choice");
  return new Promise((resolve) => {
    _reset();
    g.title().textContent = title;
    const box = g.choices(); box.classList.remove("hidden");
    g.confirm().classList.add("hidden");
    let scope = opts.initial;
    const onCancel = () => { g.cancel().removeEventListener("click", onCancel); _hide(); resolve(null); };
    const seg = document.createElement("div"); seg.className = "sheet-seg"; seg.setAttribute("role", "radiogroup");
    const note = document.createElement("p"); note.className = "sheet-seg-note";
    const row = document.createElement("div"); row.className = "sheet-choice-row";
    const auxBtn = document.createElement("button"); auxBtn.type = "button"; auxBtn.className = "sheet-aux hidden";
    const render = (): void => {
      Array.from(seg.children).forEach((b, i) => b.setAttribute("aria-checked", String(opts.scopes[i]!.value === scope)));
      note.textContent = opts.note(scope);
      const ax = opts.aux?.(scope) ?? null;
      auxBtn.classList.toggle("hidden", !ax); auxBtn.textContent = ax?.label ?? "";
      auxBtn.onclick = ax ? () => { g.cancel().removeEventListener("click", onCancel); _hide(); ax.onPick?.(); resolve({ scope, value: ax.value }); } : null;
      row.replaceChildren();
      for (const c of opts.choices(scope)) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sheet-choice" + (c.primary ? " primary" : "") + (c.danger ? " danger" : "");
        btn.textContent = c.label;
        btn.addEventListener("click", () => { g.cancel().removeEventListener("click", onCancel); _hide(); c.onPick?.(); resolve({ scope, value: c.value }); });
        row.appendChild(btn);
      }
    };
    for (const s of opts.scopes) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "sheet-seg-btn"; b.setAttribute("role", "radio"); b.textContent = s.label;
      b.addEventListener("click", () => { scope = s.value; render(); });
      seg.appendChild(b);
    }
    if (opts.scopes.length > 1) box.appendChild(seg);
    for (const ex of opts.extras ?? []) {
      let extra: unknown = ex.initial;
      const line = document.createElement("div"); line.className = "sheet-seg-line";
      const lab = document.createElement("span"); lab.className = "sheet-seg-label"; lab.textContent = ex.label;
      const seg2 = document.createElement("div"); seg2.className = "sheet-seg"; seg2.setAttribute("role", "radiogroup"); seg2.setAttribute("aria-label", ex.label);
      const mark = (): void => Array.from(seg2.children).forEach((b, i) => b.setAttribute("aria-checked", String(ex.options[i]!.value === extra)));
      for (const o of ex.options) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "sheet-seg-btn"; b.setAttribute("role", "radio"); b.textContent = o.label;
        b.addEventListener("click", () => { extra = o.value; mark(); ex.onChange?.(o.value); render(); });
        seg2.appendChild(b);
      }
      mark(); line.append(lab, seg2); box.appendChild(line);
    }
    box.append(auxBtn);
    if (opts.check) {
      const ck = opts.check, lab = document.createElement("label"), inp = document.createElement("input"), sp = document.createElement("span");
      lab.className = "sheet-check sheet-check-inline"; inp.type = "checkbox"; inp.checked = ck.checked; sp.textContent = ck.label;
      inp.addEventListener("change", () => ck.onChange(inp.checked));
      lab.append(inp, sp); box.appendChild(lab);
    }
    box.append(note, row);
    render();
    g.cancel().addEventListener("click", onCancel);
    _open = onCancel;
    _show();
  });
}

/** 通用「搜索 + 选一项」sheet（user 2026-09-10「点之后弹一个对话框，搜索，下拉，选中，就 reparent 了」「通用件同意」「不用原生 select」；created 2026-09-10 by Claude Fable 5.1）。
 *  首用 = 挪到…（app.ts movePageFlow）；「链接到已有页」「移到夹」之类以后同一个件。列表自绘（iOS 原生 select 是滚轮、Quest 更糟）。
 *  rows 由 search(q) **同步**给（q 空 = 默认列表，调用方决定给什么）；点行 = 选中 → 列表下方出现该行的动作钮（actions(row)，按行算：固定行可以只有一个动作）。
 *  键盘：Enter 没选中 = 选第一行、已选中 = 主动作（primary，没有就第一个）；↑↓ 换行；Esc / 取消 / 点空白 = null。 */
export interface PickRow<T> { value: T; label: string; icon?: string; /** 名字后面的小字（书里的页 = 它的路径）。 */ hint?: string }
export interface PickAction<A extends string> { id: A; label: string; primary?: boolean }
export interface PickOpts<T, A extends string> {
  message?: string; placeholder?: string; emptyText: string;
  search: (q: string) => PickRow<T>[];
  actions: (row: PickRow<T>) => PickAction<A>[];
}
export function openPickSheet<T, A extends string>(title: string, opts: PickOpts<T, A>): Promise<{ value: T; action: A } | null> {
  _assertNotBusy("pick");
  return new Promise((resolve) => {
    _reset();
    g.title().textContent = title;
    if (opts.message) { g.message().textContent = opts.message; g.message().classList.remove("hidden"); }
    const inp = g.input(), list = g.pick(), box = g.choices();
    inp.classList.remove("hidden"); inp.type = "text"; inp.autocomplete = "off"; inp.placeholder = opts.placeholder ?? ""; inp.value = "";
    list.classList.remove("hidden"); box.classList.remove("hidden");
    g.confirm().classList.add("hidden");
    let rows: PickRow<T>[] = []; let sel = -1; let done = false;
    const finish = (r: { value: T; action: A } | null) => { if (done) return; done = true; cleanup(); _hide(); resolve(r); };
    const renderActions = () => {
      box.innerHTML = "";
      const row = rows[sel]; if (!row) return;
      for (const a of opts.actions(row)) {
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "sheet-choice" + (a.primary ? " primary" : ""); btn.dataset.action = a.id; btn.textContent = a.label;
        btn.addEventListener("click", () => finish({ value: row.value, action: a.id }));
        box.appendChild(btn);
      }
    };
    const select = (i: number) => {
      sel = i;
      const items = list.querySelectorAll("li[role=option]");
      items.forEach((li, k) => li.setAttribute("aria-selected", k === sel ? "true" : "false"));
      items[sel]?.scrollIntoView({ block: "nearest" });
      renderActions();
    };
    const renderRows = () => {
      rows = opts.search(inp.value.trim()); sel = -1; list.innerHTML = ""; box.innerHTML = "";
      if (!rows.length) { const li = document.createElement("li"); li.className = "empty"; li.textContent = opts.emptyText; list.appendChild(li); return; }
      rows.forEach((r, i) => {
        const li = document.createElement("li"); li.setAttribute("role", "option"); li.setAttribute("aria-selected", "false");
        const btn = document.createElement("button"); btn.type = "button";
        if (r.icon) btn.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#${r.icon}"/></svg>`;
        const span = document.createElement("span"); span.textContent = r.label; btn.appendChild(span);
        if (r.hint) { const h = document.createElement("small"); h.className = "pick-hint"; h.textContent = r.hint; btn.appendChild(h); }
        btn.addEventListener("click", () => select(i));
        li.appendChild(btn); list.appendChild(li);
      });
    };
    const onKey = (e: KeyboardEvent) => {
      if (isCompositionKey(e)) return;   // 组字中的 Enter / Esc / 方向键归输入法（v2.1.13）
      if (e.key === "Enter") {
        e.preventDefault(); if (!rows.length) return;
        if (sel < 0) { select(0); return; }
        const acts = opts.actions(rows[sel]!); const pick = acts.find((x) => x.primary) ?? acts[0];
        if (pick) finish({ value: rows[sel]!.value, action: pick.id });
      }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (rows.length) select(Math.min(rows.length - 1, sel + 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (rows.length) select(Math.max(0, sel - 1)); }
      else if (e.key === "Escape") { e.preventDefault(); finish(null); }
    };
    const onInput = () => renderRows();
    const onCancel = () => finish(null);
    const cleanup = () => { g.cancel().removeEventListener("click", onCancel); inp.removeEventListener("keydown", onKey); inp.removeEventListener("input", onInput); inp.value = ""; };
    g.cancel().addEventListener("click", onCancel); inp.addEventListener("keydown", onKey); inp.addEventListener("input", onInput);
    renderRows();
    _open = onCancel;
    _show();
    setTimeout(() => inp.focus(), 0);
  });
}

// ── sync gate（#gateSheet：锁屏 + 有限选项；冲突必 surface、不可 dismiss；允许穿透 busy）──
//   v3.0.21（统筹 Claude Fable 5.2 重审裁定四，代码 Claude Opus 5.5）：谁露着、谁排队归 gate-faces.ts（纯逻辑，性质测试守着）。
//   问人的面（没有转圈）一个都不丢、先来先答；转圈的面（showSpinner）有问人的面时不出来、被问人的面顶掉时结果 = null。
//   以前后叫的直接盖掉先叫的、先叫的 promise 永远悬着 = 库那条推送一直占着那一篇的写队，之后的保存全卡住。
interface GateAction<T> { label: string; value: T; primary?: boolean }
interface GateOpts<T> { title: string; message: string; note?: string; showSpinner?: boolean; actions: GateAction<T>[] }
let _gateFocusBack: HTMLElement | null = null;
let _lastFaceId = 0;
function renderGateFace(face: Face<GateOpts<unknown>>): void {
  const { title, message, note, showSpinner, actions } = face.opts;
  _beforeModal?.();   // 小窗开着 → 先收回（冲突面必须被人看见）
  // 冲突面是不可 dismiss 的锁屏：焦点还留在正文里的话，键盘会隔着遮罩继续往里打字（推云是 30 s 心跳，弹出来时常常正在打字）——先把焦点拿走，关了再还（2026-09-29）。
  const a = document.activeElement;
  if (a instanceof HTMLElement && a !== document.body && !$("gateSheet").contains(a)) { _gateFocusBack = a; a.blur(); }
  $("gateTitle").textContent = title;
  $("gateMessage").textContent = message;
  $("gateNote").textContent = note ?? ""; $("gateNote").classList.toggle("hidden", !note);
  $("gateSpinner").classList.toggle("hidden", !showSpinner);
  const box = $("gateActions"); box.innerHTML = "";
  for (const act of actions) {
    const btn = document.createElement("button");
    btn.type = "button"; btn.textContent = act.label; if (act.primary) btn.classList.add("primary");
    btn.addEventListener("click", () => { _faces.answer(face.id, act.value); });   // 只认这一张：它已经不露着（迟到的点击）= 什么都不做
    box.appendChild(btn);
  }
  $("gateSheet").classList.remove("hidden");
}
function hideGateFace(): void {
  $("gateSheet").classList.add("hidden");
  const back = _gateFocusBack; _gateFocusBack = null;
  if (back && back.isConnected && (document.activeElement === document.body || document.activeElement == null)) { try { back.focus({ preventScroll: true }); } catch { /* ignore */ } }
}
const _faces: GateFaces<GateOpts<unknown>> = createGateFaces<GateOpts<unknown>>({ show: renderGateFace, hide: hideGateFace });
/** 锁屏位上现在露着的那张的号（没有 = 0）。拿来比「上面还是不是我那张」。 */
export function gateGeneration(): number { return _faces.current()?.id ?? 0; }
/** 刚才那一次 lockSyncGate 叫出来的那张的号（它可能露着、在排队，或者已经结束）。叫完立刻读它 = 记下「我那张」。 */
export function lastGateFaceId(): number { return _lastFaceId; }
export function gateIsUp(): boolean { return !$("gateSheet").classList.contains("hidden"); }
/** v3.0.21（施工单第 6 条，Claude Opus 5.5）：现在有没有一个框在等人回答——普通对话框开着，或者锁屏位上露着的是问人的那种（不是转圈的罩）。
 *  规矩：等人回答的框亮着时，别的框不许盖在它上面；后来的排队（等它关了再出来），不许把它自动关掉（那等于替人回答）。 */
export function awaitingAnswerUp(): boolean { return isSheetOpen() || _faces.current()?.kind === "ask" || _faces.queued() > 0; }
/** 叫一张锁屏面。没有转圈（showSpinner）= 问人的面：排队、先来先答；转圈的：有问人的面就不出来。
 *  结果 = 人点的值；转圈的被顶掉 / 不出来、或者主人收回 = null（不会悬着）。 */
export function lockSyncGate<T = string>(opts: GateOpts<T>): Promise<T> {
  const { id, result } = _faces.request(opts.showSpinner ? "spin" : "ask", opts as GateOpts<unknown>);
  _lastFaceId = id;
  return result as Promise<T>;
}
/** 主人收回自己那张（露着或排着都行；结果 = null）。只许收自己的号——别人的面不许关。 */
export function withdrawGateFace(id: number): void { if (id > 0) _faces.withdraw(id); }
