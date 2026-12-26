// Markdown 里写的地址 → 书里的哪一页（纯函数，不碰 DOM、不碰书）。created 2026-12-24 by Claude Code（会话 wxhw-md5）
//   照标准的相对地址读：相对这一页所在的文件夹；"./" "../" 照走；开头的 "/" = 书的根（pages/）；%20 这类转义解开。
//   大小写和 Unicode 写法不计较，和页的身份同一个口径（page-path.ts nameKey）。
//   找不到就是找不到：不去别的文件夹里替人猜一张顶上，只把同名的那一张的正确写法报出来，由人自己改。
import { nameKey, pathDir, pathName, splitPath } from "../project/page-path.ts";

export type PageTarget =
  /** 书里的一页（完整路径，照书里的写法）。 */
  | { kind: "page"; path: string }
  /** 带协议的地址（https: data: mailto: ……）。能不能取、能不能点由用的人定。 */
  | { kind: "url"; url: string }
  /** 书里没有。suggest = 书里恰好有一页同名的，从这一页该怎么写；没有、或者不止一页 = null。 */
  | { kind: "missing"; suggest: string | null };

const fullKey = (path: string): string => splitPath(path).map(nameKey).join("/");
const decoded = (s: string): string => { try { return decodeURIComponent(s); } catch { return s; } };   // 名字里自己带着 % 的（「100%.png」）照原样

/** 从 dir 这个文件夹出发走到哪；走出书外 = null。 */
function walk(dir: string, address: string): string | null {
  const out = address.startsWith("/") || !dir ? [] : splitPath(dir);
  for (const part of address.split("/")) {
    if (part === "" || part === ".") continue;
    if (part !== "..") out.push(part);
    else if (!out.pop()) return null;
  }
  return out.join("/");
}

/** 从 from 这一页写到 to 那一页的相对地址（原文里能直接用的写法：有空格、括号的套上尖括号）。 */
export function relativeAddress(from: string, to: string): string {
  const a = pathDir(from) ? splitPath(pathDir(from)) : [], b = splitPath(to);
  let same = 0;
  while (same < a.length && same < b.length - 1 && nameKey(a[same]!) === nameKey(b[same]!)) same++;
  const address = [...a.slice(same).map(() => ".."), ...b.slice(same)].join("/");
  return /[\s()<>]/.test(address) ? `<${address}>` : address;
}

const outside = (address: string): boolean => /^[a-z][a-z\d+.-]*:/i.test(address) || address.startsWith("//");
/** 地址（写在 from 这一页里）指着书里的哪一页；不是书里的 = null。 */
export type PageLookup = (address: string, from: string) => string | null;
/** 建一次，查很多次。 */
export function pageLookup(pages: Iterable<string>): PageLookup {
  const all = new Map<string, string>();
  for (const p of pages) { const key = fullKey(p); if (!all.has(key)) all.set(key, p); }
  const find = (wanted: string | null): string | undefined => (wanted ? all.get(fullKey(wanted)) : undefined);
  return (address, from) => { if (outside(address)) return null; const dir = pathDir(from); return find(walk(dir, decoded(address))) ?? find(walk(dir, address)) ?? null; };
}

export function resolvePageTarget(address: string, from: string, pages: Iterable<string>): PageTarget {
  if (outside(address)) return { kind: "url", url: address };
  const all = [...pages], hit = pageLookup(all)(address, from);
  if (hit) return { kind: "page", path: hit };
  const name = nameKey(pathName(decoded(address))), named = name ? all.filter((p) => nameKey(pathName(p)) === name) : [];
  return { kind: "missing", suggest: named.length === 1 ? relativeAddress(from, named[0]!) : null };
}
