// 正文里用着哪些图片页（纯函数，不碰 DOM）。created 2026-12-26 by Claude Code（会话 wxhw-kb5；仓主「贴图管理 同意」：侧栏不逐张列，只写「配图 3」，没用到的单独列出来）
//   用没用着 = 现算的，不存进书：正文里写着它的地址就是用着。所以把那一行删掉、撤销回来，目录跟着变。
import { nodeKind } from "../project/format.ts";
import { childDir, dirKey, pathDir } from "../project/page-path.ts";
import { pageLookup } from "./page-target.ts";
import { addressesIn } from "./readdress.ts";

const seen = new WeakMap<Uint8Array, readonly string[]>();   // 一页的字没换过就不用重找（改字 = 换一份字节）
function written(bytes: Uint8Array): readonly string[] {
  let hit = seen.get(bytes);
  if (!hit) { const text = new TextDecoder().decode(bytes); seen.set(bytes, hit = text.includes("](") || text.includes("]:") ? addressesIn(text).map((a) => a.address) : []); }
  return hit;
}

/** 配图：在某张 Markdown 页的文件夹里，而且有正文用着它。别处的图片页（顶层的、纯文本页下面的）照旧是单独的一页。 */
export function figuresIn(contents: ReadonlyMap<string, Uint8Array>): Set<string> {
  const pages = [...contents.keys()], out = new Set<string>();
  const texts = pages.filter((p) => nodeKind(p) === "md"), folders = new Set(texts.map((p) => dirKey(childDir(p))));
  if (!texts.length || !pages.some((p) => nodeKind(p) === "image")) return out;
  const at = pageLookup(pages);
  for (const page of texts) for (const address of written(contents.get(page)!)) {
    const hit = at(address, page);
    if (hit && nodeKind(hit) === "image" && folders.has(dirKey(pathDir(hit)))) out.add(hit);
  }
  return out;
}
