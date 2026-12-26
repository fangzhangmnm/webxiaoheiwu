// 写代码的键面（工单 keyboard「新键盘」第 12 刀）的无头实测，用真的 RIME，iPad mini 竖屏大小。created 2026-12-25 by Claude Code（会话 wxhw-kb5）
//   核：光标进围栏代码块换键面、出来换回去，中英文状态跟着恢复；三段例子照键一下一下按得出来；Tab、Shift+Tab、上下左右、候选、注释里打中文、两根手指接着打。
//   用法：在仓目录里 node probe/code-keys/code-keys.mjs [截图目录] [段名]
const ROOT = process.cwd(), SHOTS = process.argv[2] || null, ONLY = process.argv[3] ?? "";
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer(), w = await createWorld(), J = JSON.stringify, part = (name) => !ONLY || name.startsWith(ONLY);
const TOUCH = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

async function start(tag, text, { kind = "md", width = 744, height = 1133, face = null } = {}) {
  const D = await w.device(tag, { ime: true, width, height, context: TOUCH }); await D.boot(server.url);
  await D.page.waitForFunction(() => window.__xhw.ime.initialized && !window.__xhw.ime.initializeError, null, { timeout: 30000 });
  if (face) await D.eval((x) => { const s = document.getElementById("keyboardFaceSelect"); s.value = x; s.dispatchEvent(new Event("change", { bubbles: true })); }, face);
  await D.eval((k) => window.__xhw.newDraft({ kind: k }), kind); if (kind === "md") await D.page.waitForFunction(() => document.body.classList.contains("md-editing"), null, { timeout: 8000 });
  await D.wait(200); await fill(D, text); return D;
}
/** 换成这份字，光标放在「|」那里。 */
const fill = async (D, marked) => { const at = marked.indexOf("|"), text = marked.replace("|", ""); await D.eval(([v, i]) => { const e = document.getElementById("editor"); e.setRangeText(v, 0, e.value.length, "end"); e.setSelectionRange(i, i); e.dispatchEvent(new Event("input", { bubbles: true })); window.__xhw.focusWriting(); }, [text, at < 0 ? text.length : at]); await D.wait(300); };
const select = async (D, a, b) => { await D.eval(([x, y]) => { const e = document.getElementById("editor"); e.setSelectionRange(x, y); window.__xhw.focusWriting(); }, [a, b]); await D.wait(250); };
const look = (D) => D.eval(() => {
  const e = document.getElementById("editor"), seen = (n) => !!n && n.getClientRects().length > 0, ime = window.__xhw.ime.getState(), box = (q) => [...document.querySelectorAll(q)].filter(seen).map((b) => b.dataset.word), k = document.querySelector("#imeDock .ime-keys");
  return { value: e.value, sel: [e.selectionStart, e.selectionEnd], code: k.hasAttribute("data-code"), rows: [...k.children].map((r) => [...r.children].map((n) => n.getAttribute("aria-label") ?? n.textContent)), words: box("#imeDock .ime-words .ime-word"), idle: box("#imeDock .ime-guess .ime-word:not(.guess)"), guess: box("#imeDock .guess"), tools: [...document.querySelectorAll("#imeDock .ime-tool")].filter(seen).map((b) => b.dataset.tool).join(),
    cands: [...document.querySelectorAll("#imeDock .cand")].filter(seen).length, buffer: ime.buffer, ascii: ime.asciiMode, dockH: parseFloat(document.documentElement.style.getPropertyValue("--dock-h")) };
});
const until = async (D, want, ms = 4000) => { const end = Date.now() + ms; for (;;) { const s = await look(D); if (want(s) || Date.now() > end) return s; await D.wait(30); } };
const spot = async (D, sel, label) => { const p = await D.eval(([q, l]) => { const k = [...document.querySelectorAll(q)].filter((n) => n.getClientRects().length).find((n) => l == null || n.getAttribute("aria-label") === l || n.dataset.word === l || n.textContent.trim() === l || n.querySelector(".alt")?.textContent === l); if (!k) return null; const r = k.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [sel, label]); if (!p) throw new Error(`${sel} ${label} not on screen`); return p; };
const tap = async (D, sel, label) => { await D.page.touchscreen.tap(...(await spot(D, sel, label))); };
const NAMED = { "⏎": "换行 / 确定", "⌫": "退格（按住连删）", "⇥": "Tab（缩进）", "⇤": "Shift+Tab（退一级）", "␠": "空格", "⇧": "上档" };
const CORNER = "{}<>;~`\\#|/!@$%^&?";
let taps = 0;
/** 照键按：空格分开；【词】= 固定的词；〔词〕= 候选。角上的字先点 ⇧。按得快，不等。 */
async function press(D, line) {
  for (const t of line.split(" ").filter(Boolean)) {
    const word = /^【(.*)】$/.exec(t)?.[1]?.replaceAll("␠", " "), g = /^〔(.*)〕$/.exec(t)?.[1];
    if (word) await tap(D, "#imeDock .ime-word:not(.guess)", word); else if (g) { await until(D, (s) => s.guess.includes(g)); await tap(D, "#imeDock .guess", g); }
    else { if (CORNER.includes(t) && !D.main?.includes(t)) { await tap(D, "#imeDock .ime-key", NAMED["⇧"]); taps++; } await tap(D, "#imeDock .ime-key", NAMED[t] ?? t); }
    taps++;
  }
  await D.wait(200);
}
const shot = async (D, name) => { if (SHOTS) await D.page.screenshot({ path: `${SHOTS}/${name}.png`, caret: "initial" }); };
const clean = async (D, name) => { check(`${name}：没有页面报错`, D.errors.length === 0, D.errors.join(" / ")); await D.close(); };
const fence = (lang, body) => `正文\n\n\`\`\`${lang}\n${body}\n\`\`\`\n\n后面\n`;

try {
  if (part("打")) {
    const T = await start("type", fence("python", "|")); let s = await until(T, (x) => x.code && x.ascii);
    check("进 Python：六排，符号在上、数字挨着字母", s.code && s.rows.length === 6 && s.rows[0].join(" ") === `( ) [ ] : = " ' + - *` && s.rows[1].join("") === "1234567890_" && s.rows[2][0] === "q", J(s.rows)); check("六个词固定在左边，右边是别的常用词", s.words.join() === "if ,else,for ,in ,def ,return " && s.idle[0] === "self" && s.tools === "", J([s.words, s.idle])); check("进去是英文", s.ascii);
    const geo = await T.eval(() => { const d = document.getElementById("imeDock").getBoundingClientRect(), k = [...document.querySelectorAll("#imeDock .ime-row")].map((r) => [Math.round(r.children[0].getBoundingClientRect().left * 10) / 10, Math.round(r.lastElementChild.getBoundingClientRect().right * 10) / 10, r.scrollWidth <= r.clientWidth + 1]), c = document.querySelector(".cm-cursor-primary, .cm-cursor")?.getBoundingClientRect(); return { h: d.height, top: d.top, k, caret: c?.bottom ?? null }; });
    check("键盘高 480 上下，每排都排得下，光标没被挡住", geo.h > 440 && geo.h < 500 && geo.k.every((r) => r[2] && r[1] <= 744) && (geo.caret === null || geo.caret < geo.top), J(geo)); await shot(T, "python-empty");
    taps = 0; await press(T, "【def␠】 g c d ( a , ␠ b ) : ⏎ ⇥ w h i l e ␠ b : ⏎ ⇥ a , ␠ b ␠ = ␠ b , ␠ a ␠ % ␠ b ⏎ ⇤ 【return␠】 a"); s = await look(T);
    check(`Python 那段照键按出来（${taps} 下）`, s.value === fence("python", "def gcd(a, b):\n    while b:\n        a, b = b, a % b\n    return a"), J(s.value)); await shot(T, "python-gcd");
    await fill(T, fence("c", "|")); s = await until(T, (x) => x.words[0] === "if ("); check("换到 C：只有第五格和词变了", s.rows[0].join(" ") === `( ) [ ] ; = " ' + - *` && s.words.join() === "if (,else,for (,while (,int ,return ", J([s.rows[0], s.words])); T.main = ";";
    taps = 0; await press(T, "【for␠(】 【int␠】 i ␠ = ␠ 0 ; ␠ i ␠ < ␠ n ; ␠ i + + ) ␠ { ⏎ ⇥ s ␠ + = ␠ a [ i ] ; ⏎ ⇤ } ⏎ 【return␠】 s ;"); s = await look(T); check(`C 那段（${taps} 下）`, s.value === fence("c", "for (int i = 0; i < n; i++) {\n    s += a[i];\n}\nreturn s;"), J(s.value)); await shot(T, "c"); T.main = "";
    await fill(T, fence("julia", "|")); await until(T, (x) => x.words[3] === "end"); taps = 0; await press(T, "【if␠】 x ␠ > ␠ 0 ⏎ ⇥ y ␠ = ␠ 1 ⏎ ⇤ 【else】 ⏎ ⇥ y ␠ = ␠ 2 ⏎ ⇤ 【end】"); s = await look(T); check(`Julia 那段（${taps} 下）`, s.value === fence("julia", "if x > 0\n    y = 1\nelse\n    y = 2\nend"), J(s.value)); await shot(T, "julia");
    for (const n of ["", "brainfuck"]) { await fill(T, fence(n, "|")); s = await until(T, (x) => x.code && !x.words.length); check(`「${n}」：通用的键面，没有词`, s.code && s.words.length === 0 && s.rows.length === 6, J(s.words)); } await shot(T, "generic");
    await fill(T, fence("python", "|")); await until(T, (x) => x.words.length); const all = `!"#$%&'()*+,-./:;<=>?@[\\]^_\`{|}~0123456789`; await press(T, [...all].join(" ")); s = await look(T); check("可打印的 ASCII 都落得对", s.value === fence("python", all), J(s.value)); await clean(T, "打");
  }

  if (part("进")) {   // 进出、中英文
    const T = await start("inout", `设|\n\n${fence("python", "x = 1  # ")}`); let s = await until(T, (x) => !x.code && x.tools); const h0 = s.dockH, bottom = s.rows.at(-1).join("|");
    check("正文里：平常的键面，中文；底排左边是 ⇤ ⇥，右边留一个 123；条上不再重复缩进", !s.code && !s.ascii && s.rows.length === 4 && /^中\|Shift\+Tab（退一级）\|Tab（缩进）\|空格\|/.test(bottom) && bottom.split("|").filter((x) => x === "123").length === 1 && s.tools === "-,*,>,#,`,formula,formulaBlock", J([bottom, s.tools])); await shot(T, "markdown");
    const at = s.value.indexOf("# ") + 2; await select(T, at, at); s = await until(T, (x) => x.code && x.ascii); check("进代码：换键面、变英文", s.code && s.ascii && s.dockH > h0 + 100, J([s.dockH, h0]));
    await tap(T, "#imeDock .ime-key", "EN"); s = await until(T, (x) => !x.ascii); check("代码里按「中 / 英」：换成中文，键面还是写代码的", s.code && !s.ascii && s.rows.length === 6, J(s.rows.at(-1))); for (const c of "zhu") await tap(T, "#imeDock .ime-key", c); s = await until(T, (x) => x.cands > 0); check("注释里打拼音：整条让给中文候选", s.cands > 0 && s.words.length === 0, J([s.cands, s.words])); await shot(T, "comment-zh"); await T.wait(100); await tap(T, "#imeDock .cand"); s = await until(T, (x) => /# [一-鿿]/.test(x.value) && x.words.length); check("选了字：落在注释里，词又回来", /# [一-鿿]\n/.test(s.value) && s.words.length === 6, J(s.value));
    await select(T, 1, 1); s = await until(T, (x) => !x.code); await T.wait(200); s = await look(T); check("回正文：平常的键面，还是中文", !s.code && !s.ascii && s.dockH === h0, J([s.code, s.ascii, s.dockH]));
    await tap(T, "#imeDock .ime-key", "中"); await until(T, (x) => x.ascii); await select(T, at, at); await until(T, (x) => x.code); await select(T, 1, 1); await until(T, (x) => !x.code); await T.wait(200); s = await look(T); check("本来就是英文：出来还是英文", s.ascii && !s.code); await tap(T, "#imeDock .ime-key", "EN"); await until(T, (x) => !x.ascii);
    // 从正文里写出一个围栏
    await fill(T, "|"); for (const m of ["`", "`", "`"]) await tap(T, "#imeDock .ime-tool", m); await T.wait(200); s = await look(T); check("围栏那一行还是正文的键面", !s.code && s.value === "```", J(s.value)); await tap(T, "#imeDock .ime-key", "中"); await until(T, (x) => x.ascii); for (const c of ["j", "l", "换行 / 确定"]) await tap(T, "#imeDock .ime-key", c); s = await until(T, (x) => x.code); check("写完语言名、回车：换成 Julia 的键面", s.code && s.words[3] === "end", J([s.value, s.words]));
    // 收起键盘、点回来
    await tap(T, "#imeDock .ime-key", "收起键盘"); await T.wait(400); check("收起：键面收掉", await T.eval(() => document.getElementById("imeDock").classList.contains("hidden"))); await clean(T, "进出");
  }

  if (part("动")) {   // Tab、方向、撤销
    const T = await start("move", fence("python", "a\nbb\nccc|")); T.main = ""; let s = await until(T, (x) => x.code); const base = s.value, z = base.indexOf("ccc") + 3;
    await press(T, "⇥"); s = await look(T); check("字后面按 Tab：补到下一个 4 的倍数", s.value === base.replace("ccc", "ccc "), J(s.value)); await press(T, "⌫"); await select(T, base.indexOf("a\n"), z); await press(T, "⇥"); s = await look(T); check("选中三行按 Tab：各进一级", s.value.includes("    a\n    bb\n    ccc\n"), J(s.value)); await press(T, "⇥ ⇤ ⇤"); s = await look(T); check("再进一级、退两级：回到原样", s.value === base, J(s.value));
    await select(T, z, z); const arrow = async (i, ms = 0) => { const p = await T.eval((n) => { const row = [...document.querySelectorAll("#imeDock .ime-row")].at(-1), k = row.children[n].getBoundingClientRect(); return [k.left + k.width / 2, k.top + k.height / 2]; }, i); const cdp = await T.page.context().newCDPSession(T.page); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p[0], y: p[1], id: 1 }] }); await T.wait(ms); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await T.wait(200); return (await look(T)).sel[0]; };
    check("↑ 上一行、↓ 回来", (await arrow(6)) === base.indexOf("bb") + 2 && (await arrow(7)) > base.indexOf("ccc"), J((await look(T)).sel)); await select(T, z, z); check("← → 各挪一个字", (await arrow(4)) === z - 1 && (await arrow(5)) === z); const held = await arrow(4, 800); check("按住 ← 连着走，抬手不多走一下", held < z - 3 && held > z - 12, `${z} → ${held}`); s = await look(T); check("走来走去字没变", s.value === base);
    await fill(T, fence("python", "if a:|")); await press(T, "⏎ ⇥ b"); await T.page.keyboard.press("Control+z"); await T.wait(100); s = await look(T); check("Tab 自己是撤销的一步", s.value === fence("python", "if a:\n    "), J(s.value)); await T.page.keyboard.press("Control+z"); await T.wait(100); s = await look(T); check("再撤：回车还在，缩进没了", s.value === fence("python", "if a:\n"), J(s.value)); await clean(T, "动");
  }

  if (part("候")) {   // 候选
    const T = await start("guess", fence("python", "learning_rate = 0.1\nloss = 0\n|")); T.main = ""; let s = await until(T, (x) => x.code); await press(T, "l"); s = await until(T, (x) => x.guess.length); check("打一个字母：右边换成出现过的词和关键词，左边六个没动", s.guess.slice(0, 2).join() === "loss,learning_rate" && s.guess.includes("lambda") && s.words.length === 6, J(s.guess)); await shot(T, "guess");
    await press(T, "〔learning_rate〕"); s = await look(T); check("点了才落：换掉打了的字母", s.value.endsWith("loss = 0\nlearning_rate\n```\n\n后面\n") && s.guess.length === 0, J([s.value, s.guess])); await press(T, "␠"); s = await look(T); check("打完一个词：常用词回来", s.idle.length > 0, J(s.idle)); await press(T, "* = ␠ l ␠"); s = await look(T); check("空格不代选", s.value.includes("learning_rate *= l \n"), J(s.value)); await press(T, "l ⏎ n"); s = await until(T, (x) => x.guess.length); check("回车也不代选；小写也找得到大写开头的", s.value.includes("= l l\nn\n") && s.guess.includes("None"), J([s.value, s.guess]));
    await clean(T, "候");
  }

  if (part("快")) {   // 两根手指接着打
    const T = await start("fast", fence("python", "|")); await until(T, (x) => x.code); const cdp = await T.page.context().newCDPSession(T.page), touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }), k = async (sel, l) => await spot(T, sel, l);
    const a = await k(".ime-key", "a"), eq = await k(".ime-key", "="), sh = await k(".ime-key", "上档"), par = await k(".ime-key", "("), ret = await k(".ime-word", "return "), tab = await k(".ime-key", NAMED["⇥"]);
    const over = async (list) => { let prev = null, id = 1; for (const p of list) { await touch("touchStart", prev ? [prev, [...p, id]] : [[...p, id]]); if (prev) await touch("touchEnd", [prev]); prev = [...p, id++]; } await touch("touchEnd", [prev]); await T.wait(300); };
    await over([a, eq, a, par, a, ret, a, tab, a]); let s = await look(T); check("字母、符号、词、Tab 交叠着按：不丢、不乱", s.value === fence("python", "a=a(areturn a   a"), J(s.value)); await fill(T, fence("python", "|")); await over([sh, par, par]); s = await look(T); check("⇧ 还没抬就按符号：落角上的字，只管一个", s.value === fence("python", "{("), J(s.value)); await fill(T, "|"); await until(T, (x) => !x.code); const b = await k(".ime-key", "b"), up = await k(".ime-key", "上档"), a2 = await k(".ime-key", "a"); await over([up, a2, b, a2]); s = await look(T); check("正文里：大写那个字母还没抬就按下一个，不丢", /^Aba?$/.test(s.value) || s.buffer.toLowerCase() === "aba", J([s.value, s.buffer])); await clean(T, "快");
  }

  if (part("外")) {   // 不该变的地方
    for (const [tag, o, want] of [["手机", { width: 390, height: 844 }, (s) => !s.code && s.rows.length === 4 && s.tools.includes("indent")], ["原版", { face: "builtin" }, (s) => !s.code && s.rows.length === 4 && s.tools === "" && s.rows.at(-1).filter((x) => x === "123").length === 2], ["纯文本页", { kind: "txt" }, (s) => !s.code && s.rows.length === 4 && s.tools === "" && s.rows.at(-1).filter((x) => x === "123").length === 2]]) {
      const T = await start(`out-${o.kind ?? o.face ?? "phone"}`, fence("python", "|"), o); await T.wait(300); const s = await look(T); check(`${tag}：在代码块里也是原来的键面，中英文不动`, want(s) && !s.ascii, J(s)); await clean(T, tag);
    }
    const L = await start("landscape", fence("python", "x|"), { width: 1133, height: 744 }); const s = await until(L, (x) => x.code); check("平板横屏：也换，稿子还看得到几行", s.code && s.dockH < 500, J(s.dockH)); await shot(L, "landscape"); await clean(L, "横屏");
  }
} finally { await w.close?.(); server.close?.(); }
console.log(failed() ? `${failed()} failed` : "all passed"); process.exit(failed() ? 1 : 0);
