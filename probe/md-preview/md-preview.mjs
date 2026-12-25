// 在 Markdown 原文里写公式时的预览（v4.0.7，工单 markdown-epoch 第 6 刀）的无头实测。created 2026-12-24 by Claude Code（会话 wxhw-md6）
//   核：没写公式不取包；光标进公式就画、离开就收；边打边跟着变，写到一半留着画得出的样子，停下来才说错在哪；正文框的字、选区、排版不动；不盖光标那一行，不和候选条、话筒、键盘钮、软键盘重叠；
//       逐段、像素字体、锁着照原文的页也有，小窗和成品没有；换页、失焦、锁上之后页上不留字；包取不到说一句，回来再试。
//   用法：在仓目录里 node probe/md-preview/md-preview.mjs [截图目录]
const ROOT = process.cwd(), SHOTS = process.argv[2] ?? null;
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer();
ensureZipLoaded();
const { zipPack } = await import(ROOT + "/src/zip.ts");

const filler = Array.from({ length: 60 }, (_, i) => `第 ${i + 1} 行，接着往下写。`).join("\n");
const wide = "e^{x} = 1 + " + Array.from({ length: 14 }, (_, i) => `\\frac{x^{${i + 1}}}{${i + 1}!}`).join(" + ");
const tall = `\\begin{pmatrix} ${Array.from({ length: 16 }, (_, i) => `a_{${i}} & b_{${i}}`).join(" \\\\ ")} \\end{pmatrix}`;
const files = {
  "纯文本.txt": "$x^2$ 照原文\n", "推导.md": `设 $x^2 + 1$ 为正，再设 $y$ 同号。\n\n$$\n\\frac{a}{b}\n$$\n\n${filler}\n`,
  "长.md": `${filler}\n\n$$\n${wide}\n$$\n\n$$\n${tall}\n$$\n`, "空.md": "", "密语.md": "$ZZSECRET$\n",
};
const names = Object.keys(files);
const book = new Uint8Array(await (await zipPack([
  { path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 3, minor: 1, patch: 0, wroteWith: "v4.0.3", trunk: names, order: {}, pages: Object.fromEntries(names.map((n, i) => [n, { links: [], created: i + 1, modified: i + 1 }])) }) },
  ...names.map((n) => ({ path: "pages/" + n, data: files[n] })),
  { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify({ version: 1, minor: 2, patch: 0, last: "纯文本.txt", back: [] }) },
])).arrayBuffer());

const w = await createWorld(), device = (tag, opts = {}) => w.device(tag, { mdSource: true, ...opts });   // 预览只在原文里有：这几台设备都选了原文
const BAGS = /markdown-view|katex/;
async function open(dev) {
  dev.got = []; dev.page.on("request", (r) => { if (BAGS.test(r.url())) dev.got.push(r.url().split("/").pop()); });
  await dev.boot(server.url);
  await dev.eval((data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    void window.__xhw.openLocalBook({ fileName: "样本.webxiaoheiwu.zip", canWriteBack: true, read: async () => new Blob([bytes]), write: async () => "written" });
  }, Buffer.from(book).toString("base64"));
  await dev.page.waitForFunction(() => window.__xhw.project.active() && window.__xhw.project.current(), null, { timeout: 8000 }); await dev.wait(300);
}
const go = async (dev, name) => { await dev.eval((n) => window.__xhw.project.jump(n), name); await dev.wait(80); };
/** 把光标放到第一处 mark 的后面（length = 选中这么多个字）。 */
const caret = async (dev, mark, length = 0) => { await dev.eval(([m, n]) => { const e = document.getElementById("editor"), i = e.value.indexOf(m); if (i < 0) throw new Error("mark not found: " + m); e.focus(); e.setSelectionRange(i + m.length, i + m.length + n); }, [mark, length]); await dev.wait(250); };
/** 预览现在的样子。tex = KaTeX 自己带的那份源码。 */
const look = (dev) => dev.eval(() => {
  const p = document.getElementById("mathPreview"), r = p.getBoundingClientRect(), ink = p.querySelector(".math-preview-ink");
  return { on: !p.hidden, tex: p.querySelector("annotation")?.textContent ?? null, display: !!p.querySelector(".katex-display"), why: p.querySelector(".md-why")?.textContent ?? "", stale: !!ink?.classList.contains("is-stale"), over: !!ink?.classList.contains("is-over"),
    kids: p.childElementCount, l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height, w: r.width, size: ink ? parseFloat(getComputedStyle(ink).fontSize) / parseFloat(getComputedStyle(p).fontSize) : 1, sl: ink?.scrollLeft ?? 0 };
});
const until = async (dev, want) => { for (let i = 0; i < 60; i++) { const s = await look(dev); if (want(s)) return s; await dev.wait(60); } return look(dev); };
const shown = (dev, tex) => until(dev, (s) => s.on && (tex == null || s.tex?.trim() === tex));
/** 一组元素里，露着的、和预览叠在一起的。 */
const overlaps = (dev, list) => dev.eval((sels) => { const p = document.getElementById("mathPreview").getBoundingClientRect(); return sels.filter((s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === "hidden") return false; const r = e.getBoundingClientRect(); return r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top; }); }, list);
/** 光标那一行的底边（正文框里）。 */
const caretBottom = (dev) => dev.eval(() => { const e = document.getElementById("editor"), m = document.querySelector(".body-mirror"), lh = parseFloat(getComputedStyle(e).lineHeight), keep = m.value; m.value = e.value.slice(0, e.selectionEnd); const rows = Math.max(1, Math.round(m.scrollHeight / lh)); m.value = keep; return e.getBoundingClientRect().top + rows * lh; });
const paper = (dev) => dev.eval(() => { const e = document.getElementById("editor"), c = getComputedStyle(e), r = e.getBoundingClientRect(), s = document.querySelector("main.surface"); return JSON.stringify([e.value, e.selectionStart, e.selectionEnd, r.width, r.height, r.top + s.scrollTop, c.lineHeight, c.fontSize]); });
const holds = (dev, word) => dev.eval((x) => document.documentElement.outerHTML.includes(x), word);
const shot = async (dev, name) => { if (SHOTS) await dev.page.screenshot({ path: `${SHOTS}/${name}.png` }); };

try {
  const A = await device("A"); await open(A);
  await caret(A, "$x^"); check(".txt 页：光标在 $ 里也不取包、不露", A.got.length === 0 && !(await look(A)).on, A.got.join());
  await go(A, "推导.md"); await caret(A, "第 30 行"); check(".md 页、光标附近没有公式：不取包", A.got.length === 0, A.got.join());

  // ── 进、出、换 ──
  await caret(A, "再设 "); const before = await paper(A);
  await caret(A, "$x^2"); let s = await shown(A, "x^2 + 1");
  check("光标进公式：画出来，取的是两个包", s.on && s.tex === "x^2 + 1" && !s.display && A.got.some((n) => /markdown-view/.test(n)) && A.got.includes("katex.min.js") && A.got.includes("katex.min.css"), JSON.stringify({ s, got: A.got }));
  await caret(A, "再设 "); check("光标出来：收起，里面不留东西", !(await look(A)).on && (await look(A)).kids === 0);
  check("正文框：字、选区、高、行高、位置都没变", (await paper(A)) === before, `${before} | ${await paper(A)}`);
  await caret(A, "再设 $y$"); check("紧跟在关上的定界符后面：还露着", (await shown(A, "y")).tex === "y");
  await caret(A, "$x^", 3); check("选中公式里的一截：露着", (await shown(A, "x^2 + 1")).on);
  await caret(A, "$x^", 12); check("选区伸到公式外面：不露", !(await look(A)).on);
  await caret(A, "\\frac"); s = await shown(A); check("单独一行的公式：照单独一行画", s.display && s.tex.trim() === "\\frac{a}{b}", JSON.stringify(s));
  await caret(A, "$x^2"); await shown(A, "x^2 + 1"); await caret(A, "\\frac{a}"); s = await shown(A, "\\frac{a}{b}"); check("从一条直接到另一条：换成那一条", s.tex.trim() === "\\frac{a}{b}");

  // ── 边打边看 ──
  await go(A, "空.md"); await caret(A, "");
  /** 一个字一个字打；每打一个记一次样子。 */
  const trail = [];
  const type = async (dev, text, gap = 110) => { for (const ch of text) { await dev.page.keyboard.type(ch); await dev.wait(gap); trail.push({ ch, ...(await look(dev)) }); } };
  await type(A, "设 $\\frac{a}{b}$ 为");
  const inside = trail.filter((_, i) => i >= 4 && i <= 14), drew = inside.findIndex((x) => x.on);
  check("打 \\frac{a}{b}：打完命令名就露，之后一直露着，中间不说错", drew >= 0 && drew <= 3 && inside.slice(drew).every((x) => x.on && !x.why && !x.stale), JSON.stringify(inside.map((x) => [x.ch, x.on, x.tex, x.why])));
  check("高度只增不减", inside.slice(drew).every((x, i, a) => !i || x.h >= a[i - 1].h), inside.map((x) => x.h).join());
  check("打完出来：收起", !(await look(A)).on);
  await type(A, "，$$\\int_0^1 x\\,dx = \\frac12$$");
  s = await shown(A); check("行内写的 $$…$$：照单独一行画", s.display && s.tex === "\\int_0^1 x\\,dx = \\frac12", JSON.stringify(s));
  await type(A, "，$a+\\foo"); s = await look(A); check("写了一个没有的命令：刚停下，还是上一次画得出的样子，先不说错", s.on && !s.why && s.tex?.startsWith("a+"), JSON.stringify(s));
  s = await until(A, (x) => x.why); check("停一会儿：说错在哪，旧的样子变淡", /公式有错/.test(s.why) && s.stale && /foo/.test(s.why), JSON.stringify(s)); await shot(A, "wrong");
  for (let i = 0; i < 4; i++) await A.page.keyboard.press("Backspace"); await A.wait(200); s = await look(A);
  check("删掉错的：说明没了，不淡了", s.on && !s.why && !s.stale && s.tex === "a+", JSON.stringify(s));
  await A.page.keyboard.type("b"); s = await shown(A, "a+b"); check("没关上的公式：补全之后画得出就不算错", !s.why && !(await until(A, (x) => x.why)).why);
  await type(A, "$，一共 $20 买书"); check("价钱不当公式", !(await look(A)).on);
  const typed = await A.text(); check("打进去的字一个不差", typed === "设 $\\frac{a}{b}$ 为，$$\\int_0^1 x\\,dx = \\frac12$$，$a+b$，一共 $20 买书", typed);
  await A.page.keyboard.press("Control+z"); check("撤销照旧管用", (await A.text()) !== typed);

  // ── 不盖光标行；长的、高的 ──
  await go(A, "长.md");
  await caret(A, "第 40 行"); await caret(A, "e^{x} = 1"); s = await shown(A);
  check("很宽的公式：先缩小，再放不下就能滚；不出屏", s.over && s.size >= 0.59 && s.size < 1 && s.l >= 0 && s.r <= 1100, JSON.stringify(s)); await shot(A, "wide");
  check("光标那一行在预览上面", (await caretBottom(A)) <= s.t + 1, `${await caretBottom(A)} ${s.t}`);
  await caret(A, "\\frac{x^{13}}"); const far = await look(A); check("光标在后头：滚到后头", far.sl > s.sl + 20, `${s.sl} → ${far.sl}`);
  await caret(A, "a_{8}"); s = await shown(A); check("很高的公式：占不到一半，光标行在上面", s.over && s.h <= 400 && (await caretBottom(A)) <= s.t + 1, JSON.stringify(s)); await shot(A, "tall");
  await go(A, "空.md"); await A.type("\n" + "再来一行\n".repeat(30) + "$$\n"); let hidden = 0;
  for (const ch of "\\begin{cases} a \\\\ b \\\\ c \\\\ d \\end{cases}") { await A.page.keyboard.type(ch); await A.wait(80); const p = await look(A); if (p.on && (await caretBottom(A)) > p.t + 1) hidden++; }
  check("在纸底一路打：光标行一次都没被盖住", hidden === 0, String(hidden));

  // ── 该收的时候 ──
  await go(A, "密语.md"); await caret(A, "$ZZ"); await shown(A, "ZZSECRET");
  await go(A, "推导.md"); await A.wait(150); check("换页：当场收，上一页的字不留在页上", !(await look(A)).on && !(await holds(A, "ZZSECRET")));
  await caret(A, "$x^2"); await shown(A); await A.eval(() => document.getElementById("editor").blur()); await A.wait(100); check("焦点离开正文：收", !(await look(A)).on);
  await caret(A, "$x^2"); await shown(A); const box = await look(A); await A.page.mouse.click((box.l + box.r) / 2, (box.t + box.b) / 2); await A.wait(150);
  check("点预览：焦点、光标都还在正文里", (await look(A)).on && (await A.eval(() => document.activeElement?.id)) === "editor");
  await A.eval(() => window.__xhw.setSidebar(true)); await A.eval(() => document.getElementById("edgeSearch")?.focus()); await A.wait(150); await A.eval(() => window.__xhw.setSidebar(false));
  await caret(A, "$x^2"); await shown(A); await A.eval(() => window.__xhw.project.toggleReadOnly()); await A.wait(500);
  check("锁上（修改锁）：还是原文，预览还露着", (await look(A)).on && (await A.eval(() => document.getElementById("editor").readOnly && !["md-finished", "md-editing"].some((c) => document.body.classList.contains(c)))));
  await A.eval(() => document.getElementById("edgeWysiwyg").click()); await A.page.waitForFunction(() => document.body.classList.contains("md-finished"), null, { timeout: 5000 }); await A.wait(150);
  check("锁着切到所见即所得：预览收了", !(await look(A)).on);
  await A.eval(() => document.getElementById("edgeWysiwyg").click()); await A.page.waitForFunction(() => !document.body.classList.contains("md-finished"), null, { timeout: 5000 });
  await A.eval(() => { document.querySelector('#editorFontPicker input[value="pixel"]').click(); }); await A.wait(700); await caret(A, "$x^2");
  check("锁着、像素字体照原文：光标进公式照样露", (await shown(A)).on); await shot(A, "pixel");
  await A.eval(() => window.__xhw.project.toggleReadOnly()); await A.eval(() => { document.querySelector('#editorFontPicker input[value="sans"]').click(); }); await A.wait(400);

  // ── 逐段 ──
  await caret(A, "$x^2"); await A.page.keyboard.press("Alt+t"); await A.wait(300); s = await shown(A);
  check("逐段：露在框上面，不挡框和话筒", s.on && (await overlaps(A, ["#advBox", "#advName", "#micButton", "#kbToggle"])).length === 0, JSON.stringify([s, await overlaps(A, ["#advBox", "#advName", "#micButton", "#kbToggle"])])); await shot(A, "adv");
  await A.page.keyboard.type("3"); await A.wait(300); s = await look(A); check("逐段里打字：跟着变", s.tex === "x^23 + 1", JSON.stringify(s)); await A.page.keyboard.press("Backspace");
  await A.page.keyboard.press("Alt+t"); await A.wait(300);
  check("这一段没有页面报错", A.errors.length === 0, A.errors.join(" / "));

  // ── 单篇 .md 稿 ──
  await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await A.wait(400); await A.type("$z^2"); check("单篇 .md 稿也有", (await shown(A, "z^2")).on);
  await A.eval(() => window.__xhw.newDraft({ kind: "txt" })); await A.wait(400); await A.type("$z^2"); await A.wait(200); check("单篇 .txt 稿没有", !(await look(A)).on);

  // ── 加密稿锁上 ──
  const E = await device("E"); E.got = []; await E.boot(server.url); await E.eval(() => window.__xhw.setPassword("e2e-pw")); await E.wait(200);
  await E.eval(() => window.__xhw.newDraft({ kind: "md", encrypted: true })); await E.wait(400); await E.type("$ZZSECRET$"); check("加密稿、解了锁：照画", (await shown(E, "ZZSECRET")).on);
  await E.wait(900); await E.eval(() => window.__xhw.editor.flushLocal()); await E.eval(() => window.__xhw.lockNow()); await E.wait(700);
  check("锁上：页上一个字都不留", !(await look(E)).on && !(await holds(E, "ZZSECRET")) && (await E.text()) === "");
  check("加密这一段没有页面报错", E.errors.length === 0, E.errors.join(" / "));

  // ── 包取不到 ──
  const B = await device("B"); await open(B); await B.ctx.route(/katex\.min\.js/, (r) => r.abort());
  await go(B, "推导.md"); await caret(B, "$x^2"); await B.wait(500); const toast = () => B.eval(() => document.querySelector(".toast").textContent);
  check("包取不到：说一句，正文照写", !(await look(B)).on && /公式预览/.test(await toast()), await toast());
  const asked = B.got.length; await caret(B, "再设 $"); await caret(B, "$x^2"); check("这一次写作里不再试", B.got.length === asked, `${asked} ${B.got.length}`);
  await B.ctx.unroute(/katex\.min\.js/); await B.eval(() => document.getElementById("editor").blur()); await B.wait(80); await caret(B, "$x^2"); check("离开再回来：再试，画得出", (await shown(B, "x^2 + 1")).on);

  // ── 软键盘、候选条：不叠在一起 ──
  const FLOATS = ["#candidateBar", "#imeDock", "#micButton", "#voiceBackspaceButton", "#kbToggle", "header.top-bar"];
  for (const [tag, width, height] of [["phone", 375, 667], ["phone-wide", 667, 375], ["tablet", 744, 1133], ["tablet-wide", 1133, 744]]) {
    const T = await device(tag, { width, height, ime: true, context: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }); await open(T); await T.wait(1200);
    await go(T, "推导.md"); await caret(T, "第 40 行"); await caret(T, "\\frac{a}"); await T.wait(300); const docked = await T.eval(() => document.body.classList.contains("ime-docked")); s = await look(T);
    const hit = await overlaps(T, FLOATS), line = await caretBottom(T), lh = await T.eval(() => parseFloat(getComputedStyle(document.getElementById("editor")).lineHeight));
    check(`${tag}：软键盘露着；预览不叠别的，不盖光标行`, docked && hit.length === 0 && (tag === "phone-wide" || s.on) && (!s.on || (line <= s.t + 1 && line - lh >= 0 && s.l >= 0 && s.r <= width)), JSON.stringify({ docked, hit, line, s })); await shot(T, `${tag}-dock`);
    await T.page.keyboard.press("a"); await T.page.keyboard.press("Backspace"); await T.close();
  }
  for (const [tag, scale] of [["desk", "1"], ["desk-big", "1.3"]]) {
    const D = await device(tag, { ime: true }); await open(D); await D.wait(1200); await D.eval((v) => { const n = document.getElementById("fontScaleSelect"); n.value = v; n.dispatchEvent(new Event("change", { bubbles: true })); }, scale); await D.wait(300);
    await go(D, "推导.md"); await caret(D, "\\frac{a}"); await shown(D); const still = await look(D); await D.page.keyboard.type("ni"); await D.page.waitForFunction(() => { const b = document.getElementById("candidateBar"); return !b.classList.contains("hidden") && b.querySelector(".cand"); }, null, { timeout: 6000 }).catch(() => {}); await D.wait(150); s = await look(D);
    check(`${tag}：组字时候选条和预览上下排着，预览不挪`, s.on && s.b === still.b && (await overlaps(D, FLOATS)).length === 0 && (await D.eval(() => !document.getElementById("candidateBar").classList.contains("hidden"))), JSON.stringify([still.b, s.b, await overlaps(D, FLOATS)])); await shot(D, `${tag}-composing`);
    await D.page.keyboard.press("Escape"); await D.close();
  }

  // ── 截图：白天 / 夜间 × 桌面 / 手机宽 ──
  if (SHOTS) for (const [size, opts] of [["desk", { width: 1100, height: 760 }], ["narrow", { width: 390, height: 760 }]]) for (const theme of ["day", "night"]) {
    const C = await device(size, opts); await open(C); await C.eval((v) => { document.querySelector(`#themePicker input[value="${v}"]`).click(); }, theme);
    await go(C, "推导.md"); await caret(C, "\\frac{a}"); await shown(C); await C.wait(200); await shot(C, `${size}-${theme}`); await C.close();
  }
} finally { await w.close?.(); await server.close?.(); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
