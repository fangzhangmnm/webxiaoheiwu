// 设日期的唯一一处界面：弹出面板（改已有的页）和名字框底下那一行（建页时）。两处同一套控件（dateControls），算法在 project/page-date.ts。
//   建页那一行 2027-01-01 加，Claude Code（user「创建页的时候能不能也能顺手设置日期，把这个机制做一个单一模块」）。日期写进名字框里，人看得见也能改，不另外带一个值。
// 弹出面板：目录行菜单、章节名下面那行小字点开，弹在旁边（不是整屏的 sheet）。created 2026-12-01 by Claude Fable 5.2
//   user 2026-12-01「点了日期应该可以改日期，给一个比较舒服的设置和输入方式」。
//   系统日期选择器 +「确定」一行 + 快捷钮一行（修改那天 / 创建那天 / 今天）。手打框 v3.1.2 撤（user 12-01「我觉得那个文本输入框也可以不要，做compact一点」）。
//   v3.1.2（user 12-01「然后去掉日期不要。三个按钮做成一排。下面信息也重复了」）：「去掉日期」钮和底下灰字的创建 / 修改时间撤掉（时间在快捷钮上和侧栏行的悬停提示里）。
//   面板只管收一个日期交出去（onPick：`yyyymmdd`）；改页名、锁、落盘都是调用方的事。
//   关闭纪律同 popup-menu：点外面关、Escape 关、同一个锚再点 = 关。
import { positionPopup } from "@internal/workbench-elements";
import { dayOf, pageDate, parseDateInput, toIsoDate, shortPageDate, typedWithDate } from "../project/page-date.ts";
import { t } from "../i18n/index.ts";

/** 快捷钮：标签 + 日期（`yyyymmdd`）。日期是空的那一项不画。 */
export interface DateQuick { label: string; date: string }
export interface DatePanelOpts {
  anchor: HTMLElement;
  title: string;
  /** 现在的立项日期（`yyyymmdd`）；没有 = null。 */
  current: string | null;
  /** 排在「今天」前面的快捷钮。 */
  quick: DateQuick[];
  /** 锁着：只看，输入和钮全灰。 */
  readOnly: boolean;
  onPick: (date: string) => void;
}
/** 两处共用的控件：系统日期选择器 + 快捷钮（最后一颗总是「今天」）。 */
function dateControls(o: { current: string | null; quick: DateQuick[]; readOnly: boolean; onQuick: (date: string) => void }): { native: HTMLInputElement; chips: HTMLButtonElement[]; show: (date: string | null) => void } {
  const native = document.createElement("input"); native.type = "date"; native.className = "date-panel-native"; native.setAttribute("aria-label", t("edge.datePick")); native.disabled = o.readOnly;
  const show = (date: string | null): void => { native.value = date ? toIsoDate(date) : ""; };
  show(o.current);
  const chips = [...o.quick, { label: t("edge.dateToday"), date: dayOf(Date.now()) }].filter((q) => q.date).map((q) => {
    const b = document.createElement("button"), day = document.createElement("span"); b.type = "button"; b.className = "date-panel-chip"; b.dataset.date = q.date; b.disabled = o.readOnly;
    day.textContent = shortPageDate(q.date); b.append(q.label + " ", day); b.addEventListener("click", () => o.onQuick(q.date));
    return b;
  });
  return { native, chips, show };
}
const div = (cls: string, ...kids: Node[]): HTMLElement => { const el = document.createElement("div"); el.className = cls; el.append(...kids); return el; };

let _open: { anchor: HTMLElement; close: () => void } | null = null;
export function closeDatePanel(): void { _open?.close(); }

export function toggleDatePanel(o: DatePanelOpts): void {
  if (_open) { const same = _open.anchor === o.anchor; _open.close(); if (same) return; }
  const pick = (date: string) => { close(); o.onPick(date); };
  const { native, chips } = dateControls({ current: o.current, quick: o.quick, readOnly: o.readOnly, onQuick: pick });
  const title = div("date-panel-title"); title.textContent = o.title;
  const ok = document.createElement("button"); ok.type = "button"; ok.className = "date-panel-ok"; ok.textContent = t("common.ok"); ok.disabled = o.readOnly;
  const bad = div("date-panel-bad"); bad.textContent = t("edge.dateBad"); bad.hidden = true;
  const el = div("menu-panel popup-menu date-panel", title, div("date-panel-row", native, ok), bad, div("date-panel-quick", ...chips)); el.setAttribute("role", "dialog"); el.setAttribute("aria-label", o.title);
  document.body.appendChild(el);
  const position = () => positionPopup(el, { anchor: o.anchor, align: "left", offsetY: 4, clampViewport: true });
  const close = () => { if (_open?.close !== close) return; _open = null; document.removeEventListener("pointerdown", onDown, true); document.removeEventListener("keydown", onKey, true); window.removeEventListener("resize", position); el.remove(); };
  const submit = () => { const d = parseDateInput(native.value); if (!d) { bad.hidden = false; return; } pick(d); };
  const onDown = (e: PointerEvent) => { const path = e.composedPath(); if (path.includes(el) || path.includes(o.anchor)) return; close(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
  native.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } });
  native.addEventListener("input", () => { bad.hidden = true; });   // 选择器改了不直接提交（滚轮滚一格就会触发 change），按「确定」/ 回车才算
  ok.addEventListener("click", submit);
  _open = { anchor: o.anchor, close };
  document.addEventListener("pointerdown", onDown, true); document.addEventListener("keydown", onKey, true); window.addEventListener("resize", position);
  position();
  if (!o.readOnly) { try { native.focus(); } catch { /* ignore */ } }
}

/** 起名字的框底下那一行日期（建页、分裂）：选了日期 = 框里名字的开头跟着变；框里手打了八位日期，这一行也跟着显示。signal = 框收起来时解绑。 */
export function nameDateRow(name: HTMLInputElement, signal: AbortSignal): HTMLElement {
  const typed = (): string | null => pageDate(name.value.trim())?.date ?? null;
  const write = (date: string | null): void => { name.value = typedWithDate(name.value, date); none.disabled = !typed(); };
  const back = (): void => { name.focus(); name.setSelectionRange(name.value.length, name.value.length); };   // 点了钮接着打名字
  const { native, chips, show } = dateControls({ current: typed(), quick: [], readOnly: false, onQuick: (date) => { write(date); show(date); back(); } });
  const none = document.createElement("button"); none.type = "button"; none.className = "date-panel-chip"; none.textContent = t("edge.dateNone"); none.disabled = !typed();
  none.addEventListener("click", () => { write(null); show(null); back(); });
  native.addEventListener("input", () => {
    if (!native.value) { if (!native.validity.badInput) write(null); return; }   // 选择器里清空 = 去掉；只填了一半 = 先不动
    const d = parseDateInput(native.value); if (d) write(d);
  });
  name.addEventListener("input", () => { show(typed()); none.disabled = !typed(); }, { signal });
  const label = document.createElement("span"); label.className = "name-date-label"; label.textContent = t("edge.dateLabel");
  return div("name-date", label, native, ...chips, none);
}
