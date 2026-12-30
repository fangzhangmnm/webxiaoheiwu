// 设置里的下拉：按钮已经在 index.html 里（.setting-select），这里接上零件库的 select-field。created 2026-12-30 by Claude Code，工单 ai-docs/workorders/toc-window.md 第 4 刀
//   原生下拉在看法面板里收不到上下键（面板自己截了），而且各家系统弹出来的样子不一样，所以全部换掉。
import { mountSelectField } from "@internal/workbench-elements";

export interface SettingSelect<V extends string> {
  /** 现在显示着哪一项。写 = 只重画，不算人选的。 */
  value: V;
  /** 当作人选了这一项。 */
  pick(v: V): void;
}
const all = new Map<string, SettingSelect<string>>();
/** 按按钮的 id 取（测试和探针用）。 */
export const settingSelectOf = (id: string): SettingSelect<string> | undefined => all.get(id);

export function mountSettingSelect<V extends string>(id: string, items: readonly { value: V; label: string }[], first: V, onPick: (v: V) => void): SettingSelect<V> {
  const el = document.getElementById(id)!;
  let cur: V = first;
  const pick = (v: V): void => { cur = v; field.refresh(); onPick(v); };
  const field = mountSelectField(el, {
    items: () => [...items], value: () => cur, onChange: (v) => pick(v as V), align: "right",
    band: el.closest(".menu-panel") ? "popover" : "menu",   // 看法面板自己是一层菜单，里面再开一层
  });
  const label = el.closest(".wbe-row")?.querySelector(".wbe-row-label > :not(.wbe-row-mark)");
  if (label) { label.id ||= `${id}Label`; el.setAttribute("aria-labelledby", `${label.id} ${id}`); }
  const s: SettingSelect<V> = { get value() { return cur; }, set value(v) { cur = v; field.refresh(); }, pick };
  all.set(id, s as unknown as SettingSelect<string>);
  return s;
}
