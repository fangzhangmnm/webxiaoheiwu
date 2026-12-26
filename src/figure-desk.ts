// 贴图进正文（v4.0.25，工单 pictures-1）：粘贴、拖进来、选文件 → 问多大 → 放进这一页的文件夹 → 光标处写上 ![](第三章/图1.png)。created 2026-12-26 by Claude Code（会话 wxhw-kb5）
//   仓主 2026-12-26 同意的三条：短边 1080 以内原样进，再大才问，Ctrl+Shift+V 每次都问；图跟着页的文件夹走，自动起名；同一页里字节完全相同的只存一份，像的只提示。
//   撤销退掉的是正文里那一行；图还在文件夹里，侧栏列在「正文里没用到的图」，由人删。
import type { ProjectMode } from "./project/mode.ts";
import type { Field } from "./input/field.ts";
import { deviceKvGet, deviceKvSet } from "./device-kv.ts";
import { reportError } from "./error-badge.ts";
import { faceOf, keepsSize, likeness, LOOKS_SAME, NotAnImageError, readFigure, shrinkFigure, type Figure } from "./image/import-image.ts";
import { FIGURE_SHORT, fitShort, importPageName, isFatGif, sniffImageSize } from "./image/policy.ts";
import { t } from "./i18n/index.ts";
import { relativeAddress } from "./markdown/page-target.ts";
import { nodeKind } from "./project/format.ts";
import { nodeDisplayName } from "./project/naming.ts";
import { openChoiceSheet, openConfirmSheet, openInputSheet, withBusy, type Choice } from "./sheets.ts";

export interface FigureDeskDeps {
  project: ProjectMode;
  /** 正文现在往哪写（编辑面、原文框、逐段的框）；null = 光标在公式里，或者现在写不了。 */
  body(): Field | null;
  focusBody(): void;
  setStatus(text: string, opts?: { error?: boolean }): void;
  humanSize(bytes: number): string;
  /** 图加进来了：侧栏重画。 */
  added(): void;
}
/** 记住上次选的短边：0 = 原样。没选过 = 1080。 */
const KV_SHORT = "figureShort";

export function createFigureDesk(d: FigureDeskDeps) {
  /** 现在这一页的正文里放得下图：书里的 Markdown 页，没锁。 */
  const takes = (): boolean => { const page = d.project.active() ? d.project.current() : null; return !!page && nodeKind(page) === "md" && d.project.canEdit(); };

  /** 问多大。返回短边（0 = 原样）；取消 = null。 */
  async function askSize(figures: readonly Figure[]): Promise<number | null> {
    const one = figures.length === 1 ? figures[0]! : null, size = ({ w, h }: { w: number; h: number }): string => `${w}×${h}`;
    const largest = Math.max(...figures.map((f) => Math.min(f.w, f.h)));
    const kept = Number(deviceKvGet(KV_SHORT) ?? FIGURE_SHORT), last = Number.isInteger(kept) && kept >= 0 ? kept : FIGURE_SHORT;
    const to = (short: number): Choice<number> => ({ label: t("fig.toShort", { n: short }) + (one ? ` · ${size(fitShort(one, short))}` : ""), value: short, primary: last === short });
    const shorts = [...new Set([FIGURE_SHORT, last])].filter((n) => n > 0 && n < largest).sort((a, b) => b - a);
    const asking = openChoiceSheet<number>(t("fig.sizeTitle"), one ? `${size(one)} · ${d.humanSize(one.bytes.length)}` : t("fig.sizeMany", { n: figures.length }), [
      ...shorts.map(to),
      { label: t("fig.asIs") + (one ? ` · ${size(one)}` : ""), value: 0, primary: last === 0 || !shorts.includes(last) },
      { label: t("fig.custom"), value: -1 },
    ]);
    document.querySelector<HTMLElement>("#sheetChoices .primary")?.focus();   // 回车 = 上次那一种
    const picked = await asking;
    let short = picked;
    if (picked === -1) {
      const typed = await openInputSheet(t("fig.customTitle"), { message: t("fig.customHint"), defaultValue: String(last || Math.min(FIGURE_SHORT, largest)) });
      if (typed == null) return null;
      short = Math.round(Number(typed.trim()));
      if (!(short >= 16)) { d.setStatus(t("fig.customBad"), { error: true }); return null; }
    }
    if (short != null) deviceKvSet(KV_SHORT, String(short));
    return short;
  }

  /** 放进来的这几张和这一页原来的哪张像：只说一声。解码要一会儿，写完正文再比。 */
  const faces = new WeakMap<Uint8Array, Promise<Float64Array>>();
  const face = (bytes: Uint8Array): Promise<Float64Array> => { let f = faces.get(bytes); if (!f) faces.set(bytes, f = faceOf(bytes)); return f; };
  async function hintAlike(page: string, fresh: readonly string[], older: readonly string[]): Promise<void> {
    const s = d.project.session(), shape = (b: Uint8Array): number => { const x = sniffImageSize(b); return x ? Math.log(x.w / x.h) : NaN; };
    if (!s) return;
    for (const path of fresh) for (const other of older) {
      const a = s.bytesOf(path), b = s.bytesOf(other);
      if (!a || !b || !(Math.abs(shape(a) - shape(b)) < 0.03)) continue;
      if (likeness(await face(a), await face(b)) <= LOOKS_SAME) continue;
      if (d.project.session() === s && d.project.current() === page) d.setStatus(t("fig.alike", { a: nodeDisplayName(path), b: nodeDisplayName(other) }));
      return;
    }
  }

  const link = (path: string): string => `![](${relativeAddress(d.project.current()!, path)})`;
  /** 存进这一页的文件夹，地址写在光标处。放不进去 = null，什么都没动。 */
  function place(items: Parameters<ProjectMode["addFigures"]>[0]): { path: string; twin: boolean }[] | null {
    const field = takes() ? d.body() : null, put = field && d.project.addFigures(items);
    if (!put) return null;
    field.insert(put.map(({ path }) => link(path)).join("\n"));
    d.added();
    return put;
  }

  /** 把这几张图放进正文（光标处）。ask = 不管多大都问。named = 文件自己的名字留着；粘贴的位图没有名字。返回放进去没有。 */
  async function insert(files: readonly Blob[], { ask = false } = {}): Promise<boolean> {
    if (!takes()) return false;
    if (!d.body()) { d.setStatus(t("fig.notHere"), { error: true }); return false; }
    const page = d.project.current()!, bad: string[] = [], read: { name: string | null; figure: Figure }[] = [];
    const nameOf = (f: Blob): string | null => { const n = f instanceof File ? f.name : ""; return !n || /^image\.(png|jpe?g|gif|webp)$/i.test(n) ? null : n; };   // 浏览器给粘贴的位图一律起名 image.png
    for (const f of files) {
      try { read.push({ name: nameOf(f), figure: await readFigure(f) }); }
      catch (e) { if (!(e instanceof NotAnImageError)) reportError(e, "warning"); bad.push(nameOf(f) ?? "?"); }
    }
    if (bad.length) d.setStatus(t("img.notImage", { name: bad.join(", ") }), { error: true });
    let figures = read;
    const still = figures.filter((x) => !keepsSize(x.figure));
    if (still.length && (ask || still.some((x) => Math.min(x.figure.w, x.figure.h) > FIGURE_SHORT))) {
      const short = await askSize(still.map((x) => x.figure));
      if (short == null) return false;
      if (short) figures = await withBusy(t("img.making"), () => Promise.all(figures.map(async (x) => ({ ...x, figure: await shrinkFigure(x.figure, short) }))));
    }
    const keep: typeof figures = [];
    for (const x of figures) {
      if (x.figure.type === "gif" && isFatGif(x.figure.bytes.length) && !(await openConfirmSheet(t("img.fatGifTitle"), t("img.fatGifMsg", { name: x.name ?? "GIF", size: d.humanSize(x.figure.bytes.length) }), { okLabel: t("img.fatGifOk") }))) continue;
      keep.push(x);
    }
    if (!keep.length || !takes() || !d.body() || d.project.current() !== page) return false;   // 问的时候换了页、上了锁：不往别的页里写
    const s = d.project.session()!, older = s.treeChildrenOf(page).filter((n) => nodeKind(n) === "image");
    d.focusBody();
    const put = place(keep.map(({ name, figure }) => ({ name: name && importPageName(name, figure.ext, ""), ext: figure.ext, bytes: figure.bytes })));
    if (!put) return false;
    const here = d.project.current()!;
    const twins = put.filter((x) => x.twin), one = keep.length === 1 ? keep[0]!.figure : null;
    d.setStatus(twins.length === put.length ? t("fig.twin", { name: nodeDisplayName(twins[0]!.path) }) : one ? t("fig.added", { name: nodeDisplayName(put[0]!.path), w: one.w, h: one.h, size: d.humanSize(one.bytes.length) }) : t("fig.addedMany", { n: put.length }));
    const fresh = [...new Set(put.filter((x) => !x.twin).map((x) => x.path))].filter((p) => !older.includes(p));
    if (fresh.length && older.length) void hintAlike(here, fresh, older).catch((e: unknown) => reportError(e, "warning"));
    return true;
  }
  return { takes, link, place, insert };
}
export type FigureDesk = ReturnType<typeof createFigureDesk>;
