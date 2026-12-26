// 所见即所得里，公式在排好的样子上直接改（工单 keyboard「新键盘」第 4 刀）的无头实测。created 2026-12-25 by Claude Code（会话 wxhw-kb4）
//   核：一句话中间插一条、回改下标、撤销重做、保存重开；空公式走开不留东西；全程不露 LaTeX，手工修原文的入口还在；
//       公式开着时切显示、锁上、换页、换稿、规整标点、云端快进，旧的那一条写不进新的字里；关着时和以前一样；纯文本、像素屏、锁着的稿不受影响；
//       点、走、退格进出，块、引用、列表里的块，长块横着滚，剪贴板，软键盘和触屏，语音退格。
//   现在 app 里没有开关：探针从 window.__xhw.formula 打开它（选项和键面 = 第 5 刀）。
//   用法：在仓目录里 node probe/md-formula/md-formula.mjs [截图目录] [段名]
const ROOT = process.cwd(), SHOTS = process.argv[2] || null, ONLY = process.argv[3] ?? "";
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer(), w = await createWorld(), J = JSON.stringify;
const part = (name) => !ONLY || name.startsWith(ONLY);

/** 开一台设备，进一篇新的 Markdown 稿，写上 text；on = 公式在排好的样子上改。 */
async function start(tag, text, { on = true, ...opts } = {}) {
  const D = await w.device(tag, opts);
  await D.boot(server.url);
  if (opts.ime) await D.page.waitForFunction(() => window.__xhw.ime.initialized && !window.__xhw.ime.initializeError, null, { timeout: 30000 });
  await D.eval((x) => window.__xhw.formula.enable(x), on);
  await D.eval(() => window.__xhw.newDraft({ kind: "md" })); await rich(D);
  if (text != null) await fill(D, text);
  return D;
}
const rich = async (D) => { await D.page.waitForFunction(() => document.body.classList.contains("md-editing"), null, { timeout: 8000 }); await D.wait(200); };
/** 整份换掉（走正文框）。等公式都画出来。 */
const fill = async (D, text) => {
  await D.eval((v) => { const e = document.getElementById("editor"); e.setRangeText(v, 0, e.value.length, "end"); e.dispatchEvent(new Event("input", { bubbles: true })); window.__xhw.focusWriting(); }, text);
  if (text.includes("$")) await D.page.waitForFunction(() => document.querySelector("#markdownPage .katex, #markdownPage .md-tex"), null, { timeout: 8000 });
  await D.eval(() => document.fonts.ready.then(() => undefined)); await D.wait(150);
};
/** state = 开着的那条公式（原文，光标在第几层第几个字）；tex = 露着 LaTeX 的有几处；bar = 公式里的光标在屏上哪里。 */
const look = (D) => D.eval(() => {
  const e = document.getElementById("editor"), h = document.getElementById("markdownPage"), cm = h?.querySelector(".cm-content"), a = document.activeElement, s = window.__xhw.formula.desk()?.state() ?? null, bar = h?.querySelector(".formula-caret"), r = bar && !bar.hidden ? bar.getBoundingClientRect() : null, card = h?.querySelector(".math-preview");
  return { value: e.value, sel: [e.selectionStart, e.selectionEnd], state: s && { tex: s.tex, at: s.caret.at, row: s.caret.row, anchor: s.anchor ? s.anchor.at : null }, open: h?.querySelectorAll(".formula-field").length ?? 0, tex: h?.querySelectorAll(".md-tex, .md-source").length ?? 0, math: h?.querySelectorAll(".katex").length ?? 0,
    focus: a?.classList.contains("formula-field") ? "formula" : a && a === cm ? "rich" : a === e ? "raw" : a?.id || a?.tagName, mode: ["pending", "finished", "editing"].filter((m) => document.body.classList.contains("md-" + m)).join(), bar: r && [r.left, r.top, r.height], card: !!card && !card.hidden, drawn: cm ? [...cm.querySelectorAll(".cm-line")].map((l) => l.textContent.replace(/[​⁠]/g, "")) : [], toast: document.querySelector(".toast")?.textContent ?? "" };
});
const until = async (D, want, ms = 4000) => { const end = Date.now() + ms; for (;;) { const s = await look(D); if (want(s) || Date.now() > end) return s; await D.wait(30); } };
const keys = async (D, ...list) => { for (const k of list) { await D.page.keyboard.press(k); await D.wait(25); } await D.wait(60); };
const type = async (D, text) => { await D.page.keyboard.type(text); await D.wait(80); };
/** 光标放到 mark 后面第 d 个字。 */
const caret = async (D, mark, d = 0) => { await D.eval(([m, n]) => { const e = document.getElementById("editor"), i = e.value.indexOf(m); if (i < 0) throw new Error("mark not found: " + m); e.setSelectionRange(i + m.length + n, i + m.length + n); window.__xhw.focusWriting(); }, [mark, d]); await D.wait(120); };
const desk = async (D, name, ...args) => { const got = await D.eval(async ([n, a]) => { const x = await window.__xhw.formula.desk()[n](...a); return typeof x === "boolean" || typeof x === "string" ? x : x == null ? null : { did: x.did }; }, [name, args]); await D.wait(120); return got; };
const rect = (D, sel, n = 0) => D.eval(([s, i]) => { const r = document.querySelectorAll("#markdownPage " + s)[i].getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, [sel, n]);
const click = async (D, sel, x = 0.5, y = 0.5, n = 0, opts = {}) => { const r = await rect(D, sel, n); await D.page.mouse.click(r[0] + r[2] * x, r[1] + r[3] * y, opts); await D.wait(150); };
/** 点第 n 条画好的公式：x = 0 最左边，1 最右边（量的是排好的字，不是它占的那一条）。 */
const inkAt = (D, n, x, y = 0.5) => D.eval(([i, fx, fy]) => { const b = [...document.querySelectorAll("#markdownPage :is(.md-math, .md-math-block):not(:has(.formula-field))")][i].querySelectorAll(".katex-html .base"), l = b[0].getBoundingClientRect(), r = b[b.length - 1].getBoundingClientRect(); return [l.left + 1 + (r.right - l.left - 2) * fx, r.top + r.height * fy]; }, [n, x, y]);
const tapInk = async (D, n, x, y) => { await D.page.mouse.click(...(await inkAt(D, n, x, y))); await D.wait(150); };
const shot = async (D, name) => { if (SHOTS) await D.page.screenshot({ path: `${SHOTS}/${name}.png`, caret: "initial" }); };
const clean = async (D, name) => { check(`${name}：没有页面报错`, D.errors.length === 0, D.errors.join(" / ")); await D.close(); };
const toggle = (D) => D.eval(() => document.getElementById("edgeWysiwyg").click());
const shut = (s) => s.state === null && s.open === 0;   // 没有公式开着
const inside = (s) => s.state !== null && s.open === 1 && s.focus === "formula" && s.tex === 0;   // 开着一条，焦点在它里面，哪里都没露 LaTeX

try {
  if (part("句")) {
    const A = await start("sentence", "设数列满足条件，求通项。\n"); let s;
    await caret(A, "设数列"); check("插得进", (await desk(A, "insert", false)) === true); s = await look(A);
    check("刚插：稿子没变，焦点在空公式里，看得见空位", inside(s) && s.value === "设数列满足条件，求通项。\n" && s.state.tex === "", J(s)); check("空位看得见", (await rect(A, ".formula-field .formula-hole, .formula-field .formula-ground"))[2] > 4); await shot(A, "sentence-empty");
    await type(A, "a_n"); s = await look(A); check("打 a_n：写进稿子，下标不带多余的括号", inside(s) && s.value === "设数列$a_n$满足条件，求通项。\n", J(s)); await shot(A, "sentence-typed");
    await type(A, "+1"); s = await look(A); check("接着打在下标里", s.value === "设数列$a_{n+1}$满足条件，求通项。\n" && inside(s), J(s.value));
    await keys(A, "Space"); await type(A, "=2"); s = await look(A); check("空格出下标，接着写", s.value === "设数列$a_{n+1}=2$满足条件，求通项。\n", J(s.value));
    await keys(A, "Enter"); s = await look(A); check("回车回正文：光标在公式右边，公式留着排好的样子", shut(s) && s.focus === "rich" && s.tex === 0 && s.math === 1 && s.sel.join() === "14,14", J(s)); await type(A, "都"); s = await look(A); check("接着打的是正文", s.value === "设数列$a_{n+1}=2$都满足条件，求通项。\n" && s.tex === 0, J(s.value));
    // 回改下标：点到下标里的 n 后面
    const n = await A.eval(() => { const m = [...document.querySelectorAll("#markdownPage .md-math .katex-html .msupsub .mord.mathnormal")].find((e) => e.textContent === "n").getBoundingClientRect(); return [m.right - 1, m.top + m.height / 2]; });
    await A.page.mouse.click(...n); await A.wait(150); s = await look(A); check("点下标里的 n：光标落在 n 后面，不露 LaTeX", inside(s) && s.state.tex === "a_{n+1}=2" && s.state.at === 4, J(s.state)); await shot(A, "sentence-subscript");
    await keys(A, "Backspace"); await type(A, "k"); s = await look(A); check("改成 k", s.value === "设数列$a_{k+1}=2$都满足条件，求通项。\n" && inside(s), J(s.value));
    // 撤销重做
    await keys(A, "Control+z"); s = await look(A); check("撤一下：退掉 k，公式照旧开着，光标在原处", inside(s) && s.value === "设数列$a_{+1}=2$都满足条件，求通项。\n", J(s)); await keys(A, "Control+z"); s = await look(A); check("再撤：n 回来", inside(s) && s.value.includes("$a_{n+1}=2$") && s.state.tex === "a_{n+1}=2", J(s)); await keys(A, "Control+Shift+Z", "Control+y"); s = await look(A); check("重做两下：又是 k", inside(s) && s.value.includes("$a_{k+1}=2$"), J(s));
    await keys(A, "Enter", "Control+z"); s = await look(A); check("公式关了再撤：只改字，画面跟上，不露 LaTeX", s.value.includes("$a_{+1}=2$") && s.tex === 0 && s.math === 1, J(s)); await keys(A, "Control+y"); s = await look(A); check("再重做", s.value.includes("$a_{k+1}=2$") && s.tex === 0, J(s));
    const last = s.value; for (let i = 0; i < 30; i++) await A.page.keyboard.press("Control+z"); await A.wait(100); s = await look(A); check("一直撤：退回什么公式都没有", !s.value.includes("$") && shut(s), J(s.value)); for (let i = 0; i < 30; i++) await A.page.keyboard.press("Control+y"); await A.wait(100); s = await look(A); check("一直重做：回到最后的样子", s.value === last, J([s.value, last]));
    // 保存，另一台设备开
    await A.wait(600); await A.pushNow(); await A.wait(300); const name = await A.eval(() => window.__xhw.editor.state.name); check("推上去的就是稿子里的原文", (await w.cloudText(name)) === last, J(await w.cloudText(name)));
    const B = await w.device("sentence-b"); await B.boot(server.url); await B.wait(600); await B.eval(() => window.__xhw.formula.enable(true)); await B.eval((x) => window.__xhw.openAny(x), name); await rich(B); await B.page.waitForFunction(() => document.querySelector("#markdownPage .katex")); s = await look(B); check("另一台打开：公式是排好的", s.value === last && s.math === 1 && s.tex === 0, J(s)); await B.eval(() => window.__xhw.focusWriting()); await tapInk(B, 0, 1); await type(B, "0"); s = await look(B); check("点进去接着改", inside(s) && s.value.includes("$a_{k+1}=20$"), J(s.value));
    await clean(A, "句"); await clean(B, "句 · 另一台");
  }

  if (part("空")) {
    const TEXT = "甲乙丙。\n\n下一段\n", A = await start("blank", TEXT); let s;
    const ways = { "→": () => keys(A, "ArrowRight"), "←": () => keys(A, "ArrowLeft"), "回车": () => keys(A, "Enter"), "退格": () => keys(A, "Backspace"), "↓": () => keys(A, "ArrowDown"), "点别处": () => click(A, ".cm-line", 0.02, 0.5, 2), "焦点走了": () => A.eval(() => document.activeElement.blur()).then(() => A.wait(100)), "「回正文」": () => desk(A, "leave") };
    for (const display of [false, true]) for (const [name, go] of Object.entries(ways)) {
      await caret(A, display ? "甲乙丙。\n" : "甲乙"); const ok = await desk(A, "insert", display), opened = await look(A); await go(); s = await look(A);
      check(`空${display ? "公式块" : "公式"}，${name}：什么都不留`, ok && inside(opened) && shut(s) && s.value === TEXT && s.tex === 0, J([ok, opened.state, s]));
    }
    await caret(A, "甲乙"); await desk(A, "insert", false); await keys(A, "Space"); check("空格 = 退出一层：在最外层就停住，不出去", inside(await look(A))); await type(A, "xy"); await keys(A, "Backspace", "Backspace"); s = await look(A); check("写了又删光：稿子里已经没有定界符", s.value === TEXT && inside(s), J(s)); await keys(A, "ArrowRight"); await type(A, "字"); s = await look(A); check("走开接着写正文，落在原来那里", s.value === "甲乙字丙。\n\n下一段\n", J(s.value));
    await keys(A, "Control+z"); await caret(A, "甲乙"); await desk(A, "insert", false); await type(A, "x_"); await keys(A, "Enter"); s = await look(A); check("没填的下标：留着空框", s.value === "甲乙$x_{}$丙。\n\n下一段\n", J(s.value));
    // 不该插的地方
    await fill(A, "`代码 a` 和 [网](https://a.b/c) 和 $x$\n"); await caret(A, "`代码"); check("代码里插不进", (await desk(A, "insert", false)) === false && (await look(A)).value.startsWith("`代码 a`")); s = await look(A); check("插不进：没开着什么", shut(s), J(s.state));
    // 选着字插 = 替掉
    await fill(A, "把这几个字换掉\n"); await A.eval(() => { const e = document.getElementById("editor"); e.setSelectionRange(1, 5); window.__xhw.focusWriting(); }); await A.wait(80); await desk(A, "insert", false); await type(A, "x"); s = await look(A); check("选着字插：替掉", s.value === "把$x$换掉\n", J(s.value)); await keys(A, "Control+z", "Control+z"); s = await look(A); check("撤两下：字回来", s.value === "把这几个字换掉\n", J(s.value));
    await clean(A, "空");
  }

  if (part("块")) {
    const A = await start("block", "前面\n\n$$\n\\frac{a}{b}\n$$\n\n后面\n"); let s;
    const at = await rect(A, ".md-math-block .katex-html .mfrac"); await click(A, ".md-math-block .katex-html .mfrac", 0.5, 0.15); s = await look(A); const now = await rect(A, ".md-block .katex-html .mfrac");
    check("点公式块的分子：光标进分子，字不挪位", inside(s) && s.state.row === s.state.tex.indexOf("{a") + 1 && now.every((v, i) => Math.abs(v - at[i]) < 0.6), J([s.state, at, now])); await shot(A, "block");
    await type(A, "x"); s = await look(A); check("改分子", /\$\$\n\\frac\{(xa|ax)\}\{b\}\n\$\$/.test(s.value) && inside(s), J(s.value)); await keys(A, "Control+z");
    await keys(A, "Enter"); s = await look(A); check("回车：到下一行", shut(s) && s.value.slice(s.sel[0]) === "\n后面\n", J([s.value, s.sel]));
    // 走进走出
    await caret(A, "前面"); await keys(A, "ArrowDown"); s = await look(A); check("↓ 到块上面的空行", shut(s), J(s.sel)); await keys(A, "ArrowDown"); s = await look(A); check("↓ 进公式块", inside(s), J(s)); let hops = 0; while (!shut(await look(A)) && hops++ < 5) await keys(A, "ArrowDown"); s = await look(A); check("接着 ↓：出来，在下面那一行", shut(s) && s.value.slice(s.sel[0]).startsWith("\n后面") && s.focus === "rich", J([s.sel, hops]));
    await keys(A, "ArrowUp"); s = await look(A); check("↑ 从下面进", inside(s), J(s)); hops = 0; while (!shut(await look(A)) && hops++ < 5) await keys(A, "ArrowUp"); s = await look(A); check("接着 ↑：到上面那一行", shut(s) && s.sel[0] === 3, J(s.sel));
    await keys(A, "ArrowRight"); s = await look(A); check("→ 进公式的开头", inside(s) && s.state.at === 0, J(s.state)); await keys(A, "ArrowLeft"); s = await look(A); check("← 又出来", shut(s) && s.sel[0] === 3, J(s.sel)); await keys(A, "ArrowRight", "End", "ArrowRight"); s = await look(A); check("End、→：从右边出来到下一行", shut(s) && s.value.slice(s.sel[0]) === "\n后面\n", J(s.sel));
    await keys(A, "ArrowLeft"); s = await look(A); check("← 从下面进公式的末尾", inside(s) && s.state.at === s.state.tex.length, J(s.state)); await keys(A, "ArrowRight", "Backspace"); s = await look(A); check("空行上退格：先删空行，再进公式", inside(s) && s.value === "前面\n\n$$\n\\frac{a}{b}\n$$\n后面\n", J(s)); await keys(A, "Control+z");
    // 整篇只有公式、公式在最后
    await fill(A, "头\n$$x$$"); s = await look(A); check("光标落在公式块的末尾：进去", inside(s) && s.state.at === 1, J(s)); await caret(A, "头"); await click(A, ".md-math-block .katex-html .base", 0.9, 0.5); s = await look(A); check("公式在稿子最后：点得进", inside(s), J(s)); await keys(A, "End", "ArrowRight"); s = await look(A); check("→ 没地方去：留在里面", inside(s) && s.value === "头\n$$x$$", J(s)); await keys(A, "Enter"); await type(A, "接着写"); s = await look(A); check("回车：开出下一行接着写", s.value === "头\n$$x$$\n接着写" && shut(s), J(s.value));
    // 空行里插一块、挨着字插独立公式
    await fill(A, "一\n\n二\n"); await caret(A, "一\n"); await desk(A, "insert", true); await type(A, "E=m"); s = await look(A); check("空行里插公式块", s.value === "一\n$$E=m$$\n二\n" && inside(s), J(s.value)); await shot(A, "block-new"); await keys(A, "Enter"); s = await look(A); check("回车到下一行", s.value.slice(s.sel[0]) === "二\n", J(s.sel));
    await fill(A, ""); check("空稿里插公式块", (await desk(A, "insert", true)) && inside(await look(A)), J(await look(A))); await type(A, "z"); s = await look(A); check("写进去", s.value === "$$z$$", J(s.value)); await keys(A, "Control+z"); s = await look(A); check("撤到空", s.value === "", J(s.value));
    // 引用、列表里的块
    await fill(A, "> 引用\n>\n> $$\n> x\n> $$\n>\n> 尾\n\n- 项\n\n  $$\n  y\n  $$\n"); await tapInk(A, 0, 1); await type(A, "+1"); s = await look(A); check("引用里的公式块：> 都还在", s.value.startsWith("> 引用\n>\n> $$\n> x+1\n> $$\n>\n> 尾\n") && inside(s), J(s.value)); await keys(A, "Enter"); await tapInk(A, 1, 1); await type(A, "+2"); s = await look(A); check("列表里的公式块：缩进都还在", s.value.endsWith("- 项\n\n  $$\n  y+2\n  $$\n") && inside(s), J(s.value)); await shot(A, "block-nested");
    // 点一条的时候另一条开着
    await tapInk(A, 0, 0); s = await look(A); check("一条开着点另一条：换过去，只开一条", inside(s) && s.state.tex === "x+1", J(s.state)); await type(A, "0"); s = await look(A); check("字落在后点的那一条", s.value.includes("y+2") && /> (0x|x0)\+1/.test(s.value), J(s.value));
    // 多行的原文、环境：接不了手的照旧露原文
    await fill(A, "头\n\n$$\n\\verb|x|\n$$\n\n$\\foo$\n\n尾\n"); await tapInk(A, 0, 0.5); s = await look(A); check("接不了手的公式：照旧露 LaTeX，能手工改", shut(s) && s.tex > 0 && s.focus === "rich", J(s)); await caret(A, "\\fo"); s = await look(A); check("KaTeX 画不出的：照旧露 LaTeX", shut(s) && s.tex > 0, J(s));
    await clean(A, "块");
  }

  if (part("行")) {
    const A = await start("inline", "甲$x$乙$a$$b$丙 **粗$c$** 丁\n"); let s;
    await caret(A, "甲"); await keys(A, "ArrowRight"); s = await look(A); check("→ 进公式的开头", inside(s) && s.state.tex === "x" && s.state.at === 0, J(s)); await keys(A, "ArrowRight", "ArrowRight"); s = await look(A); check("→ 走完出来，在公式右边", shut(s) && s.sel[0] === 4 && s.tex === 0 && s.focus === "rich", J(s)); await keys(A, "ArrowLeft"); s = await look(A); check("← 进公式的末尾", inside(s) && s.state.at === 1, J(s.state)); await keys(A, "ArrowLeft", "ArrowLeft"); s = await look(A); check("← 走完出来，在公式左边", shut(s) && s.sel[0] === 1 && s.tex === 0, J(s));
    await keys(A, "End"); s = await look(A); await keys(A, "Home"); check("Home / End 经过公式：不进去也不露", shut(await look(A)) && s.tex === 0, J(s));
    await caret(A, "甲$x$"); await keys(A, "Backspace"); s = await look(A); check("公式右边退格：先进公式，字不删", inside(s) && s.value.startsWith("甲$x$乙") && s.state.at === 1, J(s)); await keys(A, "Backspace"); s = await look(A); check("再退：删公式里的字，稿子里定界符一起没了", inside(s) && s.value.startsWith("甲乙"), J(s)); await keys(A, "Backspace"); s = await look(A); check("空了再退：回正文，不多删", shut(s) && s.value.startsWith("甲乙") && s.sel[0] === 1, J(s)); await keys(A, "Control+z"); s = await look(A); check("撤一下：公式回来", s.value.startsWith("甲$x$乙"), J(s));
    await caret(A, "甲"); await keys(A, "Delete"); s = await look(A); check("公式左边 Delete：进公式的开头", inside(s) && s.state.at === 0, J(s)); await keys(A, "Delete"); s = await look(A); check("再 Delete：删右边的字", s.value.startsWith("甲乙"), J(s.value)); await keys(A, "ArrowRight", "Control+z");
    // 紧挨着的两条
    await fill(A, "甲$a$ $b$丙\n"); await caret(A, "$a$"); s = await look(A); check("停在公式右边：不露原文", shut(s) && s.tex === 0, J(s)); await type(A, "字"); s = await look(A); check("挨着公式打字：打在正文里，公式照旧排好", s.value === "甲$a$字 $b$丙\n" && s.tex === 0, J(s)); await caret(A, "甲"); await type(A, "子"); s = await look(A); check("公式左边打字", s.value === "甲子$a$字 $b$丙\n" && s.tex === 0, J(s));
    // 选区跨过公式
    await caret(A, "甲"); await keys(A, "Shift+End"); s = await look(A); check("选过公式：整条选上，不露原文", shut(s) && s.tex === 0 && s.sel[1] - s.sel[0] === s.value.length - 2, J(s)); await keys(A, "Delete"); s = await look(A); check("一起删掉", s.value === "甲\n", J(s.value)); await keys(A, "Control+z"); check("一起撤回", (await look(A)).value === "甲子$a$字 $b$丙\n");
    await caret(A, "甲子"); await keys(A, "Shift+ArrowRight"); s = await look(A); check("Shift+→：跨过一整条", s.value.slice(...s.sel) === "$a$" && shut(s) && s.tex === 0, J(s.sel));
    // 加粗、表格、链接里
    await fill(A, "**粗$c$** 尾\n\n| 甲 | 乙 |\n| --- | --- |\n| $t$ | 2 |\n\n[链$q$接](https://a.b/c)\n"); await click(A, ".cm-line .md-math .katex-html .base", 0.9, 0.5, 0); await type(A, "+1"); s = await look(A); check("加粗里的公式", s.value.startsWith("**粗$c+1$** 尾") && inside(s), J(s.value)); await keys(A, "Enter"); await click(A, ".md-table .md-math", 0.5, 0.5, 0); s = await look(A); check("表格里的公式：照旧露原文", shut(s) && s.focus === "rich" && s.drawn.some((l) => l.includes("| $t$ |")), J(s));
    // 选着一段再点公式；双击；拖选
    await fill(A, "头 $abcdef$ 尾\n"); const f = await rect(A, ".md-math .katex-html .base"); await A.page.mouse.move(f[0] + 2, f[1] + f[3] / 2); await A.page.mouse.down(); await A.wait(60); await A.page.mouse.move(f[0] + f[2] * 0.6, f[1] + f[3] / 2, { steps: 6 }); await A.page.mouse.up(); await A.wait(100); s = await look(A); check("按着拖：选公式里的一段", inside(s) && s.state.anchor !== null && s.state.anchor !== s.state.at, J(s.state)); await shot(A, "inline-picked"); await keys(A, "Backspace"); s = await look(A); check("退格删掉选中的", /^头 \$[a-f]{1,4}\$ 尾\n$/.test(s.value), J(s.value));
    await click(A, ".cm-line", 0.001, 0.5); s = await look(A); check("点回正文：公式收掉，光标在点的地方", shut(s) && s.focus === "rich" && s.sel[0] <= 1, J(s)); await type(A, "啊"); check("接着写正文", (await look(A)).value.replace("啊", "").startsWith("头 $"), J((await look(A)).value));
    await clean(A, "行");
  }

  if (part("源")) {
    const A = await start("source", "设 $x_1+y$ 吧\n"); let s;
    await tapInk(A, 0, 1); check("手工修原文", (await desk(A, "source")) === true); s = await look(A); check("露 LaTeX，光标在公式里对应的地方，下面有预览", shut(s) && s.tex === 1 && s.focus === "rich" && s.sel[0] === "设 $x_1+y".length, J(s)); s = await until(A, (x) => x.card); check("预览露着", s.card, J(s.card)); await shot(A, "source");
    await type(A, "^2"); s = await look(A); check("手工改", s.value === "设 $x_1+y^2$ 吧\n" && s.tex === 1, J(s)); await keys(A, "ArrowRight", "ArrowRight"); s = await look(A); check("光标离开：又排好", s.tex === 0 && s.math >= 1 && shut(s), J(s)); await keys(A, "ArrowLeft", "ArrowLeft"); s = await look(A); check("再走回来：在排好的样子上改", inside(s), J(s));
    await keys(A, "Enter"); await caret(A, " 吧"); await type(A, "$z$"); s = await look(A); check("在正文里手写 $z$：写的时候露原文，写完在公式外面就排好", s.value === "设 $x_1+y^2$ 吧$z$\n" && shut(s), J(s)); await type(A, "。"); s = await look(A); check("接着写：排好了", s.tex === 0 && s.math === 2, J(s));
    await clean(A, "源");
  }

  if (part("剪")) {
    const A = await start("clip", "设 $x_1+y$ 吧\n", { context: { permissions: ["clipboard-read", "clipboard-write"] } }), paste = async (t) => { await A.eval((x) => navigator.clipboard.writeText(x), t); await keys(A, "Control+v"); }, got = () => A.eval(() => navigator.clipboard.readText()); let s;
    await tapInk(A, 0, 1); await keys(A, "Control+c"); check("没选就复制：整条的 LaTeX", (await got()) === "$x_1+y$", J(await got())); await keys(A, "Shift+ArrowLeft", "Control+x"); s = await look(A); check("选一段剪切", (await got()) === "$y$" && s.value === "设 $x_1+$ 吧\n" && inside(s), J([await got(), s.value])); await keys(A, "Control+v"); s = await look(A); check("粘回来", s.value === "设 $x_1+y$ 吧\n", J(s.value));
    await paste("$\\frac{1}{2}$"); s = await look(A); check("粘带着 $ 的：去掉外面那一层", s.value === "设 $x_1+y\\frac{1}{2}$ 吧\n" && inside(s), J(s.value)); await paste("$$\nz\n$$"); s = await look(A); check("粘一整块", s.value.includes("\\frac{1}{2}z$"), J(s.value)); const keep = s.value; await paste("\\frac{"); s = await look(A); check("读不准的不粘", s.value === keep && inside(s), J(s.value));
    await keys(A, "Control+a", "Control+x"); s = await look(A); check("全选剪掉：公式空了", s.value === "设  吧\n" && inside(s), J(s.value)); await keys(A, "Control+z"); check("撤回来", (await look(A)).value === keep); await keys(A, "Enter", "Control+a", "Control+c"); check("在正文里复制：还是正文", (await got()) === keep, J(await got()));
    await clean(A, "剪");
  }

  if (part("换")) {
    const TEXT = "甲 $x+1$ 乙,好.\n\n$$\ny\n$$\n\n尾\n", A = await start("switch", TEXT), into = async () => { await tapInk(A, 0, 1); const s = await look(A); check("（公式开着）", inside(s) && s.state.tex.startsWith("x+1"), J(s)); }; let s;
    const late = (name) => A.eval(() => { const el = window.__old; el?.dispatchEvent(new KeyboardEvent("keydown", { key: "7", bubbles: true, cancelable: true })); window.__oldDesk?.act({ type: "insert", tex: "7" }); window.__oldDesk?.paste("7"); return document.getElementById("editor").value.includes("7"); }).then((bad) => check(`${name}：旧的那一条再收到键，写不进来`, !bad)), hold = () => A.eval(() => { window.__old = document.querySelector("#markdownPage .formula-field"); window.__oldDesk = window.__xhw.formula.desk(); });
    // 切显示
    await into(); await hold(); await toggle(A); await A.wait(400); s = await look(A); check("切回原文：公式收掉，字不变，焦点在正文框，光标在公式右边", s.mode === "" && s.value === TEXT && s.focus === "raw" && s.sel[0] === 7, J(s)); await late("切回原文"); await type(A, "啊"); s = await look(A); check("接着写在公式后面", s.value === TEXT.replace("$x+1$", "$x+1$啊"), J(s.value)); await keys(A, "Control+z"); await toggle(A); await rich(A); s = await look(A); check("切过来：开关还开着，公式排好", s.value === TEXT && s.tex === 0 && s.math === 2, J(s));
    // 规整标点
    await into(); await hold(); await A.eval(() => document.getElementById("tidyPunctButton").click()); await A.wait(250); s = await look(A); check("规整标点：公式收掉，字照规整的", s.value.startsWith("甲 $x+1$ 乙，好。") && shut(s), J(s)); await late("规整标点"); await A.eval(() => window.__xhw.focusWriting()); await keys(A, "Control+z"); check("撤规整", (await look(A)).value === TEXT, J((await look(A)).value));
    // 字号、对行、字体
    await into(); await A.eval(() => { const n = document.getElementById("fontScaleSelect"); n.value = "1.3"; n.dispatchEvent(new Event("change", { bubbles: true })); }); await A.wait(400); s = await look(A); check("换字号：照新的尺寸重排，字不变", s.value === TEXT && s.tex === 0 && s.open <= 1, J(s)); await A.eval(() => { document.getElementById("rowAlignToggle")?.click(); }); await A.wait(300); await A.eval(() => window.__xhw.focusWriting()); await into(); await shot(A, "switch-free"); await type(A, "0"); s = await look(A); check("关掉上下对行：照样改", s.value === TEXT.replace("x+1", "x+10"), J(s.value)); await keys(A, "Control+z", "Enter"); await A.eval(() => { document.getElementById("rowAlignToggle")?.click(); const n = document.getElementById("fontScaleSelect"); n.value = "1"; n.dispatchEvent(new Event("change", { bubbles: true })); }); await A.wait(300);
    await into(); await A.eval(() => { document.querySelector('#editorFontPicker input[value="pixel"]').click(); }); await A.wait(400); s = await look(A); check("像素字体：照原文，公式收掉", s.mode === "" && s.value === TEXT && s.open === 0, J(s)); check("像素字体里没有这一面", (await A.eval(() => window.__xhw.formula.desk())) === null); await A.eval(() => { document.querySelector('#editorFontPicker input[value="sans"]').click(); }); await rich(A);
    // 逐段
    await A.eval(() => window.__xhw.focusWriting()); await into(); await hold(); await keys(A, "Alt+t"); await A.wait(300); s = await look(A); check("进逐段：公式收掉，字不变", s.mode === "" && s.value === TEXT && s.open === 0, J(s)); await late("逐段"); await keys(A, "Alt+t"); await rich(A); check("出逐段", (await look(A)).value === TEXT);
    // 换稿：旧的那一条写不进新稿
    await A.eval(() => window.__xhw.focusWriting()); await into(); await type(A, "2"); await hold(); await A.wait(500); const name = await A.eval(() => window.__xhw.editor.state.name); await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await rich(A); s = await look(A); check("换一篇新稿：空的，没有公式开着", s.value === "" && shut(s), J(s)); await late("换稿"); await A.eval(() => window.__xhw.focusWriting()); await desk(A, "insert", false); await type(A, "n"); await keys(A, "Enter"); check("新稿里插公式", (await look(A)).value === "$n$", J((await look(A)).value)); await keys(A, "Control+z", "Control+z", "Control+z"); s = await look(A); check("新稿里撤销：撤不出上一篇的字", s.value === "", J(s.value)); await A.wait(300);
    await A.eval((n) => window.__xhw.openAny(n), name); await rich(A); s = await until(A, (x) => x.value !== ""); check("回到上一篇：换走之前写的都在", s.value === TEXT.replace("x+1", "x+12"), J(s.value));
    // 纯文本稿
    await A.eval(() => window.__xhw.focusWriting()); await A.wait(150); await tapInk(A, 0, 1); await hold(); await A.eval(() => window.__xhw.newDraft({ kind: "txt" })); await A.wait(500); s = await look(A); check("到纯文本稿：没有编辑面", s.mode === "" && s.value === "" && (await A.eval(() => window.__xhw.formula.desk())) === null, J(s)); await late("纯文本稿"); await A.eval(() => window.__xhw.focusWriting()); await type(A, "$x$"); s = await look(A); check("纯文本稿里 $x$ 就是三个字", s.value === "$x$" && s.math === 0 && s.focus === "raw", J(s));
    await clean(A, "换");
    // 公式引擎还没取回来的时候换了稿：插的那一下不落到新稿上
    const L = await start("switch-late", "没有公式的一篇\n"); let let_go; const held = new Promise((r) => { let_go = r; });
    await L.page.route("**/katex.min.js", async (r) => { await held; await r.continue(); });
    await caret(L, "没有"); await L.eval(() => { window.__late = window.__xhw.formula.desk().insert(false); }); await L.wait(200); check("（引擎还在路上）", await L.eval(() => !globalThis.katex));
    await L.eval(() => window.__xhw.newDraft({ kind: "md" })); await rich(L); await L.eval(() => { const e = document.getElementById("editor"); e.setRangeText("新稿里的字", 0, 0, "end"); e.dispatchEvent(new Event("input", { bubbles: true })); e.setSelectionRange(1, 4); window.__xhw.focusWriting(); }); await L.wait(150);
    let_go(); const did = await L.eval(() => window.__late); await L.wait(300); s = await look(L); check("引擎取回来前换了稿：不插，选着的字还在", did === false && s.value === "新稿里的字" && shut(s), J([did, s]));
    await desk(L, "insert", false); await type(L, "x"); s = await look(L); check("之后在新稿里照样插得进", s.value === "新$x$字" && inside(s), J(s)); await clean(L, "换 · 引擎还在路上");
  }

  if (part("书")) {   // 换页、锁
    const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs"); ensureZipLoaded(); const { zipPack } = await import(ROOT + "/src/zip.ts");
    const files = { "甲.md": "甲页 $x$ 尾\n", "乙.md": "乙页 $x$ 尾\n" }, names = Object.keys(files), written = [];
    const book = new Uint8Array(await (await zipPack([{ path: "graph.json", data: J({ format: "webxiaoheiwu", version: 3, minor: 1, patch: 0, wroteWith: "v4.0.12", trunk: names, order: {}, pages: Object.fromEntries(names.map((n, i) => [n, { links: [], created: i + 1, modified: i + 1 }])) }) }, ...names.map((n) => ({ path: "pages/" + n, data: files[n] })), { path: ".webxiaoheiwu/editor-state.json", data: J({ version: 1, minor: 2, patch: 0, last: "甲.md", back: [] }) }])).arrayBuffer());
    const A = await w.device("book"); await A.boot(server.url); await A.eval(() => window.__xhw.formula.enable(true)); let s;
    await A.eval((data) => { const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)); void window.__xhw.openLocalBook({ fileName: "样本.webxiaoheiwu.zip", canWriteBack: true, read: async () => new Blob([bytes]), write: async () => "written" }); }, Buffer.from(book).toString("base64")); await rich(A); await A.page.waitForFunction(() => document.querySelector("#markdownPage .katex"));
    const go = async (n) => { await A.eval((x) => window.__xhw.project.jump(x), n); await A.wait(350); };
    await A.eval(() => window.__xhw.focusWriting()); await tapInk(A, 0, 1); await type(A, "1"); await go("乙.md"); s = await look(A); check("公式开着换页：那一页是自己的字，没有公式开着", s.value === files["乙.md"] && shut(s), J(s)); await A.eval(() => window.__xhw.focusWriting()); await tapInk(A, 0, 1); await type(A, "2"); s = await look(A); check("在第二页改：写进第二页", s.value === "乙页 $x2$ 尾\n", J(s.value)); await keys(A, "Control+z", "Control+z", "Control+z"); s = await look(A); check("撤销不带上一页的字", s.value === files["乙.md"], J(s.value)); await go("甲.md"); check("回第一页：写过的在", (await look(A)).value === "甲页 $x1$ 尾\n", J((await look(A)).value));
    // 锁上
    await A.eval(() => window.__xhw.focusWriting()); await tapInk(A, 0, 1); await A.eval(() => { window.__old = document.querySelector("#markdownPage .formula-field"); window.__oldDesk = window.__xhw.formula.desk(); }); await A.eval(() => window.__xhw.project.toggleReadOnly()); s = await until(A, (x) => x.mode === "finished"); await A.wait(200); s = await look(A); check("公式开着锁上：换成成品，没有编辑面", s.mode === "finished" && s.open === 0 && s.value === "甲页 $x1$ 尾\n", J(s)); check("锁着：旧的那一条写不进来", !(await A.eval(() => { window.__old.dispatchEvent(new KeyboardEvent("keydown", { key: "7", bubbles: true })); window.__oldDesk.act({ type: "insert", tex: "7" }); return document.getElementById("editor").value.includes("7"); })));
    await tapInk(A, 0, 0.5); s = await look(A); check("锁着点公式：什么都不开", s.open === 0 && s.tex === 0 && s.value === "甲页 $x1$ 尾\n", J(s)); await A.eval(() => window.__xhw.project.toggleReadOnly()); await rich(A); await A.eval(() => window.__xhw.focusWriting()); await tapInk(A, 0, 1); await type(A, "3"); s = await look(A); check("解锁：又能改", s.value === "甲页 $x13$ 尾\n" && inside(s), J(s));
    await A.eval(() => window.__xhw.project.removeCurrent?.()); await clean(A, "书"); void written;
  }

  if (part("云")) {
    const A = await start("cloud-a", "云 $x$ 尾\n"); await A.wait(500); await A.pushNow(); await A.wait(300); const name = await A.eval(() => window.__xhw.editor.state.name), B = await w.device("cloud-b"); let s;
    await B.boot(server.url); await B.wait(700); await B.eval(() => window.__xhw.formula.enable(true)); await B.eval((n) => window.__xhw.openAny(n), name); await rich(B); await B.page.waitForFunction(() => document.querySelector("#markdownPage .katex")); await B.eval(() => window.__xhw.focusWriting()); await tapInk(B, 0, 1); s = await look(B); check("另一台公式开着", inside(s), J(s));
    await B.eval(() => { window.__old = document.querySelector("#markdownPage .formula-field"); }); await caret(A, "尾"); await type(A, "巴"); await A.wait(500); await A.pushNow(); await A.wait(300); await B.eval(() => window.__xhw.editor.refreshIfClean()); s = await until(B, (x) => x.value.includes("巴")); await B.wait(250); s = await look(B); check("云端快进：正文是云端那一份，公式是排好的", s.value === "云 $x$ 尾巴\n" && s.tex === 0 && s.open <= 1, J(s)); await B.eval(() => window.__old.dispatchEvent(new KeyboardEvent("keydown", { key: "7", bubbles: true }))); check("旧的那一条写不进来", (await look(B)).value === "云 $x$ 尾巴\n");
    await B.eval(() => window.__xhw.focusWriting()); await B.wait(100); await tapInk(B, 0, 1); await type(B, "+1"); await B.wait(600); await B.pushNow(); await B.wait(300); check("快进之后接着改、接着推", (await w.cloudText(name)) === "云 $x+1$ 尾巴\n", J(await w.cloudText(name)));
    // 快进的下载途中：不收字
    await A.eval(() => window.__xhw.editor.refreshIfClean()); await A.wait(400); await caret(A, "巴"); await type(A, "三"); await A.wait(500); await A.pushNow(); await A.wait(300); let free; w.gate.holdDownloads = new Promise((r) => { free = r; }); const pull = B.eval(() => window.__xhw.editor.refreshIfClean()); await B.wait(500); await type(B, "9"); const during = await look(B); free(); w.gate.holdDownloads = null; await pull; await B.wait(400); s = await look(B); check("下载途中在公式里打的字：不写进将要被换掉的那一份", !during.value.includes("9") && s.value === "云 $x+1$ 尾巴三\n", J([during.value, s.value]));
    await clean(A, "云"); await clean(B, "云 · 另一台");
  }

  if (part("关")) {   // 开关关着 = 以前的样子
    const A = await start("off", "设 $x+1$ 吧\n\n$$\ny\n$$\n\n尾\n", { on: false }); let s;
    await tapInk(A, 0, 0.5); s = await look(A); check("关着：点公式露 LaTeX", s.open === 0 && s.tex === 1 && s.focus === "rich" && s.sel[0] >= 2 && s.sel[0] <= 7, J(s)); await click(A, ".md-math-block"); s = await look(A); check("关着：点公式块露原文", s.open === 0 && s.drawn.filter((l) => l === "$$").length === 2, J(s.drawn)); check("关着：插不进、进不去", (await desk(A, "insert", false)) === false && (await desk(A, "enter")) === false);
    await caret(A, "设 "); await keys(A, "ArrowRight"); s = await look(A); check("关着：→ 走进原文里", s.open === 0 && s.tex === 1 && s.sel[0] === 3, J(s)); await keys(A, "Backspace"); check("关着：退格删的是 $", (await look(A)).value.startsWith("设 x+1$")); await keys(A, "Control+z");
    await A.eval(() => window.__xhw.formula.enable(true)); await A.wait(200); s = await look(A); check("光标在公式里时打开：当场接手", s.tex === 0, J(s)); await A.eval(() => window.__xhw.formula.enable(false)); await A.wait(200); s = await look(A); check("再关：公式收掉，字不变", s.open === 0 && s.value.startsWith("设 $x+1$ 吧\n\n$$\ny\n$$"), J(s));
    await clean(A, "关");
  }

  if (part("软")) for (const [tag, width, height] of [["phone", 375, 667], ["tablet", 744, 1133]]) {
    const T = await start(tag, `写一点字 $x+y$ 再写\n\n$$\n${"a+b+c+d+e+f+g+h+i+j+k+l+m+n+o+p+q+r+s+t+u+v+w+x+y+z+".repeat(4)}0\n$$\n\n尾\n`, { ime: true, width, height, context: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }); let s;
    // 原版键盘：公式里按的还是字母键。新键盘（缺省）换成公式键面，归 probe/formula-panel
    await T.eval(() => { const f = document.getElementById("keyboardFaceSelect"); f.value = "builtin"; f.dispatchEvent(new Event("change", { bubbles: true })); window.__xhw.formula.enable(true); });
    const cap = async (label) => { const p = await T.eval((l) => { const k = [...document.querySelectorAll("#imeDock .ime-key")].find((e) => (e.getAttribute("aria-label") ?? e.textContent) === l); if (!k) return null; const r = k.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, label); if (!p) throw new Error(`key ${label} not on screen`); await T.page.touchscreen.tap(...p); await T.wait(120); };
    await T.page.touchscreen.tap(...(await inkAt(T, 0, 1))); await T.wait(300); s = await look(T); check(`${tag}：点公式：进去，不露 LaTeX`, inside(s) && s.state.at === 3, J(s)); const dock = await T.eval(() => document.body.classList.contains("ime-docked")); await shot(T, tag);
    if (dock) { await cap("z"); s = await look(T); check(`${tag}：软键盘的字母直接进公式，不进拼音`, s.value.startsWith("写一点字 $x+yz$ 再写") && (await T.eval(() => window.__xhw.ime.getState().buffer)) === "", J(s.value)); await cap("退格（按住连删）"); s = await look(T); check(`${tag}：软键盘的退格`, s.value.startsWith("写一点字 $x+y$ 再写") && inside(s), J(s.value)); await cap("换行 / 确定"); s = await look(T); check(`${tag}：软键盘的回车 = 回正文`, shut(s) && s.focus === "rich" && s.sel[0] === 10, J(s)); await cap("n"); await cap("i"); await T.wait(200); check(`${tag}：回正文之后又是拼音`, (await T.eval(() => window.__xhw.ime.getState().buffer)).replace(/ /g, "") === "ni"); await T.eval(() => window.__xhw.ime.resetComposition()); }
    // 长公式：点、横着滚了再点
    const wide = await T.eval(() => { const b = document.querySelector("#markdownPage .md-math-block"); b.scrollLeft = 200; return [b.scrollWidth > b.clientWidth, b.scrollLeft]; }); await T.wait(80);
    if (wide[0]) { const b = await rect(T, ".md-math-block"), seen = await T.eval(([x, y]) => document.elementFromPoint(x, y)?.closest(".mord, .mbin")?.textContent ?? null, [b[0] + b[2] / 2, b[1] + b[3] / 2]); await T.page.touchscreen.tap(b[0] + b[2] / 2, b[1] + b[3] / 2); await T.wait(300); s = await look(T); const left = await T.eval(() => document.querySelector("#markdownPage .formula-field")?.scrollLeft ?? -1); check(`${tag}：长公式滚过再点：还停在滚到的地方，光标落在手指那里`, inside(s) && Math.abs(left - wide[1]) < 3 && Math.abs(s.bar[0] - (b[0] + b[2] / 2)) < 20, J([left, wide, s.bar, b, seen])); await shot(T, tag + "-long"); }
    check(`${tag}：没有撑宽`, (await T.eval(() => document.documentElement.scrollWidth - innerWidth)) <= 0); s = await look(T); if (s.bar) { const top = await T.eval(() => document.getElementById("imeDock").getBoundingClientRect().top || innerHeight); check(`${tag}：公式里的光标没被键盘盖住`, s.bar[1] + s.bar[2] <= top + 1 && s.bar[1] > 0, J([s.bar, top])); }
    await clean(T, tag);
  }

  if (part("入")) {   // 内置输入法：在公式里不接，回正文照旧
    const A = await start("ime", "", { ime: true }); let s; const word = async (t) => { for (const c of t) await keys(A, c); await keys(A, "Space"); };
    await word("nihao"); await A.wait(100); s = await look(A); const lead = s.value; await desk(A, "insert", false); await type(A, "ab"); s = await look(A); check("公式里打字母：不进拼音", s.value === lead + "$ab$" && inside(s) && (await A.eval(() => window.__xhw.ime.getState().buffer)) === "", J(s.value)); await keys(A, "Enter"); await word("de"); await A.wait(100); s = await look(A); check("回正文又是中文", /^\p{sc=Han}+\$ab\$\p{sc=Han}$/u.test(s.value), J(s.value));
    await keys(A, "n", "i"); check("组着字插不进：先不动拼音", (await desk(A, "insert", false)) !== null, ""); s = await look(A); await A.eval(() => window.__xhw.ime.resetComposition()); console.log("    组着字时叫插入：" + J([s.value, s.state]));
    await keys(A, "Enter"); await fill(A, "甲$ab$乙"); await tapInk(A, 0, 1); await A.eval(() => window.__xhw.voiceBackspace()); await A.wait(150); s = await look(A); check("语音旁边的退格钮：退公式里的字", s.value === "甲$a$乙", J(s.value));
    await clean(A, "入");
  }
} finally { await w.close(); await server.close(); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
