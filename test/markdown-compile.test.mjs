// Markdown 的编译（src/markdown/compile.ts）。created 2026-12-24 by Claude Code（会话 wxhw-md4）
//   ① CommonMark 规范自带的 652 个例子（和规范不一样的逐条列着）② 方言各一组 ③ 一行归谁（markdown-paper 工单第 2 刀）④ 几篇照着真稿的结构新编的 ⑤ 随机文本核不变量
import { readFileSync } from "node:fs";
import { describe, it, eq, assert } from "./runner.mjs";
import { compile } from "../src/markdown/compile.ts";
import { isActionLine, ACTION_RULES } from "../src/adv/speaker.ts";

// ── 把编译结果写成看得懂的一行行 ──
//   「列 记号 角色 | 字」：列 = 前导空白有几列（0 不写），记号 = 行首的 > - 3.，照原文；字里藏起来的不出现，{属性:字}，⟦盒子⟧
function draw(src) {
  const { lines, spans } = compile(src);
  const text = (from, to, ss) => {
    let out = "", p = from;
    for (const s of ss) {
      if (s.to <= from || s.from >= to) continue;
      out += src.slice(p, s.from);
      if (s.kind === "text") out += `{${s.attrs.join("+")}${s.href != null ? " " + s.href : ""}:${src.slice(s.from, s.to)}}`;
      else if (s.kind === "box") {
        const b = s.box, wrap = s.attrs ? `${s.attrs.join("+")}${s.href != null ? " " + s.href : ""}:` : "";
        out += b.type === "char" ? b.text : `⟦${wrap}${b.type === "math" ? (b.display ? "$$" : "$") + b.tex.replaceAll("\n", "⏎") : b.type === "image" ? `图${b.block ? "独占" : ""} ${b.src} “${b.alt}”${b.title ? ` ${b.title}` : ""}`
          : b.type === "rule" ? b.mark.repeat(3) : b.type === "check" ? (b.done ? "x" : " ") : b.type === "break" ? "br"
            : `表 ${b.align.map((a) => ({ left: "左", right: "右", center: "中" })[a] ?? "空").join("")} ${[b.head, ...b.rows].map((r) => r.map((c) => text(c.from, c.to, c.spans)).join("|")).join(" / ")}`}⟧`;
      }
      p = s.to;
    }
    return out + src.slice(Math.min(p, to), to);
  };
  let covered = 0;
  const rows = [];
  for (const l of lines) {
    if (l.from < covered) continue;   // 上面那个盒子占着
    const box = spans.find((s) => s.kind === "box" && s.from >= l.from && s.from < l.to && s.to > l.to);
    if (box) covered = box.to;
    const head = `${l.column || ""}${l.heads.map((h) => h.text).join("")}`;
    const r = l.role, role = { text: "", blank: "", heading: "h" + r.level, underline: "=" + r.level, rule: "", code: `code${{ open: "[" + r.lang, body: "", close: "]" }[r.part]}`, math: "", table: "", html: "html", definition: "def" }[r.type];
    rows.push([[head, role].filter(Boolean).join(" "), text(l.start, l.to, spans)].filter(Boolean).join(" | "));
  }
  return rows.join("\n");
}
const same = (src, expected) => {
  const a = draw(src).split("\n"), b = expected.split("\n");
  for (let i = 0; i < Math.max(a.length, b.length); i++) eq(a[i], b[i], `第 ${i + 1} 行`);
};
const plain = (src) => { const { lines, spans } = compile(src); eq(spans.length, 0, JSON.stringify(src)); assert(lines.every((l) => l.role.type === "text" || l.role.type === "blank"), JSON.stringify(src)); };

// ── ① CommonMark ──
//   两边都化成「看得见的每个字 + 它的属性、链接、标题级别 / 代码、套着的引用和列表」再比；空白不比（代码块里的比）。

const ATTRS = ["strong", "em", "code"];
const readable = (url) => { try { return decodeURI(url); } catch { return url; } };   // 规范的 HTML 里网址是百分号编码过的，编译给的是原样的：两边都还原了比
function fromCompile(markdown) {
  const src = markdown.replace(/\n$/, ""), { lines, spans } = compile(src), out = [];
  const nests = new Map();   // 每一行套在哪些引用和列表项里：上面那一行的，加上自己行首的记号
  let k = 0, skipTo = 0, above = null, block = [];
  for (const l of lines) {
    const own = l.heads.map((h) => (h.type === "quote" ? ">" : /\d/.test(h.text) ? parseInt(h.text, 10) : "-")), nested = [];
    for (const n of nests.get(l.owner) ?? []) if (n !== ">") nested.push(n); else if (own[0] === ">") nested.push(own.shift());
    for (const n of own) { nested.push(n); if (n !== ">") out.push("• " + nested.join("")); }
    // 代码块、HTML 块里面的行跟着开头那一行：开头写在 - 后面的，里面的也在那个 - 里
    if (l.role.type === "code" ? l.role.part === "open" : l.role.type === "html" && !(above?.role.type === "html" && !l.heads.some((h) => h.type === "item"))) block = nested;
    else if (l.role.type === "code" || l.role.type === "html") nested.splice(0, nested.length, ...block);
    above = l;
    nests.set(l.from, nested);
    const nest = nested.join("");
    if (l.role.type === "definition") continue;   // 规范让它整行消失，这里照原文
    const role = l.role.type === "heading" ? "h" + l.role.level : l.role.type === "code" ? "pre:" + l.role.lang : "";
    for (let i = Math.max(l.start, skipTo); i < l.to; i++) {
      while (k < spans.length && spans[k].to <= i) k++;
      const s = spans[k] && spans[k].from <= i ? spans[k] : null;
      if (s?.kind === "hide") continue;
      const style = `${nest} ${role} ${ATTRS.filter((a) => s?.attrs?.includes(a))} ${readable(s?.href ?? "")}`;
      let chars = src[i];
      if (s?.kind === "box") {
        skipTo = s.to; i = s.to - 1;
        if (s.box.type !== "char") { out.push(`[${s.box.type}${s.box.type === "image" ? ` ${readable(s.box.src)} ${s.box.title}` : ""}] ${style}`); continue; }
        chars = s.box.text;
      }
      for (const c of chars.split("")) if (c.trim() || role.startsWith("pre")) out.push(`${c} ${style}`);
    }
  }
  return out.join("\n");
}
function fromHtml(html) {
  const decode = (t) => t.replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const out = [], nest = [], lists = [], attrs = [];
  let role = "", href = "";
  const style = () => `${nest.join("")} ${role} ${ATTRS.filter((a) => attrs.includes(a))} ${href}`;
  for (const [all, close, tag, rest, text] of html.matchAll(/<(\/?)([a-z]+\d?)((?:\s+[a-z]+="[^"]*")*)\s*\/?>|([^<]+|<)/g)) {
    if (text != null) { for (const c of decode(text).split("")) if (c.trim() || (role.startsWith("pre") && c !== "\n")) out.push(`${c} ${style()}`); continue; }
    const get = (name) => new RegExp(`\\s${name}="([^"]*)"`).exec(rest)?.[1] ?? "", open = !close;
    const flip = (a) => (open ? attrs.push(a) : attrs.splice(attrs.lastIndexOf(a), 1));
    if (tag === "blockquote") open ? nest.push(">") : nest.pop();
    else if (tag === "ul") open ? lists.push("-") : lists.pop();
    else if (tag === "ol") open ? lists.push(Number(get("start") || 1)) : lists.pop();
    else if (tag === "li" && !open) nest.pop();
    else if (tag === "li") { nest.push(lists.at(-1)); if (lists.at(-1) !== "-") lists[lists.length - 1]++; out.push("• " + nest.join("")); }
    else if (tag === "pre") role = open ? "pre:" : "";
    else if (tag === "code" && role.startsWith("pre")) role = "pre:" + (open ? decode(get("class")).replace("language-", "") : "");
    else if (tag === "code" || tag === "em" || tag === "strong") flip(tag);
    else if (/^h\d$/.test(tag)) role = open ? tag : "";
    else if (tag === "hr") out.push(`[rule] ${style()}`);
    else if (tag === "a") href = open ? readable(decode(get("href"))) : "";
    else if (tag === "img") out.push(`[image ${readable(decode(get("src")))} ${decode(get("title"))}] ${style()}`);
    else if (tag !== "p" && tag !== "br") out.push(all);   // 例子里原样透出来的 HTML
  }
  return out.join("\n");
}

// 和规范不一样的例子，照为什么分组。多一个、少一个都红：升级解析器、改方言时在这里对账。
const DIFFERENT = {
  "四格缩进不是代码，是深一层的字": [1, 2, 3, 5, 6, 7, 8, 18, 36, 48, 69, 85, 100, 107, 110, 111, 112, 114, 115, 116, 117, 118, 134, 183, 211, 225, 231, 236, 252, 253, 254, 264, 270, 271, 272, 273, 274, 278, 286, 287, 288, 289, 309, 313],
  "没有惰性续行：没写 > 的不在引用里，没缩进的不在列表项里": [93, 232, 233, 247, 250, 251, 290, 292, 293],
  "列不一样就是另一段：标题、链接、链接定义、行尾换行都不接过去；> 自己的列也算": [49, 70, 82, 84, 86, 87, 193, 217, 238, 259, 510, 541, 637],
  "列比它大就归它：不用够到记号后面的字那么深": [255, 257, 260, 276, 280, 295, 297, 310, 311, 312],
  "比开头那一行靠左就离开了代码块": [131, 132, 133, 136],
  "HTML 照原文露出来，不当标签": [21, 31, 201, 344, 475, 476, 477, 494, 524, 536, 642, 643,
    148, 149, 150, 151, 153, 154, 155, 159, 160, 161, 162, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176, 178, 184, 185, 186, 187, 188, 189, 190, 191,
    613, 614, 615, 616, 623, 630, 631],
  "\\[ … \\] 是公式": [12],
  "没有字的链接照原文，不整个消失": [484, 487],
  "不常用的字符引用照原文": [25],
};

describe("markdown/compile · CommonMark 0.31.2 自带的例子", () => {
  const spec = JSON.parse(readFileSync(new URL("./fixtures/commonmark/spec-0.31.2.json", import.meta.url), "utf8"));
  it("652 个例子：看得见的字、属性、链接、标题、代码、引用和列表都和规范的 HTML 一样，除了列着的", () => {
    const listed = new Set(Object.values(DIFFERENT).flat()), wrong = [], fixed = [];
    for (const e of spec) {
      const ok = fromCompile(e.markdown) === fromHtml(e.html);
      if (!ok && !listed.has(e.example)) wrong.push(`${e.example}（${e.section}）`);
      if (ok && listed.has(e.example)) fixed.push(e.example);
    }
    eq(spec.length, 652);
    eq(wrong.join(" "), "", "没列着却不一样");
    eq(fixed.join(" "), "", "列着却已经一样，从表里拿掉");
  });
});

// ── ② 方言 ──

describe("markdown/compile · 方言", () => {
  it("没有标记的稿子：spans 为空，每一行都是 text / blank；一个回车就是一行", () => {
    plain("");
    plain("　　他把伞收起来，雨还在下。\n“你来了。”她说。\n\n第二段，3 * 4 = 12，a_b_c，好的~ 哈哈~~~\n");
    plain("没有空格的不算：#标签 1.第一 -横杠\n#标签\n1.第一\n-横杠\n（1）第一\n1）第一\n1、第一");
    eq(compile("一\n二\n").lines.length, 3);
  });
  it("公式四种写法：行内 $ 和 \\(；独立 $$ 和 \\[", () => {
    same("设 $x^2$ 和 \\(a+b\\) 相等", "设 ⟦$x^2⟧ 和 ⟦$a+b⟧ 相等");
    same("所以$$a=b$$，\\[c\\]完", "所以⟦$$a=b⟧，⟦$$c⟧完");
    same("$$ a = b $$\n\\[ c \\]", "⟦$$a = b⟧\n⟦$$c⟧");
    same("推出\n$$\na &= b \\\\\n&= c\n$$\n于是\n\\[\n\\frac12\n\\]", "推出\n⟦$$a &= b \\\\⏎&= c⟧\n于是\n⟦$$\\frac12⟧");
    const { spans } = compile("$$a$$\n字 $$a$$");
    eq(spans.map((s) => s.box.block).join(), "true,false");
  });
  it("公式里的 * _ \\ 不当标记；公式能待在强调、标题、引用、列表里", () => {
    same("$a_1 * b_2 * c$ 和 \\(\\{x\\}\\)", "⟦$a_1 * b_2 * c⟧ 和 ⟦$\\{x\\}⟧");
    same("**设 $x$**", "{strong:设 }⟦strong:$x⟧");
    same("## 证 $x$\n> $$\n> a\n> b\n> $$\n- 项\n  \\[\n  c\n  \\]", "h2 | 证 ⟦$x⟧\n> | ⟦$$a⏎b⟧\n- | 项\n2 | ⟦$$c⟧");
  });
  it("不是公式的 $：价钱、关不上的、里面空的、隔着反引号的、转义的", () => {
    plain("从 $20 涨到 $30。\n一共 $ 5 和 $ 6\n只有一个 $x\n$$\n没关上\n\n$$ $$");
    same("$a `b$` c", "$a {code:b$} c");
    same("\\$x$ 和 $y\\$", "$x$ 和 $y$");
  });
  it("$$ 中间隔了空行就不是一个公式（漏关一个不会吃掉后面整页）", () => {
    same("$$\na\n\n下一段\n$$\nb\n$$", "$$\na\n\n下一段\n⟦$$b⟧");
  });
  it("强调挨着中文标点也关得上", () => {
    same("**重点：**后面\n**“引号”**后面，说**“你好”**了\n~~删掉，~~后面\n*（小声）*说", "{strong:重点：}后面\n{strong:“引号”}后面，说{strong:“你好”}了\n{strike:删掉，}后面\n{em:（小声）}说");
    same("***粗斜***和**粗*斜*粗**", "{strong+em:粗斜}和{strong:粗}{strong+em:斜}{strong:粗}");
    plain("** 两边有空格 **，2 ** 3 ** 4，snake_case_name，中_文_字");
  });
  it("--- 和 *** 都是分隔线，分开记；--- 紧跟在一段字下面是标题的下划线", () => {
    same("共同看的\n\n---\n话\n***\n下一拍\n___", "共同看的\n\n⟦---⟧\n话\n⟦***⟧\n下一拍\n⟦___⟧");
    same("一行字\n===\n一行\n**又一行**\n---\n后面", "h1 | 一行字\n=1\nh2 | 一行\nh2 | {strong:又一行}\n=2\n后面");
    same("- 项\n  ---\n- 项\n---", "- h2 | 项\n2 =2\n- | 项\n⟦---⟧");
    same("> 引\n---\n字\n  ===\n[名]: a\n===", "> | 引\n⟦---⟧\n字\n2 | ===\ndef | [名]: a\n===");
  });
  it("[方括号] 没有指向就是普通字，动作行照 isActionLine 认得出", () => {
    const isAction = (line) => isActionLine(line, new Set(ACTION_RULES)), actions = "[她看向窗外]\n（停了一下）\n〔沉默〕";
    plain(actions + "\n[按钮][] [甲][乙] [^1]\n\n[^1]: 脚注");
    for (const line of compile(actions).lines) assert(isAction(actions.slice(line.from, line.to)));
    same("*她看向窗外*", "{em:她看向窗外}");   // 星号的动作行：斜体，原文还在，isActionLine 照样认
    assert(isAction("*她看向窗外*"));
  });
  it("链接：写在后面的网址、文里的定义、尖括号；链接里的强调；网址照原文给", () => {
    same("[字](a.txt \"题\") [**粗**字](<有 空格.txt>) [空][] ![](b)", "{link a.txt:字} {strong+link 有 空格.txt:粗}{link 有 空格.txt:字} [空][] ⟦图 b “”⟧");
    same("[甲][名] [名] [外 [名] 内]\n\n[名]: https://a.b \"题\"", "{link https://a.b:甲} {link https://a.b:名} [外 {link https://a.b:名} 内]\n\ndef | [名]: https://a.b \"题\"");
    same("<https://a.b> <me@a.b>", "{link https://a.b:https://a.b} {link mailto:me@a.b:me@a.b}");
    same("[](a.txt)", "[](a.txt)");
  });
  it("正文里直接写的网址是普通字，尖括号括起来的才是链接", () => {
    plain("见 https://a.b/c?x=1，然后。www.a.com，me@a.b 和 a.com");
  });
  it("图：独占一行 / 夹在字里 / 包在链接里", () => {
    same("![伞](伞.png \"题\")\n前 ![](a%20b.png) 后\n> [![伞](伞.png)](http://a.b)", "⟦图独占 伞.png “伞” 题⟧\n前 ⟦图 a%20b.png “”⟧ 后\n> | ⟦link http://a.b:图独占 伞.png “伞”⟧");
  });
  it("表格：对齐、格子里的标记、\\| 是竖线、格数不齐不丢字；在引用里也行", () => {
    same("| 甲 | 乙 | 丙 |\n|:--|:-:|--:|\n| **粗** | `a\\|b` | $x\\|y$ |\n| 少 |\n| 1 | | 3 | 多 |", "⟦表 左中右 甲|乙|丙 / {strong:粗}|{code:a}{code:|b}|⟦$x|y⟧ / 少 / 1||3|多⟧");
    same("> a | b\n> --|--\n> 1 | 2\n> \n> 完", "> | ⟦表 空空 a|b / 1|2⟧\n>\n> | 完");
    plain("| 只有 | 竖线 |\n没有分隔行");
    same("名单：\n| 甲 | 乙 |\n|---|---|\n张三|\n后面的正文", "名单：\n⟦表 空空 甲|乙 / 张三⟧\n后面的正文");
    same("- 项\n  | 甲 |\n  |-|\n  | 1 |\n\n甲 | 乙\n-|-\n字 \\| 字", "- | 项\n2 | ⟦表 空 甲 / 1⟧\n\n⟦表 空空 甲|乙⟧\n字 | 字");
  });
  it("任务列表、删除线", () => {
    same("- [ ] 没做\n- [x] ~~做了~~\n1. [X] 编号的", "- | ⟦ ⟧ 没做\n- | ⟦x⟧ {strike:做了}\n1. | ⟦x⟧ 编号的");
    plain("[ ] 不在列表里");
  });
  it("代码：语言名、里面的标记不认、没关上的到这一层结束、行内的反引号", () => {
    same("```ts\nconst a = `**x**`;\n\n```\n字\n~~~\n没关\n# 不是标题", "code[ts\ncode | const a = `**x**`;\ncode\ncode]\n字\ncode[\ncode | 没关\ncode | # 不是标题");
    same("- 项\n  ```\n    缩进\n  ```", "- | 项\n2 code[\n2 code |   缩进\n2 code]");
    same("- 项\n  ```\n  没关\n\n  还在\n外面\n> ~~~\n> 引用里没关\n外面", "- | 项\n2 code[\n2 code | 没关\n2 code\n2 code | 还在\n外面\n> code[\n> code | 引用里没关\n外面");
    same("`` a`b `` 和 `` ` ``", "{code:a`b} 和 {code:`}");
  });
  it("引用和列表：层级、同一段的下一行、照写的编号", () => {
    same("> 一\n> > 二\n> \n> 三", "> | 一\n>> | 二\n>\n> | 三");
    same("- 甲\n  续\n  - 子\n    - 孙\n- 乙", "- | 甲\n2 | 续\n2- | 子\n4- | 孙\n- | 乙");
    same("3. 三\n3. 四\n   - 子\n9) 五\n> - 1. 套着", "3. | 三\n3. | 四\n3- | 子\n9) | 五\n>-1. | 套着");
    eq(JSON.stringify(compile(" > 3. 三").lines[0]), JSON.stringify({ from: 0, to: 7, column: 0, quotes: 1, heads: [{ type: "quote", from: 1, to: 2, column: 1, text: ">" }, { type: "item", from: 3, to: 5, column: 0, text: "3." }], start: 6, owner: null, role: { type: "text" } }));
  });
  it("标题：一到六级、末尾的 #、标题里的标记；没有空格的不是", () => {
    same("# 一\n###### 六 ##\n## **粗**的 `码`\n#没有空格\n####### 七个", "h1 | 一\nh6 | 六\nh2 | {strong:粗}的 {code:码}\n#没有空格\n####### 七个");
  });
  it("转义、字符引用、<br>、别的 HTML 照原文", () => {
    same("\\*不是斜体\\* 1\\. &amp; &lt; &hellip; &#20013; &nosuch;", "*不是斜体* 1. & < … 中 &nosuch;");
    same("甲<br>乙<br/>丙 <b>粗</b> <!-- 注 -->", "甲⟦br⟧乙⟦br⟧丙 <b>粗</b> <!-- 注 -->");
    same("<div>\n**照原文**\n</div>\n\n**后面**", "html | <div>\nhtml | **照原文**\nhtml | </div>\n\n{strong:后面}");
    same("行尾\\\n下一行", "行尾\n下一行");
  });
  it("of：标记属于哪一段（光标走进去就该露出来）", () => {
    const at = (src, mark) => { const s = compile(src).spans.filter((s) => s.kind === "hide" && s.mark === mark); return s.map((s) => src.slice(s.of.from, s.of.to)).join("; "); };
    eq(at("前**粗**后", "strong"), "**粗**; **粗**");
    eq(at("[字](a.txt)", "link"), "[字](a.txt); [字](a.txt)");
    eq(at("## 题", "heading"), "## 题");
    eq(at("题\n又题\n===", "heading"), "题\n又题\n===");
    eq(at("```\na\n```", "fence"), "```\na\n```; ```\na\n```");
  });
});

// ── ③ 一行归谁：markdown-paper 工单第 2 刀「读法」十二条，一条一组 ──

describe("markdown/compile · 一行归谁，看它的缩进列", () => {
  /** 每一行「列 →属于哪一行」，那一行写它的字；顶格 = →。空行不写。 */
  const tree = (src) => {
    const { lines } = compile(src), name = (l) => src.slice(l.start, l.to).trim();
    return lines.filter((l) => l.role.type !== "blank").map((l) => `${l.column} ${name(l)}→${l.owner == null ? "" : name(lines.find((o) => o.from === l.owner))}`).join("; ");
  };
  /** 连着的几行是不是同一段：同一段的粗体跨得过去。 */
  const joined = (a, b) => { const { spans } = compile(`${a}**甲\n${b}乙**`); return spans.some((s) => s.kind === "text"); };

  it("样例：八行各在第几列、属于哪一行", () => {
    eq(tree("- 一个问题\n    我怀疑这样写不对。\n    - 直接展开\n        设 $J_m^a$ 是流。\n    - 换个次序\n        先保留原式。\n    小结\n另起一件事"),
      "0 一个问题→; 4 我怀疑这样写不对。→一个问题; 4 直接展开→一个问题; 8 设 $J_m^a$ 是流。→直接展开; 4 换个次序→一个问题; 8 先保留原式。→换个次序; 4 小结→一个问题; 0 另起一件事→");
  });
  it("1 列：空格一格，制表符到下一个 4 的倍数；行首的 > 先剥掉", () => {
    eq(compile("  甲\n\t乙\n  \t丙\n>   丁\n> \t戊\n　己").lines.map((l) => l.column).join(), "2,4,4,2,2,0");
  });
  it("2 归属：上面最近的、列比它小的那一行，空行不算；任何一行都能有下属", () => {
    eq(tree("甲\n  乙\n\n    丙\n  丁\n 戊\n己"), "0 甲→; 2 乙→甲; 4 丙→乙; 2 丁→甲; 1 戊→甲; 0 己→");
    eq(tree("# 题\n  甲\n1. 乙\n   > 引"), "0 # 题→; 2 甲→# 题; 0 乙→; 0 引→乙");
    eq(tree("甲\n  ```\n  码\n  ```\n  乙\n    丙"), "0 甲→; 2 ```→甲; 2 码→甲; 2 ```→甲; 2 乙→甲; 4 丙→乙");
  });
  it("3 没有惰性续行：少写了缩进或者 > 就是另一行", () => {
    same("- 甲\n乙\n> 丙\n丁", "- | 甲\n乙\n> | 丙\n丁");
    assert(!joined("- ", "") && !joined("> ", ""));
  });
  it("4 四格缩进不是代码", () => {
    same("字\n\n    四格 **粗**\n\t# 题\n        - 项", "字\n\n4 | 四格 {strong:粗}\n4 h1 | 题\n8- | 项");
  });
  it("5 段落：同一列、中间没有空行；列表项的字从记号后面起，下一行正好在那一列就是同一段", () => {
    assert(joined("", "") && joined("  ", "  ") && joined("- ", "  ") && joined("12. ", "    ") && joined("> ", "> ") && joined("> - ", ">   ") && joined("\t", "    "));
    assert(!joined("", " ") && !joined("- ", "   ") && !joined("- ", "    ") && !joined("  ", "") && !joined("> ", "> > ") && !joined("甲\n\n", " "));
    eq(tree("- 甲\n  乙\n    丙"), "0 甲→; 2 乙→甲; 4 丙→乙");
    same("一[链\n接](a) `码\n码`", "一{link a:链}\n{link a:接} {code:码}\n{code:码}");
  });
  it("6 记号照 CommonMark；编号照写的；打断一段的只有写了字的 - 和 1.", () => {
    same("1. 甲\n3. 乙\n7. 丙\n01) 丁\n07) 戊", "1. | 甲\n3. | 乙\n7. | 丙\n01) | 丁\n07) | 戊");
    same("甲\n2. 乙\n1. 丙\n丁\n- \n- 戊\n\n2. 己", "甲\n2. 乙\n1. | 丙\nh2 | 丁\n=2\n- | 戊\n\n2. | 己");
    same("甲\n1.\n*\n  2. 乙", "甲\n1.\n*\n22. | 乙");
    plain("-没空格 1.没空格 1234567890. 十位");
  });
  it("7 引用：每一行数自己的 >，写一起和隔着空格一样", () => {
    eq(compile(">> 甲\n> 乙\n丙\n> > 丁").lines.map((l) => l.quotes).join(), "2,1,0,2");
    eq(compile(">> 甲\n> 乙\n丙").lines.map((l) => l.owner).join(), ",,");
  });
  it("8 表格后面的行要有没转义的竖线；表头可以直接接在字下面", () => {
    same("字\n甲|乙\n-|-\n1|\n|\n  2|3\n没有", "字\n⟦表 空空 甲|乙 / 1 /  / 2|3⟧\n没有");
    same("甲|乙\n-|-\n- 1|2", "⟦表 空空 甲|乙⟧\n- | 1|2");
  });
  it("9 下划线式标题：整段都是；隔了空行、不在同一列的不算", () => {
    same("甲\n乙\n===\n\n丙\n\n---\n丁\n  ---", "h1 | 甲\nh1 | 乙\n=1\n\n丙\n\n⟦---⟧\n丁\n2 | ⟦---⟧");
  });
  it("10 代码块、独立公式从开头写到关上；中间有一行比开头靠左也结束", () => {
    same("  ```\n  a\n    b\nc\n```", "2 code[\n2 code | a\n2 code |   b\nc\ncode[");
    same("  $$\n  a\n    b\n  $$\n  $$\n  c\nd\n$$", "2 | ⟦$$a⏎  b⟧\n2 | $$\n2 | c\nd\n$$");
  });
  it("11 光写网址、邮箱不是链接；尖括号和方括号的照旧", () => {
    same("https://a.b <https://a.b> [字](https://a.b)", "https://a.b {link https://a.b:https://a.b} {link https://a.b:字}");
  });
  it("12 # 标题、分隔线、HTML 块、链接定义在哪一列就是哪一层的", () => {
    eq(tree("- 甲\n  # 题\n  <div>\n  </div>\n\n  [名]: a\n\n  ***\n乙"), "0 甲→; 2 # 题→甲; 2 <div>→甲; 2 </div>→甲; 2 [名]: a→甲; 2 ***→甲; 0 乙→");
  });
  it("对照：引用退层、表后面紧接正文、手写的跳号、分隔线和标题、中文强调、没关上的公式碰到代码围栏", () => {
    same(">> 甲\n> 乙\n丙", ">> | 甲\n> | 乙\n丙");
    same("| 甲 |\n|-|\n| 1 |\n正文", "⟦表 空 甲 / 1⟧\n正文");
    same("1. 一\n3. 三\n7. 七\n\n01) 一\n07) 七", "1. | 一\n3. | 三\n7. | 七\n\n01) | 一\n07) | 七");
    same("甲\n---\n\n乙\n\n---", "h2 | 甲\n=2\n\n乙\n\n⟦---⟧");
    same("他说**“好。”**然后", "他说{strong:“好。”}然后");
    same("$$\na\n```\n$$\n```", "$$\na\ncode[\ncode | $$\ncode]");
  });
});

// ── ④ 整篇：照着真稿的结构新编的 ──

describe("markdown/compile · 整篇（结构照真稿，字是新编的）", () => {
  it("文章一：二级标题、分隔线、引用、嵌套列表、四格缩进的一串", () => {
    same(`## 伞的几种坏法

先说结论：**骨子先断**，布后破。

---

> 店主说：
> “修一把的钱，够买两把。”

- 骨子
    - 断在*关节*
    - 断在中间
- 布

---

## 一把伞的路线

    厂里 → 店里
    店里 → 雨里

![断掉的伞](伞骨.jpg)
图一`, `h2 | 伞的几种坏法

先说结论：{strong:骨子先断}，布后破。

⟦---⟧

> | 店主说：
> | “修一把的钱，够买两把。”

- | 骨子
4- | 断在{em:关节}
4- | 断在中间
- | 布

⟦---⟧

h2 | 一把伞的路线

4 | 厂里 → 店里
4 | 店里 → 雨里

⟦图独占 伞骨.jpg “断掉的伞”⟧
图一`);
  });
  it("文章二：编号列表里套说明和引用，隔着空行接着数", () => {
    same(`# 泡茶

1. **烧水**

   水要滚。

2. **放茶叶**
   > 多了苦。
   - 三克
   - 五克
3. 等

***

*完*`, `h1 | 泡茶

1. | {strong:烧水}

3 | 水要滚。

2. | {strong:放茶叶}
> | 多了苦。
3- | 三克
3- | 五克
3. | 等

⟦***⟧

{em:完}`);
  });
  it("文章三：线以上共同看的，线以下是话；动作行；*** 分拍", () => {
    same(`![](车站.png)

---
（汽笛）
小夏：票呢？
[翻口袋]
小夏：……**没了。**
***
小夏：走吧。`, `⟦图独占 车站.png “”⟧

⟦---⟧
（汽笛）
小夏：票呢？
[翻口袋]
小夏：……{strong:没了。}
⟦***⟧
小夏：走吧。`);
  });
  it("课堂笔记：一行一条，带冒号的小标题，编号，例句，夹着公式", () => {
    same(`**今天的内容：**
映射：每个 $a$ 对应一个 $f(a)$
单射：$f(a)=f(b)$ 推出 $a=b$
例：
1. $f(x)=2x$ 是
2. $f(x)=x^2$ 不是，因为 $f(1)=f(-1)$
\\[ |A| \\le |B| \\]
问题：*反过来呢？*
- 例句：Every map has a domain.
- 例句：价格从 $5 到 $10
下次：满射`, `{strong:今天的内容：}
映射：每个 ⟦$a⟧ 对应一个 ⟦$f(a)⟧
单射：⟦$f(a)=f(b)⟧ 推出 ⟦$a=b⟧
例：
1. | ⟦$f(x)=2x⟧ 是
2. | ⟦$f(x)=x^2⟧ 不是，因为 ⟦$f(1)=f(-1)⟧
⟦$$|A| \\le |B|⟧
问题：{em:反过来呢？}
- | 例句：Every map has a domain.
- | 例句：价格从 $5 到 $10
下次：满射`);
  });
  it("把 AI 的一条回复原样贴进来：标题、表格、代码、\\( \\[、任务列表、链接", () => {
    same(`好的，下面是**两种做法**的比较。

### 1. 直接求和

设 \\(n\\) 是项数，则：

\\[
S_n = \\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}
\\]

### 2. 用循环

\`\`\`python
def total(n):
    # 从 1 加到 n
    return sum(range(1, n + 1))
\`\`\`

| 做法 | 复杂度 | 说明 |
|------|:------:|------|
| 公式 | $O(1)$ | **推荐** |
| 循环 | $O(n)$ | 调用 \`sum()\` |

**注意：**\`range\` 不含右端点。

接下来：
- [x] 写完公式
- [ ] 跑一遍测试，参考 [文档](https://docs.python.org/3/)

---

需要的话可以继续展开。`, `好的，下面是{strong:两种做法}的比较。

h3 | 1. 直接求和

设 ⟦$n⟧ 是项数，则：

⟦$$S_n = \\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}⟧

h3 | 2. 用循环

code[python
code | def total(n):
code |     # 从 1 加到 n
code |     return sum(range(1, n + 1))
code]

⟦表 空中空 做法|复杂度|说明 / 公式|⟦$O(1)⟧|{strong:推荐} / 循环|⟦$O(n)⟧|调用 {code:sum()}⟧

{strong:注意：}{code:range} 不含右端点。

接下来：
- | ⟦x⟧ 写完公式
- | ⟦ ⟧ 跑一遍测试，参考 {link https://docs.python.org/3/:文档}

⟦---⟧

需要的话可以继续展开。`);
  });
});

// ── ⑤ 不变量 ──

describe("markdown/compile · 不变量（随机文本）", () => {
  const TOKENS = ["\n", "\n", "\n", "\n\n", " ", "  ", "    ", "\t", "*", "**", "_", "~~", "`", "```", "~~~", "$", "$$", "\\(", "\\)", "\\[", "\\]", "\\", "[", "]", "(", ")", "![", "](", "a.png", "<b>", "<br>", "<!--", "-->", "&amp;", "&zz;",
    "#", "## ", "- ", "* ", "1. ", "2) ", "> ", ">", "---", "***", "===", "|", "\n|--|:-:|\n", "| a | b |", "- [ ] ", "]: ", "https://a.b/c", "www.a.b", "<http://q.w>", "中", "文字", "。", "，", "：“", "”", "　", "x^2", "\"", "'", "😀", "\r"];
  let seed = 20261224;
  const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const crossesLines = (s) => s.kind === "box" && (s.box.type === "table" || (s.box.type === "math" && s.box.block));
  function check(src) {
    const { lines, spans } = compile(src);
    eq(lines.map((l) => src.slice(l.from, l.to)).join("\n"), src, "lines 铺满原文");
    lines.forEach((l, i) => {
      eq(l.from, i ? lines[i - 1].to + 1 : 0, "lines 首尾相接");
      const head = src.slice(l.from, l.start).replace(/[ \t]/g, ""), what = JSON.stringify(l);
      assert(l.start >= l.from && l.start <= l.to && head === l.heads.map((h) => h.text).join(""), "行首只有记号和空白：" + what);
      assert(l.owner == null || lines.find((o) => o.from === l.owner).column < l.column || l.heads.length || lines.find((o) => o.from === l.owner).quotes !== l.quotes, "属于列比它小的：" + what);
      for (const s of spans) if (!crossesLines(s)) assert(s.to <= l.from || s.from >= l.start, "行首的记号和空白不在 spans 里：" + what);
    });
    const walk = (list, from, to) => {
      let at = from;
      for (const s of list) {
        const raw = src.slice(s.from, s.to), what = JSON.stringify(s);
        assert(s.from >= at && s.to > s.from && s.to <= to, "按位置排、不重叠、不为空：" + what);
        assert(!raw.includes("\n") || crossesLines(s), "不跨行：" + what);
        if (s.kind === "text") assert(s.attrs.length > 0, "带属性：" + what);
        if (s.kind === "hide") {
          assert(s.of.from <= s.from && s.to <= s.of.to, "标记在它属于的那一段里：" + what);
          assert(s.mark === "link" || s.mark === "fence" || !/\p{Script=Han}/u.test(raw), "人写的字不藏：" + what);
        }
        if (s.kind === "box" && s.box.type === "table") for (const cell of [s.box.head, ...s.box.rows].flat()) { assert(cell.from >= s.from && cell.to <= s.to, "格子在表格里"); walk(cell.spans, cell.from, cell.to); }
        at = s.to;
      }
    };
    walk(spans, 0, src.length);
  }
  it("两万篇：不抛错；行铺满原文；spans 有序不重叠不跨行；人写的字不藏", () => {
    for (let i = 0; i < 20_000; i++) {
      let src = "";
      for (let n = 1 + Math.floor(random() * (i % 4 ? 30 : 120)); n > 0; n--) src += TOKENS[Math.floor(random() * TOKENS.length)];
      try { check(src); } catch (e) { throw new Error(`${e.message}\n原文 ${JSON.stringify(src)}`); }
    }
  });
  it("同一篇编两次一样；前一篇的定义不漏到后一篇", () => {
    const a = "[名]\n\n[名]: http://a.b";
    eq(JSON.stringify(compile(a)), JSON.stringify(compile(a)));
    plain("[名]");
  });
});
