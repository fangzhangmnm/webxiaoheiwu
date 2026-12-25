// 没锁的 Markdown 页「所见即所得」（v4.0.9，工单 markdown-epoch 第 7 刀）的无头实测。created 2026-12-24 by Claude Code（会话 wxhw-md7）
//   核：两个编辑面不同时活着；打字、组字、撤销、跨段选中删除都写回正文框；切显示字和光标不变；露原文和收起；点公式、表格、链接、方框；回车照抄缩进；
//       锁上解锁、换页、云端快进、重载、规整标点、贴图；逐段 / 像素字体 / 小窗照原文；单篇 Markdown 稿；加密稿锁上之后页上不留字；取不到包退回原文。
//   用法：在仓目录里 node probe/md-wysiwyg/md-wysiwyg.mjs [截图目录]
const ROOT = process.cwd(), SHOTS = process.argv[2] ?? null, ONLY = process.argv[3] ?? "";
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer();
ensureZipLoaded();
const { zipPack } = await import(ROOT + "/src/zip.ts");

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC", "base64");
const filler = Array.from({ length: 60 }, (_, i) => `第 ${i + 1} 行，接着往下写。`).join("\n");
const MIX = `# 一级标题

正文里有 **加粗** 和 $x^2 + 1$，还有 [网页](https://example.com/a)。

$$
\\frac{a}{b}
$$

| 名字 | 数 |
| --- | --- |
| 甲 | 1 |
| 乙 | 2 |

- [ ] 没做
- [x] 做了
- 第三条

> 引用一句

\`\`\`js
let a = 1;
\`\`\`

![图](图.png)

最后一行。
`;
const files = { "纯文本.txt": "**照原文** $x^2$\n", "混排.md": MIX, "空.md": "", "长.md": `${filler}\n\n$$\ne^x\n$$\n\n${filler}\n`, "另一页.md": "另一页的字。\n", "图.png": PNG };
const names = Object.keys(files);
const book = new Uint8Array(await (await zipPack([
  { path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 3, minor: 1, patch: 0, wroteWith: "v4.0.3", trunk: names, order: {}, pages: Object.fromEntries(names.map((n, i) => [n, { links: [], created: i + 1, modified: i + 1 }])) }) },
  ...names.map((n) => ({ path: "pages/" + n, data: files[n] })),
  { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify({ version: 1, minor: 2, patch: 0, last: "纯文本.txt", back: [] }) },
])).arrayBuffer());

const w = await createWorld();
/** 这几台设备的人选过原文，各段自己切过去；缺省那一种在「缺」段。 */
const device = (tag, opts = {}) => w.device(tag, { mdSource: true, ...opts });
async function open(dev) {
  dev.got = []; dev.page.on("request", (r) => { if (/markdown-view|katex/.test(r.url())) dev.got.push(r.url().split("/").pop()); });
  await dev.boot(server.url);
  await dev.eval((data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    void window.__xhw.openLocalBook({ fileName: "样本.webxiaoheiwu.zip", canWriteBack: true, read: async () => new Blob([bytes]), write: async () => "written" });
  }, Buffer.from(book).toString("base64"));
  await dev.page.waitForFunction(() => window.__xhw.project.active() && window.__xhw.project.current(), null, { timeout: 8000 }); await dev.wait(300);
}
/** 现在页上的样子。 */
const look = (dev) => dev.eval(() => {
  const e = document.getElementById("editor"), h = document.getElementById("markdownPage"), cm = h.querySelector(".cm-content"), seen = (x) => !!x && x.getClientRects().length > 0 && getComputedStyle(x).visibility !== "hidden" && x.getBoundingClientRect().height > 0;
  const a = document.activeElement, card = h.querySelector(".math-preview");
  return { raw: seen(e), rich: seen(cm), writable: cm?.isContentEditable ?? false, mode: ["pending", "finished", "editing"].filter((m) => document.body.classList.contains("md-" + m)).join(), focus: a === e ? "raw" : cm && cm.contains(a) ? "rich" : a?.id || a?.tagName, value: e.value, sel: [e.selectionStart, e.selectionEnd], dir: e.selectionDirection,
    marks: h.querySelectorAll(".md-mark, .md-tex, .md-source, .is-bare").length, math: h.querySelectorAll(".katex").length, card: !!card && !card.hidden, drawn: cm ? [...cm.querySelectorAll(".cm-line")].map((l) => l.textContent.replace(/[​⁠]/g, "")) : [], top: document.querySelector("main.surface").scrollTop, status: document.querySelector(".toast")?.textContent ?? "" };
});
const until = async (dev, want, ms = 4000) => { const end = Date.now() + ms; for (;;) { const s = await look(dev); if (want(s) || Date.now() > end) return s; await dev.wait(40); } };
/** 等到那一种显示：两个编辑面只许活一个。 */
const editing = (dev) => until(dev, (s) => s.mode === "editing" && s.rich);
const alone = (s) => s.raw !== s.rich && (s.mode === "editing" ? s.rich && s.writable && s.focus !== "raw" : true);
const go = async (dev, name) => { await dev.eval((n) => window.__xhw.project.jump(n), name); await dev.wait(120); };
const toggle = async (dev) => { await dev.eval(() => document.getElementById("edgeWysiwyg").click()); await dev.wait(60); };
const key = async (dev, ...list) => { for (const k of list) { await dev.page.keyboard.press(k); await dev.wait(30); } await dev.wait(60); };
const type = async (dev, text) => { await dev.page.keyboard.type(text, { delay: 8 }); await dev.wait(80); };
const shot = async (dev, name) => { if (SHOTS) await dev.page.screenshot({ path: `${SHOTS}/${name}.png`, caret: "initial" }); };
/** 点编辑面里第 n 个这种东西。 */
const click = async (dev, sel, { n = 0, x = 0.5, y = 0.5, button = "left" } = {}) => { const at = await dev.eval(([s, i, fx, fy]) => { const r = document.querySelectorAll("#markdownPage " + s)[i].getBoundingClientRect(); return [r.left + r.width * fx, r.top + r.height * fy]; }, [sel, n, x, y]); await dev.page.mouse.click(at[0], at[1], { button }); await dev.wait(120); };
/** 光标放到第一处 mark 的后面：从键盘走太远，借正文框的选区（app 自己就是这么递光标的）。 */
const caret = async (dev, mark, length = 0) => { await dev.eval(([m, n]) => { const e = document.getElementById("editor"), i = e.value.indexOf(m); if (i < 0) throw new Error("mark not found: " + m); e.setSelectionRange(i + m.length, i + m.length + n); window.__xhw.focusWriting(); }, [mark, length]); await dev.wait(120); };
const part = (name) => !ONLY || name.startsWith(ONLY);
const J = JSON.stringify;

try {
  if (part("缺")) {
    const A = await w.device("A"); await open(A); await go(A, "混排.md"); let s = await editing(A); const on = () => A.eval(() => { const b = document.getElementById("edgeWysiwyg"); return [b.hidden, b.getAttribute("aria-pressed")].join(); });
    check("没选过的设备：Markdown 页一打开就是所见即所得", alone(s) && s.value === MIX && (await on()) === "false,true", J([s.mode, await on()]));
    await A.eval(() => window.__xhw.focusWriting()); await caret(A, "最后一行。"); await type(A, "写"); check("能写", (await look(A)).value.includes("最后一行。写"));
    await toggle(A); await until(A, (x) => x.mode === ""); await A.page.reload(); await open(A); await go(A, "混排.md"); await A.wait(500); s = await look(A); check("切到原文：重开 app 还是原文", alone(s) && s.raw && (await on()) === "false,false", J(s.mode));
    await toggle(A); await editing(A); await A.page.reload(); await open(A); await go(A, "混排.md"); s = await editing(A); check("切回来：重开 app 又是所见即所得", alone(s) && s.mode === "editing", J(s.mode));
    check("缺省这一段没有页面报错", A.errors.length === 0, A.errors.join(" / ")); await A.close();
  }

  if (part("切")) {
    const A = await device("A"); await open(A); let s = await look(A);
    const entry = () => A.eval(() => { const b = document.getElementById("edgeWysiwyg"); return { hidden: b.hidden, on: b.getAttribute("aria-pressed"), title: b.title }; });
    check("纯文本页：没有切换钮，照原文", (await entry()).hidden && s.raw && !s.rich);
    await go(A, "混排.md"); s = await look(A);
    check("选过原文的设备：照原文写，不取画法的包", !(await entry()).hidden && (await entry()).on === "false" && s.raw && !s.rich && !A.got.some((n) => /markdown-view/.test(n)), J([await entry(), A.got]));
    await A.eval(() => { const e = document.getElementById("editor"); e.focus(); const i = e.value.indexOf("最后"); e.setSelectionRange(i, i + 2); });
    await toggle(A); s = await editing(A); await A.wait(300); s = await look(A); await shot(A, "mix");
    check("切过去：能写的那一种，只有它活着，选区和焦点跟着走", alone(s) && s.focus === "rich" && s.value === MIX && s.value.slice(...s.sel) === "最后" && (await entry()).on === "true", J(s));
    check("画出来了：标题、公式、表格、方框、图、引用", await A.eval(() => ["h1", "math-block", "table table", "check", "quoted", "codeblock", "link", "image img"].every((c) => document.querySelector("#markdownPage .md-" + c))));
    check("浏览器的写作辅助全关着", await A.eval(() => { const c = document.querySelector("#markdownPage .cm-content"); return c.getAttribute("spellcheck") === "false" && c.getAttribute("writingsuggestions") === "false" && c.getAttribute("autocorrect") === "off" && c.getAttribute("translate") === "no" && c.getAttribute("data-gramm") === "false"; }), await A.eval(() => document.querySelector("#markdownPage .cm-content").outerHTML.slice(0, 500)));
    await A.eval(() => document.getElementById("editor").focus()); check("正文框拿不到焦点", (await look(A)).focus !== "raw");
    await caret(A, "最后一行。"); await type(A, "加一句"); s = await look(A); const want = MIX.replace("最后一行。", "最后一行。加一句");
    check("打字写回正文框", s.value === want && s.sel[0] === s.value.indexOf("加一句") + 3, J([s.value.slice(-20), s.sel]));
    await toggle(A); s = await until(A, (x) => x.mode === ""); check("切回原文：字、光标、焦点都在", alone(s) && s.raw && s.value === want && s.focus === "raw" && s.sel[0] === want.indexOf("加一句") + 3 && (await A.eval(() => document.getElementById("markdownPage").childElementCount)) === 0, J(s));
    await key(A, "Control+z"); check("切回来按撤销：不会把字改乱", (await look(A)).value === want, J((await look(A)).value.slice(-30)));
    await type(A, "！"); await key(A, "Control+z"); check("原文里自己的撤销照常", (await look(A)).value === want, J((await look(A)).value.slice(-30)));
    await toggle(A); await editing(A); for (let i = 0; i < 5; i++) { await toggle(A); await A.wait(20 * i); } s = await until(A, (x) => x.mode !== "pending"); await A.wait(300); s = await look(A);
    check("连着切几下：停在最后那一种，字不变", alone(s) && s.value === want && s.mode === "", J([s.mode, s.raw, s.rich]));
    await toggle(A); await editing(A); await A.page.reload(); await open(A); await go(A, "空.md"); s = await until(A, (x) => x.mode === "editing"); check("记在这台设备上：重开 app，Markdown 页直接是所见即所得", s.mode === "editing" && alone(s), J(s));
    check("切这一段没有页面报错", A.errors.length === 0, A.errors.join(" / ")); await A.close();
  }

  if (part("写")) {
    const A = await device("A"); await open(A); await go(A, "空.md"); await toggle(A); let s = await editing(A);
    await A.eval(() => window.__xhw.focusWriting()); await type(A, "# 标题\n正文 **粗** 和 $x^2$ 完\n"); s = await look(A);
    check("边打边排好版：光标走开的都收起", s.value === "# 标题\n正文 **粗** 和 $x^2$ 完\n" && s.marks === 0 && s.math === 1 && s.drawn[0] === "标题", J(s));
    const written = s.value;
    await key(A, "Control+z"); const undone = (await look(A)).value; check("撤销", undone !== written && written.startsWith(undone), J(undone));
    await key(A, "Control+Shift+Z"); check("重做", (await look(A)).value === written, J((await look(A)).value));
    for (let i = 0; i < 12; i++) await key(A, "Control+z"); check("一路撤销到开头", (await look(A)).value === "", J((await look(A)).value));
    for (let i = 0; i < 12; i++) await key(A, "Control+y"); s = await look(A); check("一路重做回来", s.value === written && s.drawn.length === 3, J(s.value));
    // 回车照抄行首的空白，还在原来那一层
    await type(A, "- 甲\n    乙\n丙\n- 丁"); s = await look(A);
    check("回车：照抄这一行开头的空白，不续记号", s.value === written + "- 甲\n    乙\n    丙\n    - 丁", J(s.value.slice(written.length)));
    const flush = await A.eval(() => { const l = [...document.querySelectorAll("#markdownPage .cm-line")].slice(-4), x = (n, m) => { const r = document.createRange(), t = [...function* go(e) { for (const c of e.childNodes) if (c.nodeType === 3) yield c; else yield* go(c); }(n)].find((c) => c.data.includes(m)); r.setStart(t, t.data.indexOf(m)); r.setEnd(t, t.data.indexOf(m) + 1); return Math.round(r.getBoundingClientRect().left); }; return [x(l[1], "乙"), x(l[2], "丙"), Math.round(l[3].querySelector(".md-item").getBoundingClientRect().left), x(l[0], "甲")]; });
    check("写着的时候就在自己那一列上", flush[0] === flush[1] && flush[1] === flush[2] && flush[3] < flush[0], J(flush)); await shot(A, "owner");
    // 退格
    await key(A, "Backspace"); const one = (await look(A)).value; await key(A, "Backspace"); check("退格一次一个字", one.endsWith("    - ") && (await look(A)).value.endsWith("    -"), J((await look(A)).value.slice(-12)));
    // 跨段选中删除
    const before = (await look(A)).value; await caret(A, "正文 "); await A.page.keyboard.down("Shift"); for (let i = 0; i < 3; i++) await A.page.keyboard.press("ArrowDown"); await A.page.keyboard.up("Shift"); await A.wait(100);
    s = await look(A); const cut = before.slice(0, s.sel[0]) + before.slice(s.sel[1]); check("Shift+↓ 跨段选中", s.sel[0] === before.indexOf("正文 ") + 3 && before.slice(...s.sel).split("\n").length >= 3, J(before.slice(...s.sel)));
    await key(A, "Delete"); s = await look(A); check("跨段删掉", s.value === cut && s.sel[0] === s.sel[1], J([s.value, cut]));
    await key(A, "Control+z"); check("撤销跨段删除：一步回来", (await look(A)).value === before);
    await key(A, "Control+a"); s = await look(A); check("全选", s.sel[0] === 0 && s.sel[1] === before.length); await key(A, "Backspace"); check("全删", (await look(A)).value === ""); await key(A, "Control+z"); check("全删也能撤销", (await look(A)).value === before);
    // 剪贴板
    await A.ctx.grantPermissions(["clipboard-read", "clipboard-write"]); await key(A, "Control+a", "Control+c"); check("复制出来是 Markdown 原文", (await A.eval(() => navigator.clipboard.readText())) === before, J(await A.eval(() => navigator.clipboard.readText())));
    await A.eval(() => navigator.clipboard.writeText("一\r\n二\r三")); await key(A, "Control+a", "Control+v"); check("贴进来的换行一律是 \\n", (await look(A)).value === "一\n二\n三", J((await look(A)).value));
    check("写这一段没有页面报错", A.errors.length === 0, A.errors.join(" / ")); await A.close();
  }

  if (part("组")) {
    const A = await device("A"); await open(A); await go(A, "空.md"); await toggle(A); await editing(A); await A.eval(() => window.__xhw.focusWriting()); await type(A, "# 题\n正文，$x$ 后");
    const cdp = await A.ctx.newCDPSession(A.page);
    const compose = async (text) => { await cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length }); await A.wait(40); };
    const start = (await look(A)).value; await compose("n"); await compose("ni"); await compose("ni hao"); let s = await look(A);
    check("组字途中：组着的字在光标处，别处不动", s.value === start + "ni hao" && s.focus === "rich", J(s.value));
    await cdp.send("Input.insertText", { text: "你好" }); await A.wait(200); s = await look(A); check("上屏：只有选中的字", s.value === start + "你好" && s.sel[0] === s.value.length, J([s.value, s.sel]));
    await key(A, "Control+z"); s = await look(A); check("撤销上屏的字：不留拼音", !/ni|hao|你好/.test(s.value) && start.startsWith(s.value), J(s.value)); await key(A, "Control+y");
    // 标题里、公式边上、粗体里组字
    await caret(A, "# 题"); await compose("biao"); s = await look(A); const h = await A.eval(() => { const c = document.querySelector("#markdownPage .md-h1"); return [c.querySelectorAll(".md-text").length, [...c.childNodes].filter((n) => n.nodeType === 3 && n.data).length]; });
    check("标题里组字：字号不跳", h[0] === 1 && h[1] === 0, J(h)); await cdp.send("Input.insertText", { text: "标" }); await A.wait(200); check("标题里上屏", (await look(A)).value.startsWith("# 题标\n"), J((await look(A)).value));
    await caret(A, "$x"); await compose("y"); await compose("yi"); s = await look(A); check("公式里组字：原文露着、不断", /\$xyi\$/.test(s.value), J(s.value)); await cdp.send("Input.insertText", { text: "y" }); await A.wait(250); s = await look(A); check("公式里上屏，预览跟着变", /\$xy\$/.test(s.value) && s.card, J([s.value, s.card]));
    await caret(A, "# 题标\n"); await compose("$"); await compose("$$"); await cdp.send("Input.insertText", { text: "行首" }); await A.wait(200); check("行首组字", (await look(A)).value.includes("\n行首正文"), J((await look(A)).value));
    // 组字作废
    const keep = (await look(A)).value; await compose("zuo"); await compose(""); await A.wait(200); check("组字作废：字不变", (await look(A)).value === keep, J((await look(A)).value));
    check("组字这一段没有页面报错", A.errors.length === 0, A.errors.join(" / ")); await A.close();
  }

  if (part("走")) {
    const A = await device("A"); await open(A); await go(A, "混排.md"); await toggle(A); await editing(A); await A.wait(200); const at = (m, d = 0) => MIX.indexOf(m) + d;
    let s;
    await caret(A, "正文里"); check("光标在普通字里：什么都不露", (await look(A)).marks === 0);
    await caret(A, "**加"); s = await look(A); check("进加粗：露两头的 **", s.marks === 2, J(s.marks)); await shot(A, "bold");
    await caret(A, "$x^2"); await A.wait(200); s = await look(A); check("进公式：露 LaTeX，下面有画好的", s.marks === 1 && s.card && s.math >= 2, J(s)); await shot(A, "inline-math");
    const box = await A.eval(() => { const c = document.querySelector("#markdownPage .math-preview").getBoundingClientRect(), t = document.querySelector("#markdownPage .md-tex").getBoundingClientRect(); return { over: c.top - t.bottom, dx: c.left - t.left }; }); check("预览贴在公式下面，不盖它", box.over >= -2 && box.over < 30 && Math.abs(box.dx) < 40, J(box));
    await caret(A, "\\frac"); await A.wait(200); s = await look(A); check("进公式块：三行原文 + 预览", s.drawn.includes("\\frac{a}{b}") && s.drawn.filter((l) => l === "$$").length === 2 && s.card, J(s.drawn)); await shot(A, "block-math");
    await caret(A, "| 甲"); s = await look(A); check("进表格：露原文", s.drawn.includes("| 甲 | 1 |"), J(s.drawn)); await shot(A, "table");
    // 上下走
    await caret(A, "example.com/a)。\n"); await key(A, "ArrowDown"); s = await look(A); check("↓ 走进公式块，不跨过去", s.sel[0] === at("$$\n"), J([s.sel, at("$$\n")]));
    await key(A, "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown"); s = await look(A); check("接着 ↓ 走出来，再进表格", s.sel[0] === at("| 名字"), J([s.sel, at("| 名字")]));
    await key(A, "ArrowUp", "ArrowUp"); s = await look(A); check("↑ 从下面走进公式块的最后一行", s.sel[0] === at("\n$$\n\n| 名字", 1), J([s.sel, at("\n$$\n\n| 名字", 1)]));
    // 行首的前缀
    await caret(A, "- 第三条"); await key(A, "Home"); s = await look(A); check("Home：先到字的开头", s.sel[0] === at("第三条") && s.marks === 0, J([s.sel, at("第三条"), s.marks]));
    await key(A, "Home"); s = await look(A); check("再按：到行首，- 露出来", s.sel[0] === at("- 第三条") && s.marks > 0, J([s.sel, s.marks])); await shot(A, "prefix");
    await caret(A, "- 第"); await key(A, "ArrowLeft"); s = await look(A); check("← 到字的开头", s.sel[0] === at("第三条"), J([s.sel, at("第三条")])); const steps = []; for (let i = 0; i < 3; i++) { await key(A, "ArrowLeft"); s = await look(A); steps.push([s.sel[0] - at("- 第三条"), s.marks > 0].join()); } check("再 ←：一个字一个字走，碰到 - 就露原字，再走出这一行", steps.join(" ") === "1,true 0,true -1,false", J(steps));
    await caret(A, "- 第三条"); await A.eval(() => { const l = [...document.querySelectorAll("#markdownPage .cm-line")].find((x) => x.textContent === "- 第三条"), t = l.lastChild.nodeType === 3 ? l.lastChild : l.lastChild.firstChild, r = document.createRange(); r.selectNodeContents(t); window.__x = r.getBoundingClientRect().left; }); await key(A, "Home", "Home"); const hop = await A.eval(() => { const l = [...document.querySelectorAll("#markdownPage .cm-line")].find((x) => x.textContent === "- 第三条"), r = document.createRange(); r.selectNodeContents(l.lastChild.nodeType === 3 ? l.lastChild : l.lastChild.firstChild); return Math.abs(r.getBoundingClientRect().left - window.__x); }); check("- 露出来、画成圆点，字都在原处", hop < 0.1, J(hop));
    // 点
    await caret(A, "正文里"); await click(A, ".md-math-block"); s = await look(A); check("点公式块：光标进去，露原文", s.sel[0] > at("$$\n") && s.sel[0] <= at("\\frac{a}{b}") + 11 && s.card, J([s.sel, s.card]));
    await caret(A, "正文里"); await click(A, ".md-table td", { n: 2 }); s = await look(A); check("点格子：光标到那一格", s.sel[0] === at("乙 | 2"), J([s.sel, at("乙 | 2")]));
    await caret(A, "正文里"); await click(A, ".cm-line .md-math"); await A.wait(150); s = await look(A); check("点行内公式：光标进去", s.sel[0] >= at("$x^2") && s.sel[0] <= at("$x^2 + 1$") + 9 && s.marks === 1, J([s.sel, at("$x^2"), s.marks]));
    await A.eval(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; }); await caret(A, "正文里"); await click(A, "a.md-link"); s = await look(A); check("点链接：打开，光标不动", (await A.eval(() => window.__opened.join())) === "https://example.com/a" && s.sel[0] === at("正文里") + 3 && s.marks === 0, J([await A.eval(() => window.__opened), s.sel, s.marks]));
    await click(A, ".md-check"); s = await look(A); check("点方框：打上勾，光标不动", s.value === MIX.replace("- [ ] 没做", "- [x] 没做") && s.sel[0] === at("正文里") + 3, J(s.sel)); await click(A, ".md-check"); check("再点：去掉", (await look(A)).value === MIX); await click(A, ".md-check", { n: 1 }); check("另一个方框", (await look(A)).value === MIX.replace("- [x] 做了", "- [ ] 做了")); await key(A, "Control+z"); check("方框也能撤销", (await look(A)).value === MIX);
    // 拖选
    await caret(A, "正文里"); const pts = await A.eval(() => { const l = [...document.querySelectorAll("#markdownPage .cm-line")], a = l.find((x) => x.textContent.startsWith("正文里")).getBoundingClientRect(), b = l.find((x) => x.textContent.startsWith("> 引用")).getBoundingClientRect(); return [a.left + 30, a.top + 20, b.left + 60, b.top + 20]; });
    await A.page.mouse.move(pts[0], pts[1]); await A.page.mouse.down(); await A.page.mouse.move(pts[0] + 40, pts[1] + 60, { steps: 4 }); const mid = await look(A); await A.page.mouse.move(pts[2], pts[3], { steps: 8 }); const held = await look(A); await A.page.mouse.up(); await A.wait(150); s = await look(A);
    check("拖着选：按着的时候样子不变，选到哪是哪", held.marks === 0 && mid.marks === 0 && MIX.slice(...s.sel).includes("| 甲 | 1 |") && MIX.slice(...s.sel).includes("引"), J([held.marks, MIX.slice(...s.sel)]));
    // 纸的空白处
    await A.eval(() => document.activeElement.blur()); await A.wait(80); check("焦点不在：全收起", (await look(A)).marks === 0);
    // 图
    await caret(A, "![图"); s = await look(A); check("进图：原文在上，图还在下面", s.marks >= 1 && (await A.eval(() => !!document.querySelector("#markdownPage .md-picture img"))), J(s.marks)); await shot(A, "picture");
    check("走这一段没有页面报错", A.errors.length === 0, A.errors.join(" / ")); await A.close();
  }
  if (part("换")) {
    const A = await device("A"); await open(A); await go(A, "空.md"); await toggle(A); await editing(A); let s;
    await A.eval(() => window.__xhw.focusWriting()); await type(A, "第一页的字"); await go(A, "另一页.md"); s = await editing(A);
    check("换页：编辑面跟着换，正文框是那一页的字", alone(s) && s.value === "另一页的字。\n" && s.drawn[0] === "另一页的字。", J(s)); await caret(A, "另一页的字。");
    await key(A, "Control+z", "Control+z"); check("换页之后撤销：不带上一页的字", (await look(A)).value === "另一页的字。\n", J((await look(A)).value));
    await go(A, "空.md"); check("回到上一页：写过的在", (await look(A)).value === "第一页的字", J((await look(A)).value));
    await go(A, "纯文本.txt"); s = await until(A, (x) => x.mode === ""); check("到纯文本页：照原文", alone(s) && s.raw && s.value.startsWith("**照原文**"), J(s)); await go(A, "空.md"); check("再回 Markdown 页：又是所见即所得", alone(await editing(A)));
    // 长页：换页从头看起，切换显示停在读到的地方
    await go(A, "长.md"); await editing(A); await A.wait(150); check("换到长页：停在开头", (await look(A)).top === 0, J((await look(A)).top));
    await caret(A, "e^x"); await A.wait(250); const row = () => A.eval(() => { const s = getSelection(); const r = s.rangeCount ? s.getRangeAt(0).getClientRects()[0] ?? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).getBoundingClientRect() : null; return r && [r.top, r.bottom]; });
    let r = await row(); check("光标跳到远处：那一行露在屏上", r && r[0] > 40 && r[1] < 800, J(r));
    await toggle(A); await until(A, (x) => x.mode === ""); await A.wait(150); const raw = await A.eval(() => { const e = document.getElementById("editor"), m = document.querySelector(".body-mirror"), lh = parseFloat(getComputedStyle(e).lineHeight), keep = m.value; m.value = e.value.slice(0, e.selectionEnd); const n = Math.round(m.scrollHeight / lh); m.value = keep; return e.getBoundingClientRect().top + (n - 1) * lh; });
    check("切回原文：光标那一行在屏上差不多的高度", Math.abs(raw - r[0]) < 60, J([raw, r])); await toggle(A); await editing(A); await A.wait(200); const r2 = await row(); check("再切过来：还在那里", r2 && Math.abs(r2[0] - r[0]) < 60, J([r2, r]));
    // 换行时滚多少
    await caret(A, "第 60 行，接着往下写。"); await A.wait(200); const tops = []; for (let i = 0; i < 25; i++) { await A.page.keyboard.press("Enter"); await A.wait(40); tops.push((await look(A)).top); } const lh = await A.eval(() => parseFloat(getComputedStyle(document.getElementById("editor")).lineHeight)); const steps = tops.map((t, i) => (i ? t - tops[i - 1] : 0));
    check("一行一行往下写：一次最多滚一行", steps.every((d) => d >= 0 && d <= lh + 1) && steps.some((d) => d > 0), J(steps)); r = await row(); check("光标那一行没被压在下面", r && r[1] < 800 - 8, J(r));
    // 锁、逐段、像素字体
    await go(A, "混排.md"); await editing(A); await A.eval(() => window.__xhw.project.toggleReadOnly?.()); s = await until(A, (x) => x.mode === "finished"); const locked = s.mode === "finished";
    check("锁上：换成成品，写不进去", locked && s.rich && !s.writable && !s.raw, J(s)); await A.eval(() => window.__xhw.project.toggleReadOnly?.()); s = await editing(A); check("解锁：回到能写的那一种", alone(s) && s.value === MIX, J(s.mode)); await A.wait(100); await A.eval(() => window.__xhw.focusWriting()); await caret(A, "最后一行。"); await type(A, "好"); check("解锁之后接着写", (await look(A)).value.includes("最后一行。好"));
    await key(A, "Alt+t"); s = await until(A, (x) => x.mode === ""); check("进逐段：编辑面收掉", !s.rich && s.mode === "" && (await A.eval(() => document.body.classList.contains("adv") && document.activeElement.id === "advInput")), J([s.mode, s.focus])); await type(A, "吗"); await key(A, "Alt+t"); s = await editing(A); check("出逐段：编辑面回来，字和焦点都在", alone(s) && s.value.includes("最后一行。好吗") && s.focus === "rich", J([s.focus, s.value.slice(-20)]));
    await A.eval(() => { const i = document.querySelector('#editorFontPicker input[value="pixel"]'); i.click(); }); s = await until(A, (x) => x.mode === ""); check("像素字体：照原文", s.raw && !s.rich, J(s.mode)); await toggle(A); await A.wait(200); s = await look(A); check("像素字体里点切换钮：说一句，不换", s.raw && !s.rich && /像素/.test(s.status), J(s.status)); console.log("    提示：" + s.status);
    await A.eval(() => { document.querySelector('#editorFontPicker input[value="sans"]').click(); }); await A.wait(300); s = await look(A); s = await editing(A); check("换回来：又是所见即所得", alone(s), J(s.mode));
    // 上下对行开关、字号
    await caret(A, "最后一行"); await type(A, "写"); const same = (await look(A)).value; await A.eval(() => { document.getElementById("rowAlignToggle")?.click(); }); await A.wait(300); s = await look(A); check("关掉上下对行：当场重画，字、选区不变", alone(s) && s.value === same && (await A.eval(() => !document.querySelector("#markdownPage .md-rows"))), J(s.mode)); await shot(A, "free"); await A.eval(() => { document.getElementById("rowAlignToggle")?.click(); }); await A.wait(200);
    await A.eval(() => { const n = document.getElementById("fontScaleSelect"); n.value = "1.3"; n.dispatchEvent(new Event("change", { bubbles: true })); }); await A.wait(300); await key(A, "Control+z"); s = await look(A); check("换字号：重画，撤销还在", alone(s) && s.value === same.replace("最后一行写", "最后一行"), J(s.value.slice(-20)));
    // 规整标点、贴图、拖进来的文件
    await go(A, "空.md"); await editing(A); await A.eval(() => window.__xhw.focusWriting()); await key(A, "Control+a"); await type(A, "他说,好."); await A.eval(() => document.getElementById("tidyPunctButton").click()); await A.wait(200); s = await look(A); check("规整标点：编辑面跟上", /他说，好。/.test(s.value) && s.drawn.join("\n") === s.value, J([s.value, s.drawn])); await A.eval(() => window.__xhw.focusWriting()); await key(A, "Control+z"); s = await look(A); check("规整标点能撤销", s.value === "他说,好." && s.drawn.join("\n") === s.value, J([s.value, s.drawn]));
    await A.eval((b64) => { const f = new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], "x.png", { type: "image/png" }), dt = new DataTransfer(); dt.items.add(f); document.querySelector("#markdownPage .cm-content").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); }, PNG.toString("base64")); await A.wait(300);
    check("贴图片：和正文一样先问加不加成新页，字里不多东西", await A.eval(() => !document.getElementById("sheetModal")?.classList.contains("hidden") && /图/.test(document.body.innerText)) && (await look(A)).value === "他说,好.", J((await look(A)).value)); await key(A, "Escape");
    check("换这一段没有页面报错", A.errors.length === 0, A.errors.join(" / ")); await A.close();
  }

  if (part("稿")) {
    const A = await device("A"); await A.boot(server.url); await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await A.wait(300); let s;
    await toggle(A); s = await editing(A); check("新的 Markdown 稿：空着就能切", alone(s) && s.value === "", J(s)); await A.eval(() => window.__xhw.focusWriting()); await type(A, "# 稿\n字 $a$ 与 ![图](x.png)\n"); await A.wait(700); await A.pushNow(); await A.wait(300);
    const name = await A.eval(() => window.__xhw.editor.state.name); check("落盘、推上去的是原文", (await w.cloudText(name)) === "# 稿\n字 $a$ 与 ![图](x.png)\n", J([name, await w.cloudText(name)]));
    check("单篇稿的图：写明没有放图的地方", await A.eval(() => /图/.test(document.querySelector("#markdownPage .md-image-note")?.textContent ?? "")));
    await A.eval(() => window.__xhw.newDraft({ kind: "txt" })); s = await until(A, (x) => x.mode === ""); check("新开纯文本稿：照原文", s.raw && s.value === "", J(s)); await A.eval((n) => window.__xhw.openAny(n), name); s = await editing(A); check("开回 Markdown 稿：又是所见即所得", alone(s) && s.value.startsWith("# 稿"), J(s));
    // 取不到包
    const B = await device("B"); await B.ctx.route(/markdown-view/, (r) => r.abort()); await B.boot(server.url); await B.eval(() => window.__xhw.newDraft({ kind: "md" })); await B.type("字"); await toggle(B); s = await until(B, (x) => x.mode === "" && x.status !== ""); await B.wait(300); s = await look(B); check("画法的包取不到：说一句，照原文写", s.raw && !s.rich && s.value === "字", J(s)); console.log("    提示：" + s.status); await B.type("再写"); check("照样能写", (await look(B)).value === "字再写");
    const C = await device("C"); await C.ctx.route(/katex\.min\.js/, (r) => r.abort()); await C.boot(server.url); await C.eval(() => window.__xhw.newDraft({ kind: "md" })); await C.type("设 $x$ 吧"); await toggle(C); s = await editing(C); check("公式引擎取不到：别的照画，公式露原文", alone(s) && s.math === 0 && s.drawn.join().includes("$x$"), J(s)); await C.eval(() => window.__xhw.focusWriting()); await type(C, "abc"); check("还能写", (await look(C)).value.includes("abc"));
    // 加密稿
    const E = await device("E"); await E.boot(server.url); await E.eval(() => window.__xhw.setPassword("e2e-pw")); await E.wait(200); await E.eval(() => window.__xhw.newDraft({ kind: "md", encrypted: true })); await E.wait(400); await toggle(E); await editing(E); await E.eval(() => window.__xhw.focusWriting()); await type(E, "ZZSECRET $x$"); await E.wait(900); await E.eval(() => window.__xhw.editor.flushLocal()); await E.eval(() => window.__xhw.lockNow()); await E.wait(700);
    check("加密稿锁上：页上一个字都不留", !(await E.eval(() => document.documentElement.outerHTML.includes("ZZSECRET"))) && (await E.text()) === "" && (await look(E)).mode === "", J(await look(E)));
    check("稿这一段没有页面报错", A.errors.length + E.errors.length === 0, [...A.errors, ...E.errors].join(" / ")); for (const d of [A, B, C, E]) await d.close();
  }

  if (part("云")) {
    const A = await device("A"), B = await device("B"); await A.boot(server.url); await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await A.wait(200); await A.type("# 云\n甲写的 $x$\n"); await A.wait(500); await A.pushNow(); await A.wait(300); const name = await A.eval(() => window.__xhw.editor.state.name);
    await B.boot(server.url); await B.wait(800); await B.eval((n) => window.__xhw.openAny(n), name); await B.wait(400); await toggle(B); let s = await editing(B); await B.eval(() => window.__xhw.focusWriting());
    await A.type("甲又写的\n"); await A.wait(500); await A.pushNow(); await A.wait(300); await B.eval(() => window.__xhw.editor.refreshIfClean()); s = await until(B, (x) => x.value.includes("甲又写的")); await B.wait(200); s = await look(B);
    check("云端快进：正文框和编辑面都是新的那一份", alone(s) && s.value === "# 云\n甲写的 $x$\n甲又写的\n" && s.drawn.some((l) => l === "甲又写的"), J(s)); await key(B, "Control+z"); check("撤销回不到快进之前", (await look(B)).value.includes("甲又写的"));
    await caret(B, "甲又写的"); await type(B, "，乙接着"); await B.wait(600); await B.pushNow(); await B.wait(300); check("快进之后接着写、接着推", (await w.cloudText(name)) === "# 云\n甲写的 $x$\n甲又写的，乙接着\n", J(await w.cloudText(name)));
    // 快进的下载途中：不收字
    await A.eval(() => window.__xhw.editor.refreshIfClean()); await A.wait(400); await A.type("甲三\n"); await A.wait(500); await A.pushNow(); await A.wait(300); let free; w.gate.holdDownloads = new Promise((r) => { free = r; }); const pull = B.eval(() => window.__xhw.editor.refreshIfClean()); await B.wait(500); await type(B, "途中"); const during = await look(B); free(); w.gate.holdDownloads = null; await pull; await B.wait(400); s = await look(B);
    check("快进的下载途中打的字：不写进将要被换掉的那一份；换完是云端那一份", !during.value.includes("途中") && s.value.includes("甲三") && s.drawn.includes("甲三"), J([during.value, s.value])); await type(B, "后"); check("换完又能写", (await look(B)).value.includes("后"), J((await look(B)).value));
    check("云这一段没有页面报错", A.errors.length + B.errors.length === 0, [...A.errors, ...B.errors].join(" / ")); await A.close(); await B.close();
  }

  if (part("触")) {
    for (const [tag, width, height] of [["phone", 375, 667], ["tablet", 744, 1133]]) for (const ime of [true, false]) {
      const T = await device(tag, { width, height, ime, context: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }); await open(T); await T.wait(900); await go(T, "混排.md"); await toggle(T); let s = await editing(T); await T.eval(() => window.__xhw.focusWriting()); await T.wait(400); s = await look(T);
      const name = `${tag}${ime ? " · 内置输入法开着" : " · 系统输入法"}`, dock = await T.eval(() => document.body.classList.contains("ime-docked")); check(`${name}：app 的软键盘${ime ? "露着" : "不出来"}`, alone(s) && dock === ime, J([s.mode, dock, s.status]));   // 软键盘怎么打字在 probe/md-input
      const at = await T.eval(() => { const l = [...document.querySelectorAll("#markdownPage .cm-line")].find((x) => x.textContent.startsWith("正文里")).getBoundingClientRect(); return [l.left + 60, l.top + l.height / 2]; }); await T.page.touchscreen.tap(...at); await T.wait(300); s = await look(T); check(`${name}：点一下，光标到那里`, s.focus === "rich" && s.sel[0] >= MIX.indexOf("正文里") && s.sel[0] < MIX.indexOf("正文里") + 12, J([s.focus, s.sel]));
      if (!ime) { await T.page.keyboard.type("x"); await T.wait(100); check(`${name}：打得进去`, (await look(T)).value.length === MIX.length + 1); } const wide = await T.eval(() => document.documentElement.scrollWidth - innerWidth + document.querySelector("main.surface").scrollWidth - document.querySelector("main.surface").clientWidth); check(`${name}：没有撑宽`, wide <= 0, J(wide)); await caret(T, "\\frac"); await T.wait(250); await shot(T, `${tag}-${ime ? "ime" : "sys"}`);
      await toggle(T); await until(T, (x) => x.mode === ""); await T.eval(() => window.__xhw.focusWriting()); await T.wait(400); check(`${name}：切回原文，软键盘照旧`, (await T.eval(() => document.body.classList.contains("ime-docked"))) === ime, ""); check(`${name}：没有页面报错`, T.errors.length === 0, T.errors.join(" / ")); await T.close();
    }
  }

  if (part("余")) {
    const A = await device("A");
    await A.ctx.addInitScript(() => { let up = null; const kit = { get window() { return up; }, requestWindow: async () => { up = window.open("about:blank", "_blank", "width=500,height=300"); return up; } }; try { Object.defineProperty(window, "documentPictureInPicture", { configurable: true, get: () => kit }); } catch { /* ignore */ } });   // 小窗用同源弹窗顶替：无头里没有真的
    await open(A); await go(A, "混排.md"); await toggle(A); let s = await editing(A);
    await A.eval(() => { document.documentElement.dataset.theme = "night"; }); await caret(A, "x^2"); await A.wait(300); s = await look(A); await shot(A, "night"); check("夜间：公式预览露着", s.card, J(s));
    await A.eval(() => { delete document.documentElement.dataset.theme; }); await click(A, ".math-preview"); s = await look(A); check("点公式预览：焦点、选区都不动", s.focus === "rich" && s.value.slice(0, s.sel[0]).endsWith("x^2") && s.card, J([s.focus, s.sel, s.card]));
    await A.page.keyboard.press("Alt+p"); await A.wait(700); let mini = await A.eval(() => { const m = window.documentPictureInPicture.window; return m && { md: ["pending", "finished", "editing"].filter((x) => m.document.body.classList.contains("md-" + x)).join(), rich: !!m.document.querySelector(".cm-content"), value: m.document.getElementById("editor")?.value ?? null, seen: m.document.getElementById("advInput")?.getClientRects().length ?? 0 }; });
    check("开小窗：里面照原文，编辑面收掉", mini && mini.md === "" && !mini.rich && mini.value === MIX && mini.seen > 0, J(mini));
    await A.eval(() => window.documentPictureInPicture.window.close()); await A.page.waitForFunction(() => !!document.getElementById("markdownPage"), null, { timeout: 5000 }); s = await until(A, (x) => x.mode === "editing", 6000); check("收回小窗：又是所见即所得", alone(s) && s.value === MIX, J([s.mode, s.raw, s.rich]));
    check("余这一段没有页面报错", A.errors.length === 0, A.errors.join(" / ")); await A.close();
  }

  if (part("长")) {
    const A = await device("A"); await A.boot(server.url); await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await A.wait(200); const long = Array.from({ length: 300 }, (_, i) => (i % 10 === 3 ? `设 $x_{${i}}^2$ 与 **第 ${i} 个** 相等。` : `第 ${i} 段，${"写字写字写字写字写字".repeat(5)}。`)).join("\n\n") + "\n\n尾";
    await A.eval((v) => { const e = document.getElementById("editor"); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }, long); await A.wait(400); await toggle(A); await editing(A); await A.wait(300); await caret(A, "\n\n尾"); await A.wait(300); let s = await look(A); check(`长稿 ${long.length} 字：只画屏幕附近的`, (await A.eval(() => document.querySelectorAll("#markdownPage .cm-line").length)) < 200, J(await A.eval(() => document.querySelectorAll("#markdownPage .cm-line").length)));
    await A.eval(() => { window.__ms = []; const c = document.querySelector("#markdownPage .cm-content"); let t = 0; addEventListener("keydown", () => { t = performance.now(); }, true); new MutationObserver(() => { if (t) { window.__ms.push(performance.now() - t); t = 0; } }).observe(c, { subtree: true, childList: true, characterData: true }); }); await type(A, "一二三四五六七八九十abcdefghij"); console.log("    每个键到字上屏（ms）：" + J(await A.eval(() => window.__ms.map((x) => Math.round(x)))));
    check("长稿末尾打字", (await look(A)).value === long + "一二三四五六七八九十abcdefghij"); check("长这一段没有页面报错", A.errors.length === 0, A.errors.join(" / ")); await A.close();
  }
} finally { await w.close(); await server.close(); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
