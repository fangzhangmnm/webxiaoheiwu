// 页改名、搬家、分裂之后，正文里的图和链接还指着原来那一页（v4.0.24）。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
import { describe, it, eq, assert } from "./runner.mjs";
import { addressesIn, readdress } from "../src/markdown/readdress.ts";
import { compile } from "../src/markdown/compile.ts";
import { resolvePageTarget } from "../src/markdown/page-target.ts";
import { createProjectSession } from "../src/project/session.ts";

const found = (s) => addressesIn(s).map((a) => a.address);
/** 真解析器认出来的图和链接（按先后，去掉定义和重复的一段）。 */
const parsed = (s) => { const out = []; let last = null; const walk = (spans) => { for (const x of spans) { if (x.kind === "box" && x.box.type === "image") out.push(x.box.src); else if (x.kind === "box" && x.box.type === "table") [x.box.head, ...x.box.rows].flat().forEach((c) => { last = null; walk(c.spans); }); if (x.href !== undefined && x.href !== last) out.push(x.href); last = x.href ?? (x.kind === "hide" ? last : null); } }; walk(compile(s).spans); return out; };

describe("正文里的地址：找得和真解析器一样", () => {
  const same = ["![图](甲/1.png)", "字[链](甲.md)和![](<甲 乙/2 3.png> \"题\")", "[a](b(c)d.png)后", "\\[不是](x.png)", "`![码](1.png)` ![真](2.png)", "``a`![码](1.png)`` ![真](2.png)", "`没关 ![真](2.png)",
    "```\n![码](1.png)\n```\n![真](2.png)", "~~~md\n![码](1.png)\n```\n![码](1.png)\n~~~\n[真](2.png)", "- 项\n  ![图](3.png)\n\n> ![引](4.png)", "| 甲 | 乙 |\n|--|--|\n| ![](5.png) | [六](6.md) |", "![空]()", "[有空格](a b.png)", "![转义](a\\(b.png)", "- ```\n  ![码](1.png)\n  ```\n- ![真](7.png)"];
  for (const s of same) it(JSON.stringify(s).slice(0, 60), () => eq(JSON.stringify(found(s).filter(Boolean)), JSON.stringify(parsed(s).filter(Boolean))));
  it("链接定义", () => eq(found("看[图][1]\n\n[1]: 甲/1.png \"题\"\n").join(), "甲/1.png"));
});

describe("改地址", () => {
  const go = (text, was, now, moved, before) => { const map = new Map(moved); return readdress(text, { was, now, moved: map, before, after: before.map((p) => map.get(p) ?? p) }); };
  it("页改名：自己文件夹里的图跟着；别的字一个不变", () => {
    const r = go("前 ![甲](第三章/1.png \"题\") 后\n`![](第三章/1.png)`\n", "第三章.md", "终章.md", [["第三章.md", "终章.md"], ["第三章/1.png", "终章/1.png"]], ["第三章.md", "第三章/1.png"]);
    eq(r.text, "前 ![甲](终章/1.png \"题\") 后\n`![](第三章/1.png)`\n"); eq(r.count, 1);
  });
  it("原来的位置现在在哪：地址前、地址里、两处之间、末尾", () => {
    const s = "甲![](a/1.png)乙![](a/2.png)丙", r = go(s, "a.md", "很长.md", [["a.md", "很长.md"], ["a/1.png", "很长/1.png"], ["a/2.png", "很长/2.png"]], ["a.md", "a/1.png", "a/2.png"]);
    for (const ch of "甲乙丙") { eq(r.text[r.at(s.indexOf(ch))], ch); eq(r.at(s.indexOf(ch) + 1), r.text.indexOf(ch) + 1); }
    eq(r.at(s.indexOf("/1")), r.text.indexOf(")")); eq(r.at(0), 0); eq(r.at(s.length), r.text.length);
  });
  it("新名字有空格、括号：套上尖括号", () => eq(go("![](a/1.png)", "a.md", "新 名(1).md", [["a.md", "新 名(1).md"], ["a/1.png", "新 名(1)/1.png"]], ["a.md", "a/1.png"]).text, "![](<新 名(1)/1.png>)"));
  it("整支搬家：相对地址本来就还对，不碰", () => eq(go("![](a/1.png)", "a.md", "册/a.md", [["a.md", "册/a.md"], ["a/1.png", "册/a/1.png"]], ["a.md", "a/1.png", "册.md"]).count, 0));
  it("外站的、本来就断着的：不碰", () => eq(go("![](https://x.y/a/1.png) ![](没有.png)", "a.md", "b.md", [["a.md", "b.md"]], ["a.md"]).count, 0));
});

describe("书里", () => {
  const png = new Uint8Array([1, 2, 3]);
  /** 每一页的每个地址现在指着哪；改之前后比，图的身份用字节对象认。 */
  const targets = (s) => { const pages = [...s.project.contents.keys()], out = []; for (const p of pages) if (p.endsWith(".md")) for (const a of addressesIn(new TextDecoder().decode(s.project.contents.get(p)))) { const r = resolvePageTarget(a.address, p, pages); out.push(r.kind === "page" ? r.path : "断"); } return out.sort(); };
  const book = () => {
    const s = createProjectSession({ read: async () => null, write: async () => ({}) });
    s.create("书.webxiaoheiwu.zip", "第一章.md"); s.newChild("细节.md"); s.jump("第一章.md"); s.addBytesPage("图.png", png, { under: "第一章.md" }); s.newSibling("第二章.md"); s.drainMoved();
    s.jump("第一章.md"); s.setCurrentText("![](第一章/图.png) [细](第一章/细节.md) [二](第二章.md)"); s.jump("第一章/细节.md"); s.setCurrentText("![](图.png) [回](../第一章.md)"); s.jump("第二章.md"); s.setCurrentText("![借](第一章/图.png)");
    return s;
  };
  it("改名：自己的、子页的、别的页借用的都跟着；来回改两次回到原文", () => {
    const s = book(), first = [...s.project.contents].map(([k, v]) => k + new TextDecoder().decode(v)).sort().join("\n");
    s.rename("第一章.md", "序.md"); const r = s.followMoves(s.drainMoved());
    eq(r.count, 4); assert(!targets(s).includes("断"), targets(s).join()); eq(targets(s).filter((x) => x === "序/图.png").length, 3);
    s.rename("序.md", "第一章.md"); s.followMoves(s.drainMoved()); eq([...s.project.contents].map(([k, v]) => k + new TextDecoder().decode(v)).sort().join("\n"), first);
  });
  it("搬到别的页下面、连着搬两次再一起改：都不断", () => {
    const s = book(); s.archiveUnder("第一章.md", "第二章.md"); s.rename("第二章.md", "卷二.md"); s.followMoves(s.drainMoved());
    assert(!targets(s).includes("断"), targets(s).join()); assert(targets(s).includes("卷二/第一章/图.png"), targets(s).join());
  });
  it("废弃：图跟着进废弃，不断", () => { const s = book(); s.discard("第一章.md", "_废-"); s.followMoves(s.drainMoved()); assert(!targets(s).includes("断"), targets(s).join()); });
  it("只改图片页的名字：用着它的几页都跟着", () => { const s = book(); s.rename("第一章/图.png", "封面 图.png"); eq(s.followMoves(s.drainMoved()).count, 3); assert(!targets(s).includes("断"), targets(s).join()); });
});
