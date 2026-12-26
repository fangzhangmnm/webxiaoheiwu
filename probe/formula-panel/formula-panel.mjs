// 公式键面接进正文（工单 keyboard「新键盘」第 5 刀）的无头实测，用真的 RIME。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
//   核：缺省是新键盘，设置里能换成 wxhw 原版（一个键都不多）；Markdown 页候选条空着时有半角记号键和正文工具，进公式换键面，回正文换回来、中英文状态和候选照旧；
//       拼音没选完不进公式、不吞不代选；实体键盘接手、收起键面、中途换回原版、重开再换回来接着改，正文、选区、撤销都对。
//   用法：在仓目录里 node probe/formula-panel/formula-panel.mjs [截图目录] [段名]
const ROOT = process.cwd(), SHOTS = process.argv[2] || null, ONLY = process.argv[3] ?? "";
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer(), w = await createWorld(), J = JSON.stringify;
const part = (name) => !ONLY || name.startsWith(ONLY);
const MARKS = "-,*,>,#,`", RICH = `${MARKS},indent,outdent,formula,formulaBlock`, SOURCE = `${MARKS},indent,outdent`;
const PAD = `${MARKS},formula,formulaBlock`;   // 平板：Tab、Shift+Tab 在键盘最下一排（工单 keyboard 第 12 刀），条上不重复
const TOUCH = { hasTouch: true, isMobile: true, deviceScaleFactor: 2, permissions: ["clipboard-read", "clipboard-write"] };

async function start(tag, text, { face = "new", kind = "md", ...opts } = {}) {
  const D = await w.device(tag, { ime: true, ...opts });
  await D.boot(server.url);
  await D.page.waitForFunction(() => window.__xhw.ime.initialized && !window.__xhw.ime.initializeError, null, { timeout: 30000 });
  if (face) await pickFace(D, face);
  await D.eval((k) => window.__xhw.newDraft({ kind: k }), kind);
  if (kind === "md") await D.page.waitForFunction(() => document.body.classList.contains("md-editing"), null, { timeout: 8000 });
  await D.wait(200); if (text != null) await fill(D, text);
  return D;
}
/** 走设置里那个真的下拉框。 */
const pickFace = async (D, v) => { await D.eval((x) => { const s = document.getElementById("keyboardFaceSelect"); s.value = x; s.dispatchEvent(new Event("change", { bubbles: true })); }, v); await D.wait(150); };
const fill = async (D, text) => {
  await D.eval((v) => { const e = document.getElementById("editor"); e.setRangeText(v, 0, e.value.length, "end"); e.dispatchEvent(new Event("input", { bubbles: true })); window.__xhw.focusWriting(); }, text);
  if (text.includes("$")) await D.page.waitForFunction(() => document.querySelector("#markdownPage .katex"), null, { timeout: 8000 });
  await D.wait(200);
};
const caret = async (D, mark) => { await D.eval((m) => { const e = document.getElementById("editor"), i = e.value.indexOf(m) + m.length; e.setSelectionRange(i, i); window.__xhw.focusWriting(); }, mark); await D.wait(150); };
const look = (D) => D.eval(() => {
  const e = document.getElementById("editor"), h = document.getElementById("markdownPage"), a = document.activeElement, s = window.__xhw.formula.desk()?.state() ?? null, seen = (n) => !!n && n.getClientRects().length > 0, fk = document.querySelector("#imeDock .fk"), ime = window.__xhw.ime.getState();
  return { value: e.value, sel: [e.selectionStart, e.selectionEnd], tex: s?.tex ?? null, latex: h.querySelectorAll(".md-tex, .md-source").length, focus: a?.classList.contains("formula-field") ? "formula" : a?.classList.contains("cm-content") ? "rich" : a?.id || a?.tagName,
    dock: seen(document.getElementById("imeDock")), abc: seen(document.querySelector("#imeDock .ime-keys")), fk: seen(fk), open: seen(fk) ? fk.dataset.open === "true" : null, tools: [...document.querySelectorAll("#imeDock .ime-tool")].filter(seen).map((b) => b.dataset.tool).join(),
    cands: [...document.querySelectorAll("#imeDock .cand, #candidateBar .cand")].filter(seen).length, buffer: ime.buffer, ascii: ime.asciiMode, toast: document.querySelector(".toast")?.textContent ?? "", mic: seen(document.getElementById("micButton")), dockH: document.documentElement.style.getPropertyValue("--dock-h") };
});
const until = async (D, want, ms = 4000) => { const end = Date.now() + ms; for (;;) { const s = await look(D); if (want(s) || Date.now() > end) return s; await D.wait(30); } };
const hit = async (D, x, y) => { if (D.touch) await D.page.touchscreen.tap(x, y); else await D.page.mouse.click(x, y); };
const spot = async (D, sel, label) => { const p = await D.eval(([q, l]) => { const k = [...document.querySelectorAll(q)].filter((n) => n.getClientRects().length).find((n) => l == null || n.getAttribute("aria-label") === l || n.textContent.trim() === l || n.querySelector(".fk-text")?.textContent === l); if (!k) return null; const r = k.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [sel, label]); if (!p) throw new Error(`no key: ${sel} ${label}`); return p; };
const fk = async (D, ...list) => { for (const l of list) { await hit(D, ...(await spot(D, "#imeDock .fk-key", l))); await D.wait(40); } await D.wait(80); };
const abc = async (D, ...list) => { for (const l of list) { await hit(D, ...(await spot(D, "#imeDock .ime-key", l))); await D.wait(40); } await D.wait(150); };
const tool = async (D, id) => { await hit(D, ...(await spot(D, `#imeDock .ime-tool[data-tool="${id}"]`))); await D.wait(250); };
const keys = async (D, ...list) => { for (const k of list) { await D.page.keyboard.press(k); await D.wait(30); } await D.wait(100); };
const ink = (D, n = 0) => D.eval((i) => { const b = [...document.querySelectorAll("#markdownPage :is(.md-math, .md-math-block):not(:has(.formula-field))")][i].querySelectorAll(".katex-html .base"), r = b[b.length - 1].getBoundingClientRect(); return [r.right - 1, r.top + r.height / 2]; }, n);
const shot = async (D, name) => { if (SHOTS) await D.page.screenshot({ path: `${SHOTS}/${name}.png`, caret: "initial" }); };
const clean = async (D, name) => { check(`${name}：没有页面报错`, D.errors.length === 0, D.errors.join(" / ")); await D.close(); };
const inside = (s) => s.tex !== null && s.focus === "formula" && s.fk && !s.abc && s.latex === 0;
const body = (s) => s.tex === null && s.focus === "rich" && !s.fk && s.latex === 0;
/** 用软键盘打 pinyin，点第一个候选。 */
const word = async (D, pinyin) => { await abc(D, ...pinyin); await until(D, (s) => s.cands > 0); await hit(D, ...(await spot(D, "#imeDock .cand"))); await D.wait(250); };

try {
  if (part("触")) for (const [tag, width, height] of [["phone", 390, 844], ["tablet", 744, 1133]]) {
    const T = await start(tag, "", { width, height, context: TOUCH }); T.touch = true; let s = await until(T, (x) => x.abc);
    check(`${tag}：候选条空着：五个记号；手机四个工具，平板两个（缩进在底排）`, s.abc && s.tools === (tag === "phone" ? RICH : PAD), J(s)); const h0 = s.dockH; await shot(T, `${tag}-tools`);
    await abc(T, "s"); s = await until(T, (x) => x.cands > 0); check(`${tag}：一打拼音，工具让给候选，条不变高`, s.cands > 0 && s.tools === "" && s.dockH === h0, J(s)); await abc(T, "h", "e"); await until(T, (x) => x.buffer.replace(/ /g, "") === "she"); await hit(T, ...(await spot(T, "#imeDock .cand"))); s = await until(T, (x) => x.value.length > 0 && x.tools !== ""); check(`${tag}：选完字，工具回来`, /^[一-鿿]+$/.test(s.value) && s.tools !== "", J(s)); const zh = s.value;
    await tool(T, "formula"); s = await look(T); check(`${tag}：点「公式」：换成公式键面，展开着，稿子没变`, inside(s) && s.open && s.value === zh, J(s)); await shot(T, `${tag}-formula-empty`);
    await fk(T, "上档", "J", "下标", "m", "退出一层", "上标", "a"); s = await look(T); check(`${tag}：按出 J_m^a`, s.value === `${zh}$J_m^a$` && inside(s), J(s)); await shot(T, `${tag}-formula`);
    await fk(T, "回正文"); s = await until(T, body); check(`${tag}：回正文：字母键盘回来，还是中文，光标在公式右边`, body(s) && s.abc && !s.ascii && s.sel[0] === s.value.length && s.tools !== "", J(s)); await word(T, "wei"); s = await look(T); check(`${tag}：接着打中文`, new RegExp(`^${zh}\\$J_m\\^a\\$[一-鿿]+$`).test(s.value), J(s.value)); await shot(T, `${tag}-back`);
    // 点回去改下标
    await hit(T, ...(await T.eval(() => { const r = [...document.querySelectorAll("#markdownPage .md-math .msupsub .mord.mathnormal")].find((e) => e.textContent === "m").getBoundingClientRect(); return [r.right - 1, r.top + r.height / 2]; }))); await T.wait(300); s = await look(T); check(`${tag}：点公式进去，键面跟着换`, inside(s) && s.open, J(s)); await fk(T, "+", "n"); s = await look(T); check(`${tag}：只改了下标`, s.value.includes("$J_{m+n}^a$"), J(s.value)); await fk(T, "撤销", "撤销"); s = await look(T); check(`${tag}：键面上撤销`, s.value.includes("$J_m^a$") && inside(s), J(s.value));
    // 收起、展开
    await fk(T, "收起"); s = await look(T); check(`${tag}：收起：只剩一排，还在公式里`, inside(s) && s.open === false && parseFloat(s.dockH) < 80, J(s)); await shot(T, `${tag}-folded`); await fk(T, "回正文"); s = await until(T, body); check(`${tag}：收着回正文：字母键盘照常`, body(s) && s.abc, J(s)); await hit(T, ...(await ink(T))); await T.wait(300); s = await look(T); check(`${tag}：下一次进公式又是展开的`, inside(s) && s.open, J(s)); await fk(T, "回正文");
    // 英文状态进出
    await abc(T, "中"); s = await look(T); check(`${tag}：切到英文`, s.ascii, J(s)); await caret(T, s.value); await tool(T, "formula"); await fk(T, "x", "回正文"); s = await until(T, body); check(`${tag}：回来还是英文`, s.ascii && s.value.endsWith("$x$"), J(s)); await T.eval(() => window.__xhw.ime.toggleAsciiMode()); await T.eval(() => window.__xhw.focusWriting()); check(`${tag}：切回中文`, !(await look(T)).ascii);
    // 组字没完
    await abc(T, "n", "i"); s = await until(T, (x) => x.buffer.replace(/ /g, "") === "ni"); const held = s.value; await hit(T, ...(await ink(T))); await T.wait(300); s = await look(T); check(`${tag}：拼音没选完时点公式：不进去，拼音和候选都在，稿子没变，说一句`, s.tex === null && s.buffer.replace(/ /g, "") === "ni" && s.cands > 0 && s.value === held && s.toast.includes("拼音"), J(s)); await hit(T, ...(await spot(T, "#imeDock .cand"))); s = await until(T, (x) => !x.buffer && x.value !== held); check(`${tag}：接着选完：落在原来的光标那里`, s.value.length === held.length + 1 && s.value.startsWith(held), J(s)); await hit(T, ...(await ink(T))); await T.wait(300); check(`${tag}：选完再点就进去`, inside(await look(T))); await fk(T, "回正文");
    // 快手：候选刚点下去、字还没落，紧跟着就要公式
    await caret(T, (await look(T)).value); await abc(T, "h", "a", "o"); await until(T, (x) => x.cands > 0); const quick = (await look(T)).value; await T.eval(() => { document.querySelector("#imeDock .cand").click(); document.querySelector('#imeDock .ime-tool[data-tool="formula"]').click(); }); s = await until(T, inside); await fk(T, "y"); s = await look(T); check(`${tag}：点了候选紧跟着点「公式」：字先落，公式在它后面`, s.value.startsWith(quick) && /[一-鿿]\$y\$$/.test(s.value) && s.value.length === quick.length + 4, J([quick, s.value])); await fk(T, "回正文");
    await clean(T, tag);
  }

  if (part("级")) {
    const T = await start("indent", "- 项\n说明", { width: 390, height: 844, context: TOUCH }); T.touch = true; let s; await caret(T, "- 项\n");
    await tool(T, "indent"); s = await look(T); check("缩进：和 Tab 一样，空格数归稿纸", s.value === "- 项\n    说明" && s.focus === "rich", J(s)); await tool(T, "outdent"); s = await look(T); check("退一级", s.value === "- 项\n说明", J(s.value));
    await fill(T, "```\n代码\n```\n"); await caret(T, "代"); await tool(T, "formula"); s = await look(T); check("代码里点「公式」：说插不了，稿子不动，键盘不换", s.tex === null && s.abc && s.value === "```\n代码\n```\n" && s.toast.includes("插不了"), J(s));
    await fill(T, "前\n"); await tool(T, "formulaBlock"); await fk(T, "e", "=", "m"); s = await look(T); check("公式块", s.value.includes("$$e=m$$") && inside(s), J(s.value)); await fk(T, "回正文");
    await T.eval(() => document.getElementById("edgeWysiwyg").click()); await T.wait(400); await T.eval(() => window.__xhw.focusWriting()); s = await until(T, (x) => x.tools === SOURCE); check("照原文写：记号和缩进，没有公式", s.tools === SOURCE && s.focus === "editor", J(s)); const raw = s.value; await tool(T, "indent"); s = await look(T); check("原文里缩进也管用", s.value !== raw && s.value.includes("    "), J([raw, s.value])); await tool(T, "outdent"); check("退回来", (await look(T)).value === raw);
    await clean(T, "级");
    const P = await start("plain", "一二", { kind: "txt", width: 390, height: 844, context: TOUCH }); s = await until(P, (x) => x.abc); check("纯文本稿：没有工具", s.abc && s.tools === "", J(s)); await clean(P, "纯文本");
  }

  if (part("记")) for (const [tag, width, height] of [["375", 375, 667], ["390", 390, 844], ["ipad", 744, 1133]]) {
    const T = await start(`marks-${tag}`, "", { width, height, context: TOUCH }); T.touch = true; let s = await until(T, (x) => x.abc);
    const box = await T.eval(() => { const strip = document.querySelector("#imeDock .ime-tools"), r = strip.getBoundingClientRect(), b = [...strip.querySelectorAll(".ime-tool")].filter((n) => n.getClientRects().length).map((n) => { const q = n.getBoundingClientRect(); return [n.textContent, Math.round(q.width), n.scrollWidth <= n.clientWidth + 1, q.left >= r.left - 0.5 && q.right <= r.right + 0.5]; }); return b; });
    check(`${tag}：键都放得下（平板没有缩进、退一级），记号键不窄于 28`, box.length === (tag === "ipad" ? 7 : 9) && box.every(([, , fits, inside]) => fits && inside) && box.slice(0, 5).every(([, w]) => w >= 28), J(box)); await shot(T, `marks-${tag}`);
    await tool(T, "#"); await tool(T, "#"); await abc(T, "空格"); await word(T, "biaoti"); s = await look(T); check(`${tag}：中文状态里打 ## 标题：半角，一直没切英文`, /^## [一-鿿]+$/.test(s.value) && !s.ascii && s.focus === "rich", J(s.value)); await abc(T, "换行 / 确定");
    const above = (await look(T)).value; await tool(T, "-"); s = await look(T); check(`${tag}：点一下 - 只落一个 -，空格自己打`, s.value === `${above}-`, J(s.value)); await abc(T, "空格"); await word(T, "xiang"); await tool(T, "*"); await tool(T, "*"); s = await look(T); check(`${tag}：点两下 * 落两个，不补另一半`, /- [一-鿿]+\*\*$/.test(s.value), J(s.value)); await word(T, "zhong"); await tool(T, "*"); await tool(T, "*"); s = await look(T); check(`${tag}：粗体成对`, /- [一-鿿]+\*\*[一-鿿]+\*\*$/.test(s.value), J(s.value));
    await abc(T, "换行 / 确定"); s = await look(T); check(`${tag}：回车不续记号`, s.value.endsWith("**\n"), J(s.value)); await tool(T, ">"); await abc(T, "空格"); await tool(T, "`"); s = await look(T); check(`${tag}：> 和反引号`, s.value.endsWith("\n> `"), J(s.value));
    await abc(T, "n"); s = await until(T, (x) => x.cands > 0); check(`${tag}：一打拼音，这一排让给候选`, s.tools === "" && s.cands > 0, J(s)); await hit(T, ...(await spot(T, "#imeDock .cand"))); await T.wait(250); await caret(T, (await look(T)).value);
    // 两根手指接着打：字母键还没抬，记号键就按下了；反过来也一样
    await abc(T, "中"); const cdp = await T.page.context().newCDPSession(T.page), touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }), a = await spot(T, "#imeDock .ime-key", "a"), b = await spot(T, "#imeDock .ime-key", "b"), dash = await spot(T, '#imeDock .ime-tool[data-tool="-"]'), was = (await look(T)).value;
    await touch("touchStart", [[...a, 1]]); await touch("touchStart", [[...a, 1], [...dash, 2]]); await touch("touchEnd", [[...a, 1]]); await touch("touchStart", [[...dash, 2], [...b, 3]]); await touch("touchEnd", [[...dash, 2]]); await touch("touchEnd", [[...b, 3]]); await T.wait(300); s = await look(T); check(`${tag}：两根手指接着打：不丢字，次序不乱`, s.value === `${was}a-b`, J(s.value.slice(-8)));
    await clean(T, `marks-${tag}`);
  }

  if (part("原")) {
    const T = await start("builtin", "设 $x+y$ 吧", { face: null, width: 390, height: 844, context: TOUCH }); T.touch = true; let s = await until(T, (x) => x.abc);
    check("没选过 = 新键盘", s.abc && s.tools === RICH && (await T.eval(() => document.getElementById("keyboardFaceSelect").value)) === "new", J(s)); await pickFace(T, "builtin"); await T.eval(() => window.__xhw.focusWriting()); s = await until(T, (x) => x.abc && x.tools === ""); check("换成 wxhw 原版：候选条空着", s.abc && s.tools === "", J(s)); await hit(T, ...(await ink(T))); s = await until(T, (x) => x.latex > 0); check("原版里点公式：照旧露 LaTeX，键盘不换", s.tex === null && s.latex > 0 && s.abc && !s.fk, J(s)); await shot(T, "builtin");
    // 中途换来换去
    await pickFace(T, "new"); await caret(T, "设"); await hit(T, ...(await ink(T))); await T.wait(300); await fk(T, "+", "z"); s = await look(T); check("换成新键盘：在排好的样子上改", inside(s) && s.value === "设 $x+y+z$ 吧", J(s)); await pickFace(T, "builtin"); s = await look(T); check("正改着换回原版：公式收好，字不变，字母键盘回来", s.tex === null && s.value === "设 $x+y+z$ 吧" && s.abc && !s.fk && s.tools === "", J(s)); await caret(T, "吧"); await word(T, "hao"); s = await look(T); check("原版里打中文", /^设 \$x\+y\+z\$ 吧[一-鿿]+$/.test(s.value), J(s.value)); const last = s.value;
    await keys(T, "Control+z", "Control+z"); s = await look(T); check("撤销跨过换键盘：先退中文，再退公式里的字", s.value === "设 $x+y+$ 吧", J(s.value)); await keys(T, "Control+y", "Control+y"); check("重做回来", (await look(T)).value === last, J((await look(T)).value));
    await T.eval(() => document.getElementById("softKeyboardSelect").dispatchEvent(new Event("change"))); await pickFace(T, "new"); await T.wait(700); await T.pushNow(); const name = await T.eval(() => window.__xhw.editor.state.name);
    await T.page.reload(); await T.page.waitForFunction(() => window.__xhw?.ime.initialized && window.__xhw.gate.phase() !== "checking", null, { timeout: 30000 }); await T.eval((n) => window.__xhw.openAny(n), name); await T.page.waitForFunction(() => document.querySelector("#markdownPage .katex")); await T.eval(() => window.__xhw.focusWriting()); await T.wait(400); s = await until(T, (x) => x.tools !== ""); check("重开：还是新键盘，稿子一样", s.value === last && s.tools !== "", J(s)); await hit(T, ...(await ink(T))); await T.wait(300); await fk(T, "退格（按住连删）", "w"); s = await look(T); check("接着改同一条", inside(s) && s.value === last.replace("+z", "+w"), J(s.value));
    // 用系统输入法 = 整套不用
    await T.eval(() => window.__xhw.setImeEnabled(false)); await T.wait(300); s = await look(T); check("改用系统输入法：公式收掉，内置键盘不露", s.tex === null && !s.dock && s.value === last.replace("+z", "+w"), J(s)); await T.eval(() => window.__xhw.setImeEnabled(true)); s = await until(T, (x) => x.abc || x.dock, 1500); await T.eval(() => window.__xhw.focusWriting()); s = await until(T, (x) => x.tools !== ""); check("换回内置：照旧", s.abc && s.tools !== "", J(s));
    // 按着键没抬就换面
    const q = await spot(T, "#imeDock .ime-key", "q"), cdp = await T.page.context().newCDPSession(T.page), touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }); const before = (await look(T)).value; await touch("touchStart", [[...q, 1]]); await T.eval(() => document.querySelector('#imeDock .ime-tool[data-tool="formula"]').click()); await T.wait(300); await touch("touchEnd", []); await T.wait(200); s = await look(T); check("字母键按着没抬就换了键面：抬手不落字，公式里也没有", inside(s) && s.tex === "" && s.value === before && !s.buffer, J(s)); const x = await spot(T, "#imeDock .fk-key", "x"); await touch("touchStart", [[...x, 1]]); await T.eval(() => window.__xhw.formula.desk().leave()); await T.wait(300); await touch("touchEnd", []); await T.wait(200); s = await look(T); check("公式键按着没抬就回正文：正文里不冒字", s.tex === null && s.value === before && !s.buffer, J(s));
    await clean(T, "原");
  }

  if (part("名")) {   // 实体键盘打命令名 = 按那个键（v4.0.20）
    const A = await start("name", "", { width: 1100, height: 800 }), note = () => A.eval(() => { const n = document.querySelector(".formula-typing"); if (!n || n.hidden) return null; const r = n.getBoundingClientRect(), hit = r.width > 0 && r.top > 0 && r.bottom < innerHeight; return [n.textContent, n.classList.contains("is-wrong"), hit]; }), type = async (x) => { await A.page.keyboard.type(x); await A.wait(80); }, tex = async () => (await look(A)).tex;
    for (const block of [false, true]) {
      const name = block ? "公式块" : "行内"; await caret(A, (await look(A)).value); await keys(A, block ? "Alt+Shift+Equal" : "Alt+Equal"); await A.wait(250);
      await type("\\fra"); check(`${name}：打着的名字写在光标下面，公式还没变`, J(await note()) === J(["\\fra", false, true]) && (await tex()) === "", J([await note(), await tex()])); await shot(A, `name-${block ? "block" : "inline"}`);
      await type("c "); await type("a"); await keys(A, "ArrowRight"); await type("b "); check(`${name}：\\frac 空格 = 分数键`, (await tex()) === "\\frac{a}{b}" && (await note()) === null, J(await tex()));
      await type("+\\alpha^2 \\le\\mathbb Rx\\hat p \\{"); check(`${name}：符号、上标、换字体、帽子接着打`, (await tex()) === "\\frac{a}{b}+\\alpha^2\\le\\mathbb{R}x\\hat{p}\\{", J(await tex())); await keys(A, "Enter"); await A.wait(150);
    }
    await caret(A, (await look(A)).value); await keys(A, "Alt+Equal"); await A.wait(250); await type("\\sqrx "); check("不认得：标出来，不写进公式", J(await note()) === J(["\\sqrx", true, true]) && (await tex()) === "", J(await note())); await keys(A, "Backspace"); await type("t{x"); check("退格改对、用 { 结束：照样是根号", (await tex()) === "\\sqrt{x}", J(await tex())); await type("\\al"); await keys(A, "Escape"); check("Esc 不要了", (await note()) === null && (await tex()) === "\\sqrt{x}"); await type("\\al"); await keys(A, "ArrowRight"); check("方向键：不要名字，照样走", (await note()) === null); await type("y"); check("走出根号了", (await tex()) === "\\sqrt{x}y", J(await tex()));
    await type("\\beta"); await keys(A, "Tab"); check("Tab 也行，焦点不跑", (await tex()) === "\\sqrt{x}y\\beta" && (await look(A)).focus === "formula", J(await tex())); await type("\\gam"); await keys(A, "Control+z"); check("撤销：名字收掉，退一步", (await note()) === null && (await tex()) === "\\sqrt{x}y", J(await tex()));
    await type('+"ad'); check("函数名：写在光标下面", J(await note()) === J(['"ad', false, true]), J(await note())); await type(" x"); check('"ad 空格：正体，接着打', (await tex()) === "\\sqrt{x}y+\\operatorname{ad}x", J(await tex())); await keys(A, "Enter"); await A.wait(150);
    await caret(A, (await look(A)).value); await keys(A, "Alt+Equal"); await A.wait(250); await type('"Tr"\\operatorname GL(n)=\\dim \\mathfrak g+"'); await keys(A, "Escape"); await type("1"); check("引号结束；打全名也行；后面直接跟括号", (await tex()) === "\\operatorname{Tr}\\operatorname{GL}(n)=\\dim\\mathfrak{g}+1", J(await tex())); await shot(A, "name-upright"); await keys(A, "Backspace", "Backspace", "Backspace", "Backspace", "Backspace"); check("退格：一个函数名、一个字都是一下", (await tex()) === "\\operatorname{Tr}\\operatorname{GL}(n)", J(await tex())); await keys(A, "Control+a", "Backspace"); await type("J^a (z)J^b (w)~%k"); await keys(A, "ArrowRight"); await type("2 "); await type("%\\delta^ab "); await keys(A, "ArrowDown"); await type("(z-w)^2"); check("仓主那条 OPE 照着打", (await tex()) === "J^a(z)J^b(w)\\sim\\frac{k}{2}\\frac{\\delta^{ab}}{(z-w)^2}", J(await tex())); await shot(A, "name-ope");
    await clean(A, "名");
  }

  if (part("代")) {   // 代入、剪切、缩进、补分数线（v4.0.21）
    const A = await start("subs", "", { width: 1100, height: 800, context: { permissions: ["clipboard-read", "clipboard-write"] } }), clip = () => A.eval(() => navigator.clipboard.readText()), val = async () => (await look(A)).value, type = async (x) => { await A.page.keyboard.type(x); await A.wait(60); };
    const open = async (block) => { await caret(A, await val()); await keys(A, block ? "Alt+Shift+Equal" : "Alt+Equal"); await A.wait(200); }; let s;
    await open(false); await type("y=a+b"); await keys(A, "Shift+ArrowLeft", "Shift+ArrowLeft", "Shift+ArrowLeft", "Control+c"); check("复制一段：带着 $", (await clip()) === "$a+b$", J(await clip()));
    await keys(A, "Enter"); await type(" "); await open(false); await type("x^2 "); await keys(A, "Home", "Shift+ArrowRight", "Control+v"); check("贴进另一条的一段上：去掉 $，替掉选中的", (await val()).endsWith("$a+b^2$"), J(await val()));
    await keys(A, "Control+z"); await keys(A, "Home", "Shift+ArrowRight", "Control+Shift+v"); check("Ctrl+Shift+V：连括号", (await val()).endsWith("$(a+b)^2$"), J(await val())); await keys(A, "Control+v"); check("下一次平常的粘贴不带括号", (await val()).endsWith("$(a+b)a+b^2$"), J(await val()));
    await keys(A, "Control+z", "Control+x"); s = await look(A); check("没选就剪：整条剪掉，带着 $", (await clip()) === "$(a+b)^2$" && !s.value.includes("^2") && s.tex === "", J([await clip(), s.value, s.tex])); await keys(A, "Control+z"); check("撤销：剪掉的回来", (await val()).endsWith("$(a+b)^2$"), J(await val()));
    await keys(A, "Control+x", "Enter", "Control+v"); await A.wait(200); s = await look(A); check("贴到正文是一条公式", s.value === "$y=a+b$ $(a+b)^2$" && (await A.eval(() => document.querySelectorAll("#markdownPage .md-math .katex").length)) === 2, J(s.value));
    await fill(A, ""); await open(true); await type("a+b"); await keys(A, "Control+c"); check("公式块整条复制：带着 $$", (await clip()) === "$$a+b$$", J(await clip())); await keys(A, "Shift+ArrowLeft", "Control+x"); check("公式块剪一段：当行内的", (await clip()) === "$b$" && (await val()) === "$$a+$$", J([await clip(), await val()])); await keys(A, "Control+v");
    await keys(A, "ArrowLeft", "Tab"); s = await look(A); check("公式块里 Tab：缩进，还在公式里", s.value === "    $$a+b$$" && s.focus === "formula" && s.tex === "a+b", J(s)); await type("c"); check("光标没挪", (await val()) === "    $$a+cb$$", J(await val())); await keys(A, "Shift+Tab"); s = await look(A); check("Shift+Tab 退一级", s.value === "$$a+cb$$" && s.focus === "formula", J(s));
    await keys(A, "Control+z"); await A.wait(200); check("Ctrl+Z 退掉的是这一下缩进", (await val()) === "    $$a+cb$$", J(await val())); await keys(A, "Control+z"); await A.wait(200); await keys(A, "Control+z"); await A.wait(200); check("接着还能撤", (await val()) === "$$a+b$$", J(await val()));
    await fill(A, "前\n$$\na+b\n$$\n后"); await caret(A, "$$\na"); await A.wait(200); await keys(A, "Tab"); s = await look(A); check("几行写的公式块：几行一起缩进", s.value === "前\n    $$\n    a+b\n    $$\n后" && s.focus === "formula", J(s)); await keys(A, "Enter");
    await fill(A, "字"); await open(false); await type("x"); await keys(A, "Tab"); s = await look(A); check("行内公式里 Tab：什么都不动，焦点不跑", s.value === "字$x$" && s.focus === "formula", J(s));
    await type("+2a%%b"); check("%% 把左边的收进分子", (await val()) === "字$x+\\frac{2a}{b}$", J(await val())); await clean(A, "代");
  }

  if (part("框")) {   // 没填的空位照写进稿子：撤销、走开、重开都还在（v4.0.22）
    const A = await start("holes", "", { width: 1100, height: 800 }), type = async (x) => { await A.page.keyboard.type(x); await A.wait(60); }, boxes = () => A.eval(() => document.querySelectorAll("#markdownPage .formula-hole").length), left = () => A.eval(() => { const r = document.querySelector("#markdownPage .katex-html .mord.mathnormal").getBoundingClientRect(); return [r.left, r.top]; }); let s;
    for (const block of [false, true]) {
      const n = block ? "公式块" : "行内", m = block ? "$$" : "$"; await fill(A, ""); await keys(A, block ? "Alt+Shift+Equal" : "Alt+Equal"); await A.wait(250); await type("a+%"); s = await look(A); check(`${n}：开一个空分数：稿子里就有了，两个框`, s.value === `${m}a+\\frac{}{}${m}` && (await boxes()) === 2, J(s.value));
      await keys(A, "Control+z"); s = await look(A); check(`${n}：撤一步：分数没了，还在公式里`, s.value === `${m}a+${m}` && s.focus === "formula", J(s)); await keys(A, "Control+y"); check(`${n}：重做：两个框回来`, (await boxes()) === 2 && (await look(A)).value === `${m}a+\\frac{}{}${m}`);
      await type("k"); await keys(A, "Control+z"); s = await look(A); check(`${n}：填了再撤：框还在`, s.value === `${m}a+\\frac{}{}${m}` && (await boxes()) === 2, J(s.value)); await shot(A, `holes-${block ? "block" : "inline"}-open`); const at = await left();
      await keys(A, "Enter"); await A.wait(250); s = await look(A); const out = await left(); check(`${n}：回正文：框还画着，字没挪`, s.tex === null && (await boxes()) === 2 && Math.abs(out[0] - at[0]) < 1 && Math.abs(out[1] - at[1]) < 1, J([at, out, await boxes()])); await shot(A, `holes-${block ? "block" : "inline"}-shut`);
      await A.eval(() => { const h = [...document.querySelectorAll("#markdownPage .formula-hole")].map((e) => e.getBoundingClientRect()).sort((a, b) => a.top - b.top)[0]; window.__at = [h.left + h.width / 2, h.top + h.height / 2]; }); await hit(A, ...(await A.eval(() => window.__at))); await A.wait(300); await type("k"); await keys(A, "ArrowDown"); await type("2"); s = await look(A); check(`${n}：点框进去，填上`, s.value.startsWith(`${m}a+\\frac{k}{2}${m}`), J(s.value)); await keys(A, "Enter"); await A.wait(200); check(`${n}：填满了就没有框`, (await boxes()) === 0);
    }
    await clean(A, "框");
  }

  if (part("宽")) for (const [tag, width, height] of [["desk", 1100, 800], ["phone", 390, 844]]) {   // 太宽的公式缩小到一行放得下
    const terms = (n) => Array.from({ length: n }, (_, i) => `\\frac{a_{${i}}+b}{c}`).join("+"), n = tag === "desk" ? 11 : 7;
    const A = await start(`wide-${tag}`, `短\n\n$$x+1$$\n\n$$${terms(n)}$$\n\n- 项\n    $$${terms(n)}$$\n\n字 $\\sqrt{${terms(n)}}$，尾\n`, { width, height, ...(tag === "phone" ? { context: TOUCH } : {}) }); A.touch = tag === "phone"; await A.wait(500);
    const seen = () => A.eval(() => [...document.querySelectorAll("#markdownPage :is(.md-math-block, .md-math, .formula-field)")].filter((e) => e.querySelector(".base") && !e.querySelector(".formula-field")).map((e) => {
      const b = [...e.querySelectorAll(".katex-html .base")].map((x) => x.getBoundingClientRect()), f = e.closest(".md-block"), box = (f ?? e.closest(".cm-line")).getBoundingClientRect();
      return { fit: +(e.style.getPropertyValue("--fit") || 1), in: Math.min(...b.map((r) => r.left)) >= box.left - 1 && Math.max(...b.map((r) => r.right)) <= box.right + 1, bar: !!f && e.scrollWidth > e.clientWidth + 1, left: b[0].left, top: b[0].top };
    }));
    const m = await seen(); check(`${tag}：短的不缩，长的缩小、整条都在纸里`, m.length === 4 && m[0].fit === 1 && m.slice(1).every((x) => x.fit < 1 && x.fit > 0.35 && x.in && !x.bar), J(m)); await shot(A, `wide-${tag}`);
    await hit(A, ...(await ink(A, 1))); await A.wait(400); const e = await seen(); check(`${tag}：点进去，大小、位置不变`, Math.abs(e[1].fit - m[1].fit) < 0.01 && Math.abs(e[1].left - m[1].left) < 1.5 && Math.abs(e[1].top - m[1].top) < 1.5, J([m[1], e[1]])); await shot(A, `wide-${tag}-edit`);
    if (tag === "desk") {
      await keys(A, "End"); await A.page.keyboard.type("+abcdef"); await A.wait(200); const g = await seen(), c = await A.eval(() => { const r = document.querySelector(".formula-caret").getBoundingClientRect(), b = [...document.querySelectorAll(".formula-field .base")].at(-1).getBoundingClientRect(); return [r.left - b.right, r.height]; });
      check("接着打：再小一点，光标跟在末尾", g[1].fit < e[1].fit && g[1].in && Math.abs(c[0]) < 4, J([g[1], c]));
      await A.page.setViewportSize({ width: 720, height: 800 }); await A.wait(500); const v = await seen(); check("窗口变窄：跟着再缩", v[2].fit <= g[2].fit && (v[2].in || v[2].fit === 0.35), J(v));
    }
    await clean(A, `宽 ${tag}`);
  }

  if (part("实")) {
    const A = await start("desk", "", { width: 1100, height: 800, context: { permissions: ["clipboard-read", "clipboard-write"] } }); let s;
    s = await look(A); check("电脑：正文里底下什么都没有", !s.dock, J(s)); await A.page.keyboard.type("she"); s = await until(A, (x) => x.cands > 0); await keys(A, "Alt+Equal"); s = await look(A); check("拼音没选完按 Alt+=：不进公式，拼音还在", s.tex === null && s.buffer.replace(/ /g, "") === "she", J(s)); await keys(A, "Space"); s = await until(A, (x) => x.value.length > 0); const zh = s.value;
    await keys(A, "Alt+Equal"); await A.wait(200); s = await until(A, inside); check("Alt+=：进公式，键面收着只露一排", inside(s) && s.open === false, J(s)); await shot(A, "desk-folded"); await keys(A, "`", "a", "^"); await A.page.keyboard.type("b"); await keys(A, "Space"); await A.page.keyboard.type("+1"); s = await look(A); check("实体键盘打希腊字母、上标", s.value === `${zh}$\\alpha^b+1$`, J(s)); await keys(A, "Enter"); s = await until(A, (x) => body(x) && !x.dock); check("回车回正文：键面收掉，还是中文", body(s) && !s.dock && !s.ascii, J(s)); await A.page.keyboard.type("de"); await until(A, (x) => x.cands > 0); await keys(A, "Space"); s = await look(A); check("接着打中文，空格选字", /[一-鿿]$/.test(s.value), J(s.value)); const last = s.value;
    await keys(A, "Alt+Shift+Equal"); await A.wait(200); await A.page.keyboard.type("y=2"); s = await look(A); check("Alt+Shift+=：公式块", s.value.includes("$$y=2$$"), J(s.value)); await keys(A, "Control+z", "Control+z", "Control+z"); check("撤三下回到插之前", (await look(A)).value === last, J((await look(A)).value)); await keys(A, "Escape"); await caret(A, last);
    await hit(A, ...(await ink(A))); await A.wait(250); await fk(A, "收起 / 展开公式键盘"); s = await look(A); check("展开键面", inside(s) && s.open, J(s)); await shot(A, "desk-open"); await keys(A, "Enter"); await hit(A, ...(await ink(A))); await A.wait(250); s = await look(A); check("下一次进公式还是展开的（记住了）", inside(s) && s.open, J(s)); await A.page.keyboard.type("0"); check("展开着实体键盘照打", (await look(A)).value.includes("+10$"));
    // 复制、粘贴、手工修原文
    await fk(A, "复制此式"); s = await look(A); check("复制整式进系统剪贴板", (await A.eval(() => navigator.clipboard.readText())) === "$\\alpha^b+10$" && s.toast.includes("已复制"), J(s.toast)); await keys(A, "Enter", "Enter"); await keys(A, "Alt+Equal"); await A.wait(200); await fk(A, "粘贴"); await A.wait(200); s = await look(A); check("下一行粘出一样的一条，原式不动", (s.value.match(/\$\\alpha\^b\+10\$/g) ?? []).length === 2, J(s.value)); await A.eval(() => navigator.clipboard.writeText("\\frac{a")); const was = s.value; await fk(A, "粘贴"); await A.wait(200); s = await look(A); check("读不准的：不粘，说一句", s.value === was && s.toast.includes("粘不进"), J(s));
    await A.eval(() => { navigator.clipboard.readText = () => Promise.reject(new Error("denied")); }); await fk(A, "粘贴"); await A.wait(200); check("剪贴板不让读：粘键面上复制过的", (await look(A)).value.includes("+10\\alpha^b+10$"), J((await look(A)).value)); await keys(A, "Control+z"); await fk(A, "露出这条公式的 LaTeX 原文，手工修"); s = await look(A); check("「原文」：露 LaTeX 手工修，键面让开", s.tex === null && s.latex === 1 && s.focus === "rich" && !s.fk, J(s)); await shot(A, "desk-source");
    // 设置里不用软键盘
    await A.eval(() => { const x = document.getElementById("softKeyboardSelect"); x.value = "off"; x.dispatchEvent(new Event("change", { bubbles: true })); }); await caret(A, zh); await keys(A, "Alt+Equal"); await A.wait(200); await keys(A, "`", "g"); s = await look(A); check("不用软键盘：键面不露，希腊字母照样打得出", s.tex === "\\gamma" && !s.dock, J(s)); await keys(A, "Enter"); await clean(A, "实");

    const T = await start("ipad-kb", "写 $a$ 完", { width: 744, height: 1133, context: TOUCH }); T.touch = true; await hit(T, ...(await ink(T))); await T.wait(300); s = await look(T); check("iPad：先是展开的", inside(s) && s.open, J(s)); await T.page.keyboard.press("b"); await T.wait(200); s = await look(T); check("敲了实体键盘：键面收成一排，字没丢", inside(s) && !s.open && s.value === "写 $ab$ 完", J(s)); await keys(T, "Enter"); s = await until(T, (x) => body(x) && !x.dock); check("回正文：软键盘也让位了", body(s) && !s.dock, J(s)); await clean(T, "iPad 接键盘");
  }
} finally { await w.close?.(); server.close?.(); }
process.exit(failed() ? 1 : 0);
