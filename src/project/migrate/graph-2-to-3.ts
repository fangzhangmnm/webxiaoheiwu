// graph.json 2.x → 3.0：页的身份从「全书唯一的名字」换成「从 pages/ 起的路径」（契约 = ai-docs/20261201-path-identity-contract.md）。
// created 2026-12-01 by Claude Fable 5.2
//   · 2.x：pages/ 平铺，一页一个文件；`tree`（嵌套数组，节点 = 名字 或 { name, children }）只记主干，不在 tree 里的页 = 散页；pages 表的键 = 文件名。
//   · 3.0：pages/ 是文件夹树（有孩子的页 = 文件 + 同名文件夹）；`trunk` = 主干上的根（顺序）；`order` = 每个文件夹里的顺序；pages 表的键 = 路径。
//   · 升级 = 按 tree 把子页的路径排到父页的文件夹下面。字和名字都不变，只有一种情况改名：同一层里不带扩展名同名（`夏音.txt` / `夏音.jpg`，
//     3.0 不许）→ 正文页留原名，别的加四位后缀；改了谁列在 renamed 里，由宿主弹框问人（user 12-01「可以」：不点就只读打开）。
//   · 纯函数、结果只由输入决定（后缀从旧名字算，不用随机数）。输入要先规范好：tree 里的名字、pages 的键、links / cover 的值都是同一套写法，且每个都有文件（format.ts 读旧书时先做）。
import { pageStem, joinPath, siblingKey, nodeExt } from "../page-path.ts";

type V2Node = string | { name: string; children?: V2Node[] };
const nameOf = (n: V2Node): string => (typeof n === "string" ? n : n.name);
const kidsOf = (n: V2Node): V2Node[] => (typeof n === "string" ? [] : (n.children ?? []));

/** 旧名字 → 四位十六进制（FNV-1a）；salt 用来在后缀也撞上时换一个。 */
function hex4Of(name: string, salt: number): string {
  let h = 0x811c9dc5 ^ salt;
  for (let i = 0; i < name.length; i++) { h ^= name.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return ((h >>> 0) & 0xffff).toString(16).padStart(4, "0");
}

export interface Graph2Upgrade {
  /** 3.0 形状的 graph.json。 */
  json: Record<string, unknown>;
  /** 旧页名 → 路径（每一页都有）。 */
  paths: Map<string, string>;
  /** 读进来时改了名的页（from = 旧页名，to = 新路径）；没有 = 空。 */
  renamed: { from: string; to: string }[];
}

export function upgradeGraph2(json: Record<string, unknown>): Graph2Upgrade {
  const pages = (json.pages && typeof json.pages === "object" && !Array.isArray(json.pages) ? json.pages : {}) as Record<string, Record<string, unknown>>;
  const tree = (Array.isArray(json.tree) ? json.tree : []) as V2Node[];
  const inTree = new Set<string>();
  const mark = (nodes: V2Node[]) => { for (const n of nodes) { inTree.add(nameOf(n)); mark(kidsOf(n)); } };
  mark(tree);
  const loose = Object.keys(pages).filter((n) => !inTree.has(n)).sort();

  const paths = new Map<string, string>();
  const renamed: { from: string; to: string }[] = [];
  const order: Record<string, string[]> = {};
  /** 一层：给每个旧名字定这一层里的文件名（撞了的加后缀），记下路径。返回 旧名字 → 这一层里的文件名。 */
  const place = (names: string[], dir: string): Map<string, string> => {
    const taken = new Set<string>();
    const seg = new Map<string, string>();
    const first = [...names].sort((a, b) => Number(nodeExt(a) !== "txt") - Number(nodeExt(b) !== "txt"));   // 稳定：正文页先占名字，同类之间照原来的先后
    for (const n of first) {
      let s = n;
      if (taken.has(siblingKey(s))) {
        const ext = nodeExt(n), stem = pageStem(n), tail = ext ? n.slice(stem.length) : "";
        for (let salt = 0; ; salt++) { s = `${stem}-${hex4Of(n, salt)}${tail}`; if (!taken.has(siblingKey(s))) break; }
        renamed.push({ from: n, to: joinPath(dir, s) });
      }
      taken.add(siblingKey(s)); seg.set(n, s); paths.set(n, joinPath(dir, s));
    }
    return seg;
  };
  const walk = (nodes: V2Node[], dir: string) => {
    const seg = place(nodes.map(nameOf), dir);
    order[dir] = nodes.map((n) => seg.get(nameOf(n))!);
    for (const n of nodes) if (kidsOf(n).length) walk(kidsOf(n), joinPath(dir, pageStem(seg.get(nameOf(n))!)));
  };
  // 根这一层：主干上的根和散页共用一个重名范围（契约 §1 第 5 条）
  const rootSeg = place([...tree.map(nameOf), ...loose], "");
  const trunk = tree.map((n) => rootSeg.get(nameOf(n))!);
  for (const n of tree) if (kidsOf(n).length) walk(kidsOf(n), pageStem(rootSeg.get(nameOf(n))!));

  const newPages: Record<string, Record<string, unknown>> = {};
  for (const [name, meta] of Object.entries(pages)) {
    const m: Record<string, unknown> = { ...(meta && typeof meta === "object" ? meta : {}) };
    if (Array.isArray(m.links)) m.links = (m.links as unknown[]).flatMap((l) => (typeof l === "string" && paths.has(l) ? [paths.get(l)!] : []));
    newPages[paths.get(name)!] = m;
  }
  const out: Record<string, unknown> = { ...json, version: 3, minor: 0, patch: 0, trunk, order, pages: newPages };
  delete out.tree;
  if (typeof json.cover === "string") { const c = paths.get(json.cover); if (c) out.cover = c; else delete out.cover; }
  return { json: out, paths, renamed };
}
