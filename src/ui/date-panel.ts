// 立项日期面板：点侧栏那行小字弹在它旁边（不是整屏的 sheet）。created 2026-12-01 by Claude Fable 5.2
//   user 2026-12-01「点了日期应该可以改日期，给一个比较舒服的设置和输入方式」。
//   一个手打框（20260102 / 2026-1-2 / 1/2 都收，回车确定）+ 系统日期选择器 + 一排快捷钮 + 底下灰字列修改 / 创建时间（只看）。
//   面板只管收一个日期交出去（onPick：`yyyymmdd` / null = 去掉）；改页名、锁、落盘都是调用方的事。
//   关闭纪律同 popup-menu：点外面关、Escape 关、同一个锚再点 = 关。
import { positionPopup } from "./anchored-popup.ts";
import { parseDateInput, toIsoDate, fmtPageDate } from "../project/page-date.ts";

export interface DatePanelOpts {
  anchor: HTMLElement;
  /** 现在的立项日期（`yyyymmdd`）；没有 = null。 */
  current: string | null;
  /** 快捷钮：标签 + 日期（`yyyymmdd`）。日期是空的那一项不画。 */
  quick: { label: string; date: string }[];
  /** 能不能去掉（整个页名就是日期时不能）。 */
  canClear: boolean;
  /** 锁着：只看，输入和钮全灰。 */
  readOnly: boolean;
  /** 底下灰字（修改 / 创建时间）。 */
  footer: string;
  labels: { title: string; placeholder: string; ok: string; clear: string; bad: string; pick: string };
  onPick: (date: string | null) => void;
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
      <input type="text" class="date-panel-text" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="${esc(o.labels.placeholder)}" value="${esc(o.current ?? "")}"${dis} />
      <input type="date" class="date-panel-native" title="${esc(o.labels.pick)}" aria-label="${esc(o.labels.pick)}" value="${o.current ? toIsoDate(o.current) : ""}"${dis} />
      <button type="button" class="date-panel-ok"${dis}>${esc(o.labels.ok)}</button>
    </div>
    <div class="date-panel-bad" hidden>${esc(o.labels.bad)}</div>
    <div class="date-panel-quick">${o.quick.filter((q) => q.date).map((q) => `<button type="button" class="date-panel-chip" data-date="${esc(q.date)}"${dis}>${esc(q.label)} <span>${esc(fmtPageDate(q.date))}</span></button>`).join("")}${o.current && o.canClear ? `<button type="button" class="date-panel-chip danger" data-clear="1"${dis}>${esc(o.labels.clear)}</button>` : ""}</div>
    <div class="date-panel-foot">${esc(o.footer)}</div>`;
  document.body.appendChild(el);
  const text = el.querySelector<HTMLInputElement>(".date-panel-text")!, native = el.querySelector<HTMLInputElement>(".date-panel-native")!, bad = el.querySelector<HTMLElement>(".date-panel-bad")!;
  const position = () => positionPopup(el, { anchor: o.anchor, align: "left", offsetY: 4, clampViewport: true });
  const close = () => { if (_open?.close !== close) return; _open = null; document.removeEventListener("pointerdown", onDown, true); document.removeEventListener("keydown", onKey, true); window.removeEventListener("resize", position); el.remove(); };
  const pick = (date: string | null) => { close(); o.onPick(date); };
  const submit = () => { const d = parseDateInput(text.value); if (!d) { bad.hidden = false; return; } pick(d); };
  const onDown = (e: PointerEvent) => { const path = e.composedPath(); if (path.includes(el) || path.includes(o.anchor)) return; close(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
  text.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); submit(); } });
  text.addEventListener("input", () => { bad.hidden = true; });
  native.addEventListener("change", () => { const d = parseDateInput(native.value); if (d) { text.value = d; bad.hidden = true; } });   // 选择器只填框，不直接提交（滚轮滚一格就会触发 change）
  el.querySelector(".date-panel-ok")!.addEventListener("click", submit);
  el.querySelector(".date-panel-quick")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button"); if (!b || b.disabled) return;
    if (b.dataset.clear) pick(null); else if (b.dataset.date) pick(b.dataset.date);
  });
  _open = { anchor: o.anchor, close };
  document.addEventListener("pointerdown", onDown, true); document.addEventListener("keydown", onKey, true); window.addEventListener("resize", position);
  position();
  if (!o.readOnly) { try { text.focus(); text.select(); } catch { /* ignore */ } }
}
