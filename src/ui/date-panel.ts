// 立项日期面板：目录行菜单、章节名下面那行小字点开，弹在旁边（不是整屏的 sheet）。created 2026-12-01 by Claude Fable 5.2
//   user 2026-12-01「点了日期应该可以改日期，给一个比较舒服的设置和输入方式」。
//   系统日期选择器 +「确定」一行 + 快捷钮一行（修改那天 / 创建那天 / 今天）。手打框 v3.1.2 撤（user 12-01「我觉得那个文本输入框也可以不要，做compact一点」）。
//   v3.1.2（user 12-01「然后去掉日期不要。三个按钮做成一排。下面信息也重复了」）：「去掉日期」钮和底下灰字的创建 / 修改时间撤掉（时间在快捷钮上和侧栏行的悬停提示里）。
//   面板只管收一个日期交出去（onPick：`yyyymmdd`）；改页名、锁、落盘都是调用方的事。
//   关闭纪律同 popup-menu：点外面关、Escape 关、同一个锚再点 = 关。
import { positionPopup } from "@internal/workbench-elements";
import { parseDateInput, toIsoDate, shortPageDate } from "../project/page-date.ts";

export interface DatePanelOpts {
  anchor: HTMLElement;
  /** 现在的立项日期（`yyyymmdd`）；没有 = null。 */
  current: string | null;
  /** 快捷钮：标签 + 日期（`yyyymmdd`）。日期是空的那一项不画。 */
  quick: { label: string; date: string }[];
  /** 锁着：只看，输入和钮全灰。 */
  readOnly: boolean;
  labels: { title: string; ok: string; bad: string; pick: string };
  onPick: (date: string) => void;
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
let _open: { anchor: HTMLElement; close: () => void } | null = null;
export function closeDatePanel(): void { _open?.close(); }

export function toggleDatePanel(o: DatePanelOpts): void {
  if (_open) { const same = _open.anchor === o.anchor; _open.close(); if (same) return; }
  const el = document.createElement("div"); el.className = "menu-panel popup-menu date-panel"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", o.labels.title);
  const dis = o.readOnly ? " disabled" : "";
  el.innerHTML = `
    <div class="date-panel-title">${esc(o.labels.title)}</div>
    <div class="date-panel-row">
      <input type="date" class="date-panel-native" aria-label="${esc(o.labels.pick)}" value="${o.current ? toIsoDate(o.current) : ""}"${dis} />
      <button type="button" class="date-panel-ok"${dis}>${esc(o.labels.ok)}</button>
    </div>
    <div class="date-panel-bad" hidden>${esc(o.labels.bad)}</div>
    <div class="date-panel-quick">${o.quick.filter((q) => q.date).map((q) => `<button type="button" class="date-panel-chip" data-date="${esc(q.date)}"${dis}>${esc(q.label)} <span>${esc(shortPageDate(q.date))}</span></button>`).join("")}</div>`;
  document.body.appendChild(el);
  const native = el.querySelector<HTMLInputElement>(".date-panel-native")!, bad = el.querySelector<HTMLElement>(".date-panel-bad")!;
  const position = () => positionPopup(el, { anchor: o.anchor, align: "left", offsetY: 4, clampViewport: true });
  const close = () => { if (_open?.close !== close) return; _open = null; document.removeEventListener("pointerdown", onDown, true); document.removeEventListener("keydown", onKey, true); window.removeEventListener("resize", position); el.remove(); };
  const pick = (date: string) => { close(); o.onPick(date); };
  const submit = () => { const d = parseDateInput(native.value); if (!d) { bad.hidden = false; return; } pick(d); };
  const onDown = (e: PointerEvent) => { const path = e.composedPath(); if (path.includes(el) || path.includes(o.anchor)) return; close(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
  native.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } });
  native.addEventListener("input", () => { bad.hidden = true; });   // 选择器改了不直接提交（滚轮滚一格就会触发 change），按「确定」/ 回车才算
  el.querySelector(".date-panel-ok")!.addEventListener("click", submit);
  el.querySelector(".date-panel-quick")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button"); if (!b || b.disabled) return;
    if (b.dataset.date) pick(b.dataset.date);
  });
  _open = { anchor: o.anchor, close };
  document.addEventListener("pointerdown", onDown, true); document.addEventListener("keydown", onKey, true); window.addEventListener("resize", position);
  position();
  if (!o.readOnly) { try { native.focus(); } catch { /* ignore */ } }
}
