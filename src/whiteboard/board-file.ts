// 白板存成什么样：一张普通的 PNG，原稿（白板引擎交出来的整包字节）藏在同一个文件里（工单 pictures-2；仓主 2026-12-26 同意「原稿藏在同一个文件里」）。纯函数。
//   created 2026-12-26 by Claude Code（会话 wxhw-kb5）
//   · 原稿 = PNG 的一个私有块 `wbDK`：1 个字节（1 = 图是照这份原稿画的，0 = 原稿比图新，图还没重画），后面是引擎的字节，原样。
//     引擎的字节自己认得自己（开头 "pwa-wb"），格式说明 = ScratchPad 仓 ai-docs/20261210-deck-format.md。
//     块名照 PNG 规范取：头两个字母小写 = 可有可无的、私有的；末一个大写 = 别的软件改过像素之后不许留着它（改过的图和原稿对不上了）。
//   · 图上几个像素对纸上 1 px = 标准的 `pHYs`（每米多少像素，1 px = 1/96 英寸）。正文里照它排大小，Word 这些也认。
//   · 两块都放在像素（IDAT）前面：正文里排图时读到像素就停，不用把整个文件走一遍。
import { crc32 } from "@internal/gallery";

export interface BoardFile {
  /** 引擎的字节。 */
  deck: Uint8Array;
  /** 图是照这份原稿画的。false = 上次没来得及画（没点「完成」就关了），图里少几笔。 */
  drawn: boolean;
  /** 图在纸上多大（CSS px）；文件里没写 = null。 */
  size: { w: number; h: number } | null;
}
const DECK = "wbDK", DENSITY = "pHYs", INCH = 0.0254;
const isPng = (b: Uint8Array): boolean => b.length > 33 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const view = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** 像素之前的每一块；最后给出像素从哪开始。读不通 = null。 */
function head(png: Uint8Array): { chunks: { type: string; from: number; to: number }[]; pixels: number } | null {
  if (!isPng(png)) return null;
  const v = view(png), chunks: { type: string; from: number; to: number }[] = [];
  for (let at = 8; at + 12 <= png.length;) {
    const to = at + 12 + v.getUint32(at), type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    if (type === "IDAT") return { chunks, pixels: at };
    if (to > png.length) return null;
    chunks.push({ type, from: at, to }); at = to;
  }
  return null;
}
/** 是白板就给出原稿；普通的图 = null。 */
export function readBoard(png: Uint8Array): BoardFile | null {
  const found = head(png), deck = found?.chunks.find((c) => c.type === DECK);
  if (!found || !deck || deck.to - deck.from < 13) return null;
  const v = view(png), size = found.chunks.find((c) => c.type === DENSITY), perMetre = size && png[size.to - 5] === 1 ? v.getUint32(size.from + 8) : 0, ratio = perMetre * INCH / 96;
  return { deck: png.slice(deck.from + 9, deck.to - 4), drawn: png[deck.from + 8] === 1, size: ratio ? { w: v.getUint32(16) / ratio, h: v.getUint32(20) / ratio } : null };
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length), v = view(out);
  v.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8); v.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}
/** 把原稿放进 png（原来有的换掉），像素不动。ratio = 图上几个像素对纸上 1 px；不给 = 照文件里原来写的。 */
export function writeBoard(png: Uint8Array, { deck, drawn, ratio }: { deck: Uint8Array; drawn: boolean; ratio?: number }): Uint8Array {
  const found = head(png);
  if (!found) throw new Error("not a PNG");
  const data = new Uint8Array(1 + deck.length); data[0] = drawn ? 1 : 0; data.set(deck, 1);
  const kept = found.chunks.filter((c) => c.type !== DECK && !(ratio && c.type === DENSITY)).map((c) => png.subarray(c.from, c.to)), density = new Uint8Array(9);
  if (ratio) { const v = view(density), perMetre = Math.round(ratio * 96 / INCH); v.setUint32(0, perMetre); v.setUint32(4, perMetre); density[8] = 1; }
  const parts = [png.subarray(0, 8), ...kept, ...(ratio ? [chunk(DENSITY, density)] : []), chunk(DECK, data), png.subarray(found.pixels)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
/** 还没画过图的新白板先用它垫着：1×1 的白点。 */
export const BLANK_PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGP4DwABAQEAsTj2FAAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
