// 拖拽排序（v3.1.0，user 2026-12-01「帮我加一个拖拽排序子页的功能，我不想O(x^2)冒泡排一个倒序的目录列表」）。created 2026-12-01 by Claude Fable 5.2 (finished by Claude Opus 5.5)
//   一个容器上挂一次（事件委托，容器里的行随便重画）。行 = 匹配 rowSelector 且带 data-drag-group + data-name 的元素；只在同一组里排。
//   手势：鼠标 / 笔 = 按下挪过 6px 就开拖；手指 = 按住 380 ms 不动才开拖（之前挪了 = 是在划屏滚动，不拦）。开拖后整个容器的 touchmove 被拦住，纸不跟着滚。
//   靠近滚动容器上下沿时自己往那边滚。放下 = onDrop(组, 新顺序的名字)；顺序没变不叫。Esc / pointercancel = 作废。拖完紧跟的那次 click 吞掉（不然放下就跳页了）。
//   只管手势和画面，不碰数据：落盘、锁、toast 都在 onDrop 那头（mode.reorderChildren）。

export interface DragReorderOpts {
  container: HTMLElement;
  /** 可拖的行，例如 `li[data-drag-group]`。 */
  rowSelector: string;
  /** 行里按下去不开拖的地方（例如「⋯」菜单钮）。 */
  ignoreSelector?: string;
  /** 现在能不能拖（锁着 / 只读 = false，手势原样放给点击和滚动）。 */
  canDrag: () => boolean;
  onDrop: (group: string, names: string[]) => void;
}

const MOUSE_SLOP = 6, TOUCH_SLOP = 10, LONG_PRESS_MS = 380, EDGE = 48, MAX_SPEED = 14;

function scrollParentOf(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

export function enableDragReorder(o: DragReorderOpts): { cancel: () => void } {
  const { container } = o;
  type Pending = { pointerId: number; touch: boolean; row: HTMLElement; group: string; x: number; y: number; timer: ReturnType<typeof setTimeout> | null };
  type Drag = { row: HTMLElement; group: string; rows: HTMLElement[]; scroller: HTMLElement; startY: number; startScroll: number; y: number; to: number; raf: number };
  let pending: Pending | null = null, drag: Drag | null = null, swallowClick = false;

  const groupRows = (g: string) => [...container.querySelectorAll<HTMLElement>(o.rowSelector)].filter((r) => r.dataset.dragGroup === g && r.dataset.name);

  function clearMarks(): void { for (const r of container.querySelectorAll<HTMLElement>(".drop-before, .drop-after")) r.classList.remove("drop-before", "drop-after"); }
  function finish(commit: boolean): void {
    if (pending?.timer) clearTimeout(pending.timer);
    pending = null;
    const d = drag; drag = null;
    window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onCancel); window.removeEventListener("keydown", onKey, true);
    if (!d) return;
    cancelAnimationFrame(d.raf);
    d.row.classList.remove("drag-lifted"); d.row.style.transform = ""; container.classList.remove("drag-active"); clearMarks();
    swallowClick = true; setTimeout(() => { swallowClick = false; }, 0);
    if (!commit) return;
    const names = d.rows.map((r) => r.dataset.name!);
    const from = d.rows.indexOf(d.row);
    const next = names.filter((_, i) => i !== from); next.splice(d.to, 0, names[from]!);
    if (next.some((n, i) => n !== names[i])) o.onDrop(d.group, next);
  }
  /** 落点 = 别的行里中线在指针之上的有几行；指示线画在落点那一行的上沿（落在最后 = 最后一行的下沿）。 */
  function place(d: Drag): void {
    const dy = d.y - d.startY + (d.scroller.scrollTop - d.startScroll);
    d.row.style.transform = `translateY(${dy}px)`;
    const others = d.rows.filter((r) => r !== d.row);
    let to = 0;
    for (const r of others) { const b = r.getBoundingClientRect(); if (d.y > b.top + b.height / 2) to++; }
    d.to = to;
    clearMarks();
    const from = d.rows.indexOf(d.row);
    if (to === from) return;   // 原位：不画线
    if (to < others.length) others[to]!.classList.add("drop-before"); else others[others.length - 1]?.classList.add("drop-after");
  }
  function autoScroll(): void {
    const d = drag; if (!d) return;
    const b = d.scroller === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : d.scroller.getBoundingClientRect();
    const v = d.y < b.top + EDGE ? -MAX_SPEED * (1 - Math.max(0, d.y - b.top) / EDGE) : d.y > b.bottom - EDGE ? MAX_SPEED * (1 - Math.max(0, b.bottom - d.y) / EDGE) : 0;
    if (v) { const before = d.scroller.scrollTop; d.scroller.scrollTop += v; if (d.scroller.scrollTop !== before) place(d); }
    d.raf = requestAnimationFrame(autoScroll);
  }
  function start(p: Pending): void {
    const rows = groupRows(p.group);
    if (rows.length < 2 || !rows.includes(p.row)) { finish(false); return; }
    const scroller = scrollParentOf(container);
    drag = { row: p.row, group: p.group, rows, scroller, startY: p.y, startScroll: scroller.scrollTop, y: p.y, to: rows.indexOf(p.row), raf: 0 };
    pending = null;
    p.row.classList.add("drag-lifted"); container.classList.add("drag-active");
    if (p.touch) navigator.vibrate?.(10);
    drag.raf = requestAnimationFrame(autoScroll);
  }
  function onMove(e: PointerEvent): void {
    if (drag) { drag.y = e.clientY; place(drag); e.preventDefault(); return; }
    const p = pending; if (!p || e.pointerId !== p.pointerId) return;
    const dist = Math.hypot(e.clientX - p.x, e.clientY - p.y);
    if (p.touch) { if (dist > TOUCH_SLOP) finish(false); return; }   // 长按前就挪了 = 在滚
    if (dist > MOUSE_SLOP) { start(p); const dd = drag as Drag | null; if (dd) { dd.y = e.clientY; place(dd); } }
  }
  const onUp = () => finish(true);
  const onCancel = () => finish(false);
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && drag) { e.preventDefault(); e.stopPropagation(); finish(false); } };

  container.addEventListener("pointerdown", (e) => {
    if (drag || pending || (e.pointerType === "mouse" && e.button !== 0)) return;
    const t = e.target as Element | null;
    if (!t || (o.ignoreSelector && t.closest(o.ignoreSelector))) return;
    const row = t.closest<HTMLElement>(o.rowSelector);
    if (!row || !container.contains(row) || !row.dataset.dragGroup || !row.dataset.name || !o.canDrag()) return;
    const touch = e.pointerType === "touch";
    pending = { pointerId: e.pointerId, touch, row, group: row.dataset.dragGroup, x: e.clientX, y: e.clientY, timer: null };
    if (touch) { const p = pending; p.timer = setTimeout(() => { if (pending === p) start(p); }, LONG_PRESS_MS); }
    window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", onCancel); window.addEventListener("keydown", onKey, true);
  });
  // 拖起来之后手指在纸上挪不许滚纸（要非被动的 touchmove；只挂在容器上，平时不拦）
  container.addEventListener("touchmove", (e) => { if (drag) e.preventDefault(); }, { passive: false });
  // 长按别弹系统菜单 / 选字
  container.addEventListener("contextmenu", (e) => { if (pending || drag) e.preventDefault(); });
  container.addEventListener("click", (e) => { if (swallowClick) { e.preventDefault(); e.stopPropagation(); } }, true);
  container.addEventListener("dragstart", (e) => { if (pending || drag) e.preventDefault(); });   // 浏览器自带的拖链接 / 拖文字别插进来
  return { cancel: () => finish(false) };
}
