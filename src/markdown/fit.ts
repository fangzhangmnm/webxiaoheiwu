// 太宽的公式缩小到一行放得下。created 2026-12-25 by Claude Code（会话 wxhw-kb5；工单 ai-docs/workorders/keyboard.md 第 17 刀）
//   仓主：「when the formular is too big, it should be smaller to adapt the line width, instead of clipping」。
//   只改字号（容器上的 --fit，styles.css 的 .katex 乘上它），KaTeX 里面全用 em，跟着一起小。成品、编辑面、正在改的那一条都用这一份。
//   独占一行的看整条多宽；行内的本来就能在加减号、等号后面折行，只看折不开的那一块。
//   缩到 LEAST 还放不下：停在那里，公式块照旧横着滚。
/** CodeMirror 的 EditorView 里用到的两样。 */
interface Page { readonly contentDOM: HTMLElement; requestMeasure(request?: { key?: unknown; read(view: Page): void; write?(measured: void, view: Page): void }): void }

const LEAST = 0.35;
const px = (v: string): number => parseFloat(v) || 0;

/** node = 装着 KaTeX 的那一层（.md-math-block、.md-math、.formula-field）。返回缩到几成；放得下、不是排好的公式 = 1。要在页面里才量得准。
 *  每次从原来的大小算起，同一条公式在成品里和正在改的时候才一样大。字小了宽度有零头，不严格按比例：缩一次再量一次。 */
export function fitMath(node: HTMLElement): number {
  const box = node.closest<HTMLElement>(".md-block") ? node : node.closest<HTMLElement>(".cm-line"), pieces = [...node.querySelectorAll(".katex-html .base")];
  if (!pieces.length || !box?.clientWidth || node.closest(".md-table")) return px(node.style.getPropertyValue("--fit")) || 1;
  node.style.removeProperty("--fit");
  const whole = !!node.querySelector(".katex-display"), tag = node.querySelector(".katex-html > .tag"), style = getComputedStyle(box);
  const room = box.clientWidth - px(style.paddingLeft) - px(style.paddingRight) - 1 - (node.closest(".md-keep") ? px(style.fontSize) : 0);   // 紧挨着的标点和它不拆开
  const wide = (): number => {
    const all = pieces.map((b) => b.getBoundingClientRect());
    if (!whole) return Math.max(...all.map((r) => r.width));
    return Math.max(...all.map((r) => r.right)) - Math.min(...all.map((r) => r.left)) + 2 * (tag?.getBoundingClientRect().width ?? 0);   // 编号贴在右边，公式居中：两边都得让出来
  };
  let fit = 1;
  for (let i = 0; i < 5 && fit > LEAST; i++) {
    const w = wide();
    if (w <= room) break;
    fit = Math.max(LEAST, Math.floor(((fit * room) / w) * 1000) / 1000);
    node.style.setProperty("--fit", String(fit));
  }
  return fit;
}

/** 一页里所有画好的公式：刚画上、纸变宽变窄、字体到了，各对一遍。排在 CodeMirror 的量尺周期里，上屏之前就缩好。 */
export class Fitter {
  private readonly held = new Set<HTMLElement>();
  private readonly due = new Set<HTMLElement>();
  private readonly watch = new ResizeObserver(() => this.all());
  private view: Page | null = null;
  attach(view: Page): void { this.view = view; this.watch.observe(view.contentDOM); document.fonts?.addEventListener("loadingdone", this.all); this.ask(); }
  add(node: HTMLElement): void { this.held.add(node); this.due.add(node); this.ask(); }
  private readonly all = (): void => { for (const node of this.held) this.due.add(node); this.ask(); };
  private ask(): void { if (this.due.size) this.view?.requestMeasure(this.request); }
  private readonly request = {
    key: this,
    read: (): void => undefined,
    write: (_: void, view: Page): void => {
      let changed = false;
      for (const node of this.due) {
        if (!node.isConnected) { this.held.delete(node); continue; }   // 滚出去、被 CodeMirror 收掉了
        const was = node.style.getPropertyValue("--fit");
        fitMath(node);
        changed ||= node.style.getPropertyValue("--fit") !== was;
      }
      this.due.clear();
      if (changed) view.requestMeasure();   // 高度变了：让它这一帧里再量一遍
    },
  };
  destroy(): void { this.watch.disconnect(); document.fonts?.removeEventListener("loadingdone", this.all); this.held.clear(); this.due.clear(); }
}
