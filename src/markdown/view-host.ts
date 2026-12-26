// 一张 Markdown 页现在用哪一种显示：正文框里的原文 / 所见即所得（能写的编辑面；锁着 = 成品，样子一样、写不进去）。什么时候换、怎么和正文框来回，都在这里。
//   created 2026-12-24 by Claude Code（会话 wxhw-md5：成品）；所见即所得 = 同日第 7 刀（会话 wxhw-md7）。怎么画在 view.ts、怎么接输入在 edit.ts（单独的包）。
//   · 真相只有正文框的字（editor.value）：落盘、推云、字数、修改锁都只看它。成品是照它画的，不往回写；编辑面每改一次，按改的那一截写回去（text-edit.ts replaceRange，照旧发 input）。
//   · 同一时刻只有一个编辑面是活的：编辑面开着时正文框看不见、点不到、拿不到焦点；切回原文 = 拆掉编辑面。
//   · 字从别处变了：整个换掉的（换页、云端换过、重载：page().seat 变了）→ 编辑面整篇重取，撤销清掉；只改了一截的（规整标点、语音）→ 跟上，能撤销。
//   · 两个包（画法 + CodeMirror；KaTeX）都是要用才取（packages.ts）：纯文本页、开机、照原文写的页，这里一个都不取（写到公式时由 preview-host.ts 取）。
//   · 正文框不显示时还在，只是看不见、不占高度（宽度留着：稿纸的几何、小窗的宽都量它）。
//   · 收掉 = 连 DOM 带里面的字一起收掉（加密的书锁上之后，页上不许还留着明文）。
//   · 取不到包 → 照原文，说一句；换一页、重新锁一次、再切一次才重试。
import { registerField, type Field } from "../input/field.ts";
import { replaceRange } from "../text-edit.ts";
import { loadKatex, loadView } from "./packages.ts";
import type { Caret, EditingPage, Splice } from "./edit.ts";
import type { FormulaDesk } from "./edit-formula.ts";
import type { FinishedPage, Layout, PageImage, ViewDeps } from "./view.ts";

export interface MarkdownDisplayDeps {
  /** 成品、编辑面都画在这里（正文框的兄弟）。 */
  host: HTMLElement;
  editor: HTMLTextAreaElement;
  /** 现在该换一种显示的那一页；照原文 = null。
   *  id = 是不是同一页；seat = 正文框的字被整个换过几次；version = 字没变、画出来的可能变了（书重读过、图多了一张）就换一个；edit = 能写的那一种。 */
  page(): { id: string; seat: number; version: unknown; edit: boolean } | null;
  /** 原文里的图地址 → 图。地址是临时造的（blob:）就经 own 登记，收掉时一起回收。 */
  image(src: string, own: (url: string) => string): PageImage;
  brokenImage: ViewDeps["brokenImage"];
  mathError: ViewDeps["mathError"];
  /** 纸在哪滚；它上沿那条看得见的线（顶栏之下）在视口的哪里。 */
  scroller(): HTMLElement;
  /** 现在的行高、字号、对不对行。变了就重画（停在读到的那一行）。 */
  layout(): Layout;
  /** 正文框里第 offset 个字那一行的上沿，相对框上沿。 */
  rowTop(offset: number): number;
  /** 编辑面里光标那一行该露在屏上。 */
  onFollow(): void;
  /** 编辑面里公式预览最高能到多少（px）。 */
  room(): number;
  /** 内置输入法里还有没选完的拼音：点公式先不进去。要不要说一句由这里定。 */
  holdFormula(): boolean;
  /** 编辑面里点了一张能打开的图（PageImage.open）。 */
  onPicture(page: string): void;
  /** 编辑面给读屏的名字。 */
  label: string;
  /** 换了显示方式（新的那一种还没拿到焦点）：纸面上的件重排。 */
  onSwitched(): void;
  onFailed(what: "view" | "math", error: unknown): void;
}
export interface MarkdownDisplay {
  /** 照现在的状态对一遍：该换上换上，该收掉收掉，没变就什么都不做。随便多叫。 */
  sync(): void;
  /** 正文框没在显示（显示的是成品或者编辑面）。 */
  shown(): boolean;
  /** 显示的是能写的那一种。 */
  editing(): boolean;
  /** 焦点在编辑面里。 */
  focused(): boolean;
  /** 编辑面给输入管线的那一面；没在显示编辑面 = null。 */
  field(): Field | null;
  /** f 是不是正文：编辑面那一面，或者里面正在排好的样子上改的那条公式。 */
  owns(f: Field): boolean;
  /** 正在改的那条公式给输入管线的那一面；没在改 = null。 */
  formulaField(): Field | null;
  /** 公式在排好的样子上改（插入、进去、键面的每个键）。没在显示编辑面 = null。 */
  formula(): FormulaDesk | null;
  /** 光标走到公式上，是在排好的样子上改，还是露 LaTeX（缺省）。换一页照旧。 */
  enableFormula(on: boolean): void;
  /** 焦点给成品 / 编辑面。编辑面的光标 = 正文框现在记着的选区。 */
  focus(options?: FocusOptions): void;
  /** 编辑面的光标放到屏幕上这一点。没在显示编辑面 = 不动。 */
  selectAt(x: number, y: number): void;
  /** 编辑面里光标那一行（视口坐标）；below = 底下那块公式预览的下沿。没在显示编辑面 = null。 */
  caretRow(): ReturnType<EditingPage["caretRow"]>;
  /** 编辑面里光标在哪种语言的代码里（edit.ts 的 code）。没在显示编辑面、不在代码里 = null。 */
  code: EditingPage["code"];
}

type Up = { edit: false; page: FinishedPage } | { edit: true; page: EditingPage };
interface Target { id: string; seat: number; version: unknown; edit: boolean; text: string; layout: string }

export function createMarkdownDisplay(d: MarkdownDisplayDeps): MarkdownDisplay {
  const { editor, host } = d, doc = host.ownerDocument;
  let up: Up | null = null;
  /** 画着的 / 正在画的 / 没画成的是哪一页的哪一版字，照什么尺寸排的。 */
  let target: Target | null = null;
  let turn = 0;
  let urls: string[] = [];
  const pictures = new Map<string, PageImage>();   // 编辑时同一张图反复露、反复收：地址只造一次
  let splicing = false;   // 正文框这一下的改动是编辑面写回去的
  let mirrored = "";      // 编辑面和正文框上一次对上的字
  let wrote = false;      // 编辑面写回过：正文框自己的撤销栈已经接不上了
  let formulaOn = false;
  let formulaFace: Field | null = null;   // 正在改的那条公式给输入管线的那一面
  let composing = false;  // 正文框里系统输入法正在组字：这时候换掉它，组着的字会断
  editor.addEventListener("compositionstart", () => { composing = true; });
  for (const type of ["compositionend", "blur"]) editor.addEventListener(type, () => { composing = false; });

  const mode = (name: "" | "pending" | "finished" | "editing"): void => {
    for (const one of ["pending", "finished", "editing"]) document.body.classList.toggle(`md-${one}`, name === one);
    host.hidden = name === "" || name === "pending";
  };
  const free = (list: string[]): void => { setTimeout(() => { for (const u of list) URL.revokeObjectURL(u); }, 10_000); };   // 晚一点收：刚换下去的那张图可能还在读，当场收掉会报一条读不到（v4.0.24）
  const has = (el: Node): boolean => { const a = doc.activeElement; return !!a && el.contains(a); };

  // ── 停在哪 ──

  /** 顶栏之下第一条看得见的水平线。 */
  function topLine(): number { const s = d.scroller(); return s.getBoundingClientRect().top + (parseFloat(getComputedStyle(s).scrollPaddingTop) || 0); }
  /** 现在读到原文的第几个字；还在页的开头（正文的上沿就在看得见的地方）= null，不用对。 */
  function reading(): number | null {
    const y = topLine();
    if (up) return up.page.top() >= y ? null : up.page.offsetAt(y + 1);
    const top = editor.getBoundingClientRect().top;
    if (top >= y) return null;
    let lo = 0, hi = editor.value.length;   // 最后一个「所在行的上沿不低于这条线」的字
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (top + d.rowTop(mid) <= y + 1) lo = mid; else hi = mid - 1; }
    // 收到的是那一行的末尾：退到那一行的开头
    const row = d.rowTop(lo); let a = 0, b = lo;
    while (a < b) { const mid = (a + b) >> 1; if (d.rowTop(mid) >= row) b = mid; else a = mid + 1; }
    return a;
  }
  /** 换显示之前记下来：哪个字、在屏上多高。在写 = 光标那一行（它在屏上的话），不然 = 读到的那一行。 */
  function holding(): { at: number; y: number } | null {
    const at = reading();
    if (at == null) return null;
    const head = caretNow().head;
    const y = has(editor) ? editor.getBoundingClientRect().top + d.rowTop(head) : up?.edit && has(host) ? up.page.caretRow()?.top : undefined;
    return y != null && y >= topLine() && y < window.innerHeight ? { at: head, y } : { at, y: topLine() };
  }

  // ── 正文框那一头 ──

  function caretNow(): Caret {
    const start = editor.selectionStart ?? 0, end = editor.selectionEnd ?? start;
    return editor.selectionDirection === "backward" ? { anchor: end, head: start } : { anchor: start, head: end };
  }
  const live = (): EditingPage | null => (up?.edit ? up.page : null);
  /** 正文框的选区照给编辑面。晚一拍：放回选区的人多半是改完字才放（重载、规整标点）。编辑面挪了光标会当场写进正文框，所以晚了也不会倒回去。 */
  function pullCaret(): void { setTimeout(() => live()?.select(caretNow()), 0); }
  function retake(): void {
    const page = live();
    if (!page) return;
    const old = urls; urls = []; pictures.clear();
    mirrored = editor.value; wrote = false;
    page.reset(mirrored, caretNow()); free(old);
    pullCaret();
  }
  /** 编辑面里改了字、挪了光标 → 写回正文框。 */
  function onChange(edit: Splice | null, { anchor, head }: Caret): void {
    if (!up?.edit) return;
    if (edit) {
      if (editor.readOnly || editor.value !== edit.before) { queueMicrotask(retake); return; }   // 正文框正被别处换着，或者已经不是这份字了：以正文框为准
      splicing = true;
      try { replaceRange(editor, edit.at, edit.at + edit.del, edit.ins); } finally { splicing = false; }
      mirrored = editor.value; wrote = true;
    }
    try { editor.setSelectionRange(Math.min(anchor, head), Math.max(anchor, head), head < anchor ? "backward" : "forward"); } catch { /* ignore */ }
  }
  function onFormula(face: Field | null): void { formulaFace = face; if (face) registerField(face); }
  editor.addEventListener("input", () => {
    const page = live();
    if (!page || splicing) return;
    mirrored = editor.value; wrote = true;
    page.adopt(mirrored, caretNow()); pullCaret();
  });
  new MutationObserver(() => live()?.freeze(editor.readOnly)).observe(editor, { attributes: true, attributeFilter: ["readonly"] });

  // ── 换上、收掉 ──

  function drop(): void {
    const editing = !!up?.edit;
    up?.page.destroy(); up = null; free(urls); urls = []; pictures.clear(); host.replaceChildren();
    if (editing && wrote && editor.value === mirrored) {   // 正文框记着的撤销是编辑面写字之前的，按下去会把字改乱：清掉。两个编辑面各有各的撤销，切换时清
      const { selectionStart, selectionEnd, selectionDirection, value } = editor;
      editor.value = ""; editor.value = value;
      try { editor.setSelectionRange(selectionStart, selectionEnd, selectionDirection); } catch { /* ignore */ }
    }
    wrote = false; mirrored = "";
  }
  function hide(): void {
    turn++; target = null;
    if (!up) { mode(""); return; }
    const hold = holding(), writing = up.edit && has(host);
    drop(); mode(""); d.onSwitched();
    if (hold) d.scroller().scrollTop += editor.getBoundingClientRect().top + d.rowTop(hold.at) - hold.y;
    if (writing && !editor.readOnly) editor.focus({ preventScroll: true });
  }
  async function show(next: Target): Promise<void> {
    const mine = ++turn, stale = (): boolean => mine !== turn;
    if (target?.id !== next.id) drop();   // 换了一页：上一页的字别留在新的章节名底下。同一页换显示、字变了：旧的留到新的画好
    target = next;
    if (!up) mode("pending");
    const own: string[] = [], keep = (url: string): string => { own.push(url); return url; };
    try {
      const view = await loadView();
      if (next.edit && composing) await new Promise<void>((done) => { for (const type of ["compositionend", "blur"]) editor.addEventListener(type, () => setTimeout(done, 0), { once: true }); });
      if (stale()) return;
      const holder = doc.createElement("div");   // 先画在自己的盒子里：旧的那一份这时还显示着
      let told = false;   // 一直断着网：说一次就够
      const deps = { loadMath: () => loadKatex().catch((e: unknown) => { if (!told) d.onFailed("math", e); told = true; return null; }), brokenImage: d.brokenImage, mathError: d.mathError };
      let fresh: Up | null;
      if (next.edit) {
        const page = await view.openEditing(holder, () => { mirrored = editor.value; return { text: mirrored, caret: caretNow() }; }, {
          ...deps,
          image: (src) => {
            const known = pictures.get(src);
            if (known) return known;
            const made = d.image(src, (url) => { urls.push(url); return url; });
            if (made.kind === "image") pictures.set(src, made);
            return made;
          },
        }, d.layout(), { onChange, onFollow: d.onFollow, room: d.room, onFormula, holdFormula: d.holdFormula, onPicture: d.onPicture, label: d.label }, stale);
        fresh = page && { edit: true, page };
      } else {
        const page = await view.renderFinished(holder, next.text, { ...deps, image: (src) => d.image(src, keep) }, d.layout(), stale);
        fresh = page && { edit: false, page };
      }
      if (!fresh) { free(own); return; }
      const hold = holding(), focus = has(editor) || has(host), read = mirrored;
      const made = next.edit ? { urls, pictures: [...pictures] } : null;   // 编辑面画的时候已经在登记图了：收旧的一份时别把它们一起收掉
      if (made) { urls = []; pictures.clear(); }
      drop();
      up = fresh; mirrored = read; urls = made?.urls ?? own;
      for (const [src, image] of made?.pictures ?? []) pictures.set(src, image);
      if (fresh.edit) { registerField(fresh.page.field); fresh.page.formula.enable(formulaOn); }
      host.replaceChildren(holder); mode(next.edit ? "editing" : "finished"); d.onSwitched();
      if (focus) up.page.focus({ preventScroll: true });
      sync();   // 画的这一会儿里又变了的（字、只读），对上
      if (hold) await fresh.page.reveal(hold.at, hold.y, d.scroller());
    } catch (e) {
      free(own);
      if (stale()) return;
      drop(); mode(""); d.onSwitched();
      d.onFailed("view", e);
    }
  }
  function sync(): void {
    const page = d.page();
    if (page == null) { if (target || up) hide(); return; }
    const text = editor.value, layout = d.layout(), next: Target = { ...page, text, layout: JSON.stringify(layout) };
    const same = target?.edit === next.edit && target.id === next.id;
    if (!next.edit) {
      if (!same || target!.version !== next.version || target!.text !== text || target!.layout !== next.layout) void show(next);
      return;
    }
    const edit = live();
    if (!edit) {   // 还在取包 / 没取成：装上去那一刻才读字和选区，等的时候不用重来
      if (!target?.edit || target.id !== next.id || target.seat !== next.seat) void show(next);
      return;
    }
    const was = target!;
    target = next;
    if (was.seat !== next.seat || (!splicing && mirrored !== text)) retake();
    if (was.version !== next.version || was.layout !== next.layout) { const old = urls; urls = []; pictures.clear(); edit.renew(layout); free(old); }
    edit.freeze(editor.readOnly);
  }
  return {
    sync,
    shown: () => !!up && !host.hidden,
    editing: () => !!up?.edit && !host.hidden,
    focused: () => !!up?.edit && has(host),
    field: () => live()?.field ?? null,
    owns: (f) => f === live()?.field || f === formulaFace,
    formulaField: () => formulaFace,
    formula: () => live()?.formula ?? null,
    enableFormula: (on) => { formulaOn = on; live()?.formula.enable(on); },
    focus: (options) => { live()?.select(caretNow()); up?.page.focus(options); },
    selectAt: (x, y) => live()?.selectAt(x, y),
    caretRow: () => live()?.caretRow() ?? null,
    code: (same) => live()?.code(same) ?? null,
  };
}
