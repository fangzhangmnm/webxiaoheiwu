// 所见即所得里打字的每一条路（工单 markdown-epoch 第 8 刀）的无头实测：真 RIME。created 2026-12-24 by Claude Code（会话 wxhw-md8）
//   核：内置输入法（实体键盘）、软键盘（手机 / 平板）、系统层组字的收编（Quest / 安卓那条路）、系统输入法的引号规整、语音（话筒、按住说话、语音退格）、
//       加密稿的词库只进内存、小窗、切显示和换页。前两条把同一串键在原文和所见即所得里各打一遍，结果要一个字不差。
//   语音只替掉麦克风和识别引擎（锚点、插入、跟随都是真的）；小窗用同源弹窗顶替。真机、真麦克风、真小窗这里都没有。
//   用法：在仓目录里 node probe/md-input/md-input.mjs [截图目录] [段名]
const ROOT = process.cwd(), SHOTS = process.argv[2] || null, ONLY = process.argv[3] ?? "";
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer(), w = await createWorld(), J = JSON.stringify;
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36";
const part = (name) => !ONLY || name.startsWith(ONLY);

/** 开一台设备，进一篇新的 Markdown 稿；rich = 切到所见即所得。 */
async function start(tag, { rich = true, encrypted = false, before = null, ...opts } = {}) {
  const D = await w.device(tag, { ime: true, ...opts });
  if (before) await D.ctx.addInitScript(before);
  await D.boot(server.url);
  if (opts.ime !== false) await D.page.waitForFunction(() => window.__xhw.ime.initialized && !window.__xhw.ime.initializeError, null, { timeout: 30000 });
  if (encrypted) { await D.eval(() => window.__xhw.setPassword("e2e-pw")); await D.wait(200); }
  await D.eval((e) => window.__xhw.newDraft({ kind: "md", ...(e ? { encrypted: true } : {}) }), encrypted); await D.wait(400);
  if (rich) { await D.eval(() => document.getElementById("edgeWysiwyg").click()); await D.page.waitForFunction(() => document.body.classList.contains("md-editing"), null, { timeout: 8000 }); }
  await D.eval(() => window.__xhw.focusWriting()); await D.wait(150);
  return D;
}
const look = (D) => D.eval(() => {
  const e = document.getElementById("editor"), cm = document.querySelector("#markdownPage .cm-content"), a = document.activeElement, dock = document.getElementById("imeDock"), box = document.getElementById("candidateBar"), s = window.__xhw.ime.getState();
  const row = (() => { const sel = getSelection(); if (!cm || !sel.rangeCount || !cm.contains(sel.anchorNode)) return null; const at = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement, r = sel.getRangeAt(0).getClientRects()[0] ?? at.getBoundingClientRect(); return [r.top, r.bottom]; })();
  return { value: e.value, sel: [e.selectionStart, e.selectionEnd], focus: a === e ? "raw" : cm?.contains(a) ? "rich" : a?.id || a?.tagName, mode: document.body.classList.contains("md-editing") ? "rich" : "raw", drawn: cm ? [...cm.querySelectorAll(".cm-line")].map((l) => l.textContent.replace(/[​⁠]/g, "")) : null,
    inputmode: (cm ?? e).getAttribute("inputmode"), buffer: s.buffer.replace(/ /g, ""), cands: s.candidates.length, ascii: s.asciiMode, floating: !box.classList.contains("hidden"), docked: document.body.classList.contains("ime-docked"), dockTop: dock.getBoundingClientRect().top, row, toast: document.querySelector(".toast")?.textContent ?? "" };
});
const until = async (D, want, ms = 4000) => { const end = Date.now() + ms; for (;;) { const s = await look(D); if (want(s) || Date.now() > end) return s; await D.wait(30); } };
/** 一个一个按；每个之间等输入法答完。 */
const keys = async (D, ...list) => { for (const k of list) { await D.page.keyboard.press(k); await D.wait(45); } await D.wait(90); };
const spell = (D, text) => keys(D, ...text);
const caret = async (D, mark, length = 0) => { await D.eval(([m, n]) => { const e = document.getElementById("editor"), i = e.value.indexOf(m); if (i < 0) throw new Error("mark not found: " + m); e.setSelectionRange(i + m.length, i + m.length + n); window.__xhw.focusWriting(); }, [mark, length]); await D.wait(100); };
/** 整份换掉（走正文框，两种显示一样）。 */
const fill = async (D, text) => { await D.eval((v) => { const e = document.getElementById("editor"); e.setRangeText(v, 0, e.value.length, "end"); e.dispatchEvent(new Event("input", { bubbles: true })); window.__xhw.focusWriting(); }, text); await D.wait(150); };
const shot = async (D, name) => { if (SHOTS) await D.page.screenshot({ path: `${SHOTS}/${name}.png`, caret: "initial" }); };
const clean = (D, name) => check(`${name}：没有页面报错`, D.errors.length === 0, D.errors.join(" / "));
const same = (s) => s.drawn == null || s.drawn.join("\n") === s.value;   // 光标处露原文、别处没有记号的那些稿子里，画着的就是原文

try {
  if (part("键")) {
    const R = await start("raw", { rich: false }), A = await start("rich"); let s = await look(A);
    check("所见即所得里没有「先用系统输入法」的提示；点进去不叫系统键盘", s.mode === "rich" && s.focus === "rich" && s.inputmode === "none" && !/输入法/.test(s.toast), J(s));
    await spell(A, "nihao"); s = await look(A); check("组字：拼音不进稿子，候选在悬浮条上", s.buffer === "nihao" && s.value === "" && s.cands >= 3 && s.floating && !s.docked, J(s)); await shot(A, "hardware-composing");
    await keys(A, "Space"); s = await look(A); check("空格上屏：字在稿子里，光标跟在后面", s.value === "你好" && s.sel.join() === "2,2" && s.focus === "rich" && same(s) && !s.floating, J(s));
    await fill(A, "");
    // 同一串键，两种显示各打一遍
    const runs = {
      "词、标点、换行": [..."nihao", "Space", ",", ..."shijie", "Space", ".", "Enter", ..."women", "Space"],
      "数字选词": [..."shi", "3", ..."yi", "2"],
      "组字中退格、Esc": [..."nihaoo", "Backspace", "Space", ..."shi", "Escape", ..."de", "Space"],
      "组字中回车 = 原样上屏": [..."hello", "Enter", "Enter", ..."ni", "Space"],
      "大写起头 = 临时英文": ["Shift+H", ..."ello", "Space", ..."ni", "Space"],
      "单击 Shift 切英文再切回来": ["Shift", ..."abc", " ", ..."de", "Shift", ..."ni", "Space"],
      "组着字按 Shift": [..."ni", "Shift", ..."x", "Shift", ..."hao", "Space"],
      "英文、中文夹着删": [..."women", "Space", ..."nihao", "Space", "Backspace", "Backspace", "Backspace", ..."de", "Space"],
      "光标挪回中间接着打": [..."nihao", "Space", "ArrowLeft", ..."bu", "Space", "End", "!", "?"],
      "选中再打 = 换掉": [..."nihao", "Space", "Shift+ArrowLeft", "Shift+ArrowLeft", ..."women", "Space"],
      "翻页再选": [..."shi", "PageDown", "2", ..."shi", "=", "-", "1"],
      "成对的引号、括号": ["Shift+Quote", ..."ni", "Space", "Shift+Quote", "Shift+Digit9", ..."hao", "Space", "Shift+Digit0"],
    };
    for (const [name, list] of Object.entries(runs)) {
      const got = []; for (const D of [R, A]) { await fill(D, ""); await keys(D, ...list); const x = await look(D); got.push({ value: x.value, sel: x.sel, buffer: x.buffer, ascii: x.ascii }); await D.eval(() => window.__xhw.ime.resetComposition()); }
      check(`和原文里打出来的一样：${name}`, got[0].value !== "" && J(got[0]) === J(got[1]), J(got));
    }
    // 只有所见即所得里才有的地方
    await fill(A, "# 题\n- 甲\n**粗** 和 $x$ 完\n"); await caret(A, "# 题"); await spell(A, "mu"); await keys(A, "Space"); await caret(A, "- 甲"); await spell(A, "yi"); await keys(A, "Space", "Enter"); await spell(A, "er"); await keys(A, "Space"); await caret(A, "**粗"); await spell(A, "ti"); await keys(A, "Space"); await caret(A, " 完"); await spell(A, "le"); await keys(A, "Space"); s = await look(A);
    check("标题、列表、加粗里都落在光标处；回车续列表", /^# 题.\n- 甲.\n- .\n\*\*粗.\*\* 和 \$x\$ 完了\n$/u.test(s.value), J(s.value)); await shot(A, "hardware-mixed");
    const mixed = s.value; await keys(A, "Control+z"); s = await look(A); check("撤销：退掉刚上屏的字，别处不动", s.value !== mixed && mixed.startsWith(s.value.slice(0, -1).trimEnd()) && s.value.length < mixed.length, J(s.value)); await keys(A, "Control+Shift+Z"); check("重做", (await look(A)).value === mixed, J((await look(A)).value));
    await fill(A, "字"); await spell(A, "ni"); await keys(A, "Control+z"); s = await look(A); check("组字中按撤销 = 撤掉拼音，稿子不动", s.value === "字" && s.buffer === "", J(s));
    await A.eval(() => document.activeElement.blur()); await A.wait(200); await spell(A, "ni"); await keys(A, "Space"); s = await look(A); check("焦点不在时敲的第一下也不丢", s.value === "字你" && s.focus === "rich", J(s));
    // 切显示、换稿
    await spell(A, "hao"); await A.eval(() => document.getElementById("edgeWysiwyg").click()); await A.wait(500); s = await look(A); check("组着字切回原文：拼音没进稿子", s.mode === "raw" && s.value === "字你" && s.focus === "raw" && s.inputmode === "none", J(s)); await A.eval(() => window.__xhw.ime.resetComposition()); await spell(A, "hao"); await keys(A, "Space"); s = await look(A); check("切回去接着打", s.value === "字你好", J(s));
    await A.eval(() => document.getElementById("edgeWysiwyg").click()); await A.wait(500); await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await A.wait(500); await A.eval(() => window.__xhw.focusWriting()); await spell(A, "xin"); await keys(A, "Space"); s = await look(A); check("换一篇：打进新的那一篇", s.mode === "rich" && s.value.length === 1 && s.value !== "字", J(s));
    // 系统输入法 ⇄ 内置
    await A.eval(() => window.__xhw.setImeEnabled(false)); await A.wait(100); s = await look(A); const off = s.inputmode; await spell(A, "ab"); const typed = (await look(A)).value; await A.eval(() => window.__xhw.setImeEnabled(true)); await A.wait(100); s = await look(A); check("改用系统输入法：放开系统键盘，字母直出；改回来又关上", off === null && typed.endsWith("ab") && s.inputmode === "none" && s.value === typed && s.focus === "rich", J([off, typed, s.inputmode]));
    clean(R, "原文那台"); clean(A, "键"); await R.close(); await A.close();
  }

  if (part("软")) for (const [tag, width, height] of [["phone", 375, 667], ["phone-wide", 667, 375], ["tablet", 744, 1133]]) {
    const touch = { width, height, context: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }, R = await start(tag + "-raw", { rich: false, ...touch }), T = await start(tag, touch); let s;
    const at = (D, sel, i = 0) => D.eval(([q, n]) => { const e = document.querySelectorAll(q)[n]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [sel, i]);
    const cap = async (D, label) => { const p = await D.eval((l) => { const k = [...document.querySelectorAll("#imeDock .ime-key")].find((e) => (e.getAttribute("aria-label") ?? e.textContent) === l); if (!k) return null; const r = k.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, label); if (!p) throw new Error(`key ${label} not on screen`); await D.page.touchscreen.tap(...p); await D.wait(70); };
    const word = async (D, text, n = 0) => { for (const c of text) await cap(D, c); await D.wait(150); const p = await at(D, "#imeDock .cand:not(.nav)", n); await D.page.touchscreen.tap(...p); await D.wait(200); };
    s = await until(T, (x) => x.docked); check(`${tag}：软键盘露着，不叫系统键盘`, s.docked && s.inputmode === "none" && s.focus === "rich", J(s));
    const BACK = "退格（按住连删）", ENTER = "换行 / 确定";
    const got = []; for (const D of [R, T]) { await word(D, "nihao"); await cap(D, ENTER); await word(D, "women"); await cap(D, BACK); await word(D, "shi", 2); await cap(D, ENTER); await cap(D, ENTER); await word(D, "de"); await cap(D, BACK); await cap(D, BACK); await D.wait(150); const x = await look(D); got.push([x.value, x.sel]); }
    check(`${tag}：软键盘打出来的和原文里一样（词、选第三个、回车、退格）`, got[0][0].startsWith("你好\n我") && J(got[0]) === J(got[1]), J(got));
    await fill(T, "- 甲"); await cap(T, ENTER); await word(T, "yi"); await cap(T, ENTER); await cap(T, ENTER); await word(T, "ren"); s = await look(T); check(`${tag}：软键盘的回车和实体的一样：续列表，空的那一项再按就出来`, /^- 甲\n- .\n.$/u.test(s.value), J(s.value));
    await fill(T, "一👨‍👩‍👧二"); await cap(T, BACK); await cap(T, BACK); s = await look(T); check(`${tag}：退格一次一个字，整个 emoji 算一个`, s.value === "一", J(s.value));
    if (tag === "tablet") { await fill(T, "甲**乙**丙"); await T.eval(() => { const ks = [...document.querySelectorAll("#imeDock .ime-key")]; for (const id of ["chevron-left"]) window.__left = ks.find((k) => k.querySelector("use")?.getAttribute("href") === "#" + id).getBoundingClientRect(); }); const p = await T.eval(() => [__left.left + __left.width / 2, __left.top + __left.height / 2]); await T.page.touchscreen.tap(...p); await T.wait(80); await T.page.touchscreen.tap(...p); await T.wait(80); await word(T, "nihao"); s = await look(T); check(`${tag}：← 挪光标，接着打落在那里`, s.value.replace("你好", "") === "甲**乙**丙" && !s.value.endsWith("你好") && s.sel[0] === s.value.indexOf("你好") + 2, J([s.value, s.sel])); }
    // 纸跟着光标：长稿末尾
    await fill(T, Array.from({ length: 40 }, (_, i) => `第 ${i + 1} 行。`).join("\n")); await T.wait(250); for (let i = 0; i < 4; i++) await cap(T, ENTER); await word(T, "nihao"); await T.wait(250); s = await look(T); check(`${tag}：光标那一行在键盘上面`, s.row && s.row[1] <= s.dockTop + 1 && s.row[0] > 0, J([s.row, s.dockTop])); await shot(T, tag);
    // 收起，滚开，点一下回来：光标落在手指点的那一行（键盘露早了，纸先滚走，就落到别的行上）
    for (const [how, D] of [["原文", R], ["所见即所得", T]]) {
      await fill(D, Array.from({ length: 40 }, (_, i) => `第 ${i + 1} 行。`).join("\n")); await D.wait(250);
      await cap(D, "收起键盘").catch(async () => { await D.page.touchscreen.tap(...(await at(D, "#imeDock .ime-strip-hide"))); }); s = await until(D, (x) => !x.docked); const toggle = await D.eval(() => !document.getElementById("kbToggle").hidden); check(`${tag}：${how}：收起：键盘让开，左下角有键盘钮`, !s.docked && toggle, J([s.docked, toggle]));
      await D.eval(() => { document.querySelector("main.surface").scrollTop -= 300; }); await D.wait(200);
      const spot = await D.eval(() => { const e = document.getElementById("editor"), host = document.querySelector("#markdownPage .cm-content") ?? e, r = host.getBoundingClientRect(), cs = getComputedStyle(host), lh = parseFloat(getComputedStyle(e).lineHeight), top = r.top + parseFloat(cs.paddingTop), n = Math.floor((170 - top) / lh); return [r.left + parseFloat(cs.paddingLeft) + 45, top + (n + 0.5) * lh, n + 1]; });
      await D.page.touchscreen.tap(spot[0], spot[1]); s = await until(D, (x) => x.docked); await D.wait(150); s = await look(D); const row = s.value.slice(0, s.sel[0]).split("\n").length; await word(D, "zai"); const after = await look(D);
      check(`${tag}：${how}：滚开再点：键盘回来，光标在点的那一行，接着打落在那里`, s.docked && row === spot[2] && /\p{sc=Han}/u.test(after.value.split("\n")[row - 1].replace(/[第行]/g, "")) && after.value.length === s.value.length + 1, J([s.docked, row, spot[2], after.value.split("\n")[row - 1]]));
    }
    await T.eval(() => { document.getElementById("edgeWysiwyg").click(); }); await T.wait(500); s = await look(T); check(`${tag}：切回原文，键盘照旧露着`, s.mode === "raw" && s.docked && s.focus === "raw", J([s.mode, s.docked, s.focus])); clean(T, tag); await R.close(); await T.close();
  }

  // 系统仍插手的平台（Quest、安卓）：实体键盘的字母也过一遍系统输入法。结束时把留下的裸字母收回来，喂给内置输入法
  if (part("组")) for (const [tag, userAgent] of [["别处", null], ["安卓", ANDROID]]) {
    const A = await start("compose-" + tag, userAgent ? { context: { userAgent } } : {}), cdp = await A.ctx.newCDPSession(A.page); let s;
    const compose = async (...steps) => { for (const text of steps) { await cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length }); await A.wait(30); } };
    const done = async (text) => { await cdp.send("Input.insertText", { text }); await A.wait(300); };
    check(`${tag}：走普通的 contenteditable`, await A.eval(() => !document.querySelector("#markdownPage .cm-content").editContext));
    await fill(A, "头\n尾"); await caret(A, "头"); await compose("n", "ni", "nih", "nihao"); await done("nihao"); s = await look(A);
    check(`${tag}：裸拼音收走，进了内置输入法的组字`, s.value === "头\n尾" && s.buffer === "nihao", J(s)); await keys(A, "Space"); s = await look(A); check(`${tag}：接着空格上屏，落在原处`, s.value === "头你好\n尾" && s.sel[0] === 3 && same(s), J(s));
    await compose("你", "你们"); await done("你们"); s = await look(A); check(`${tag}：系统输入法自己出的汉字原样留着`, s.value === "头你好你们\n尾" && s.buffer === "" && same(s), J(s));
    await caret(A, "头你好你们\n"); await compose("w"); await done("w"); await compose("o"); await done("o"); s = await look(A); const two = s; await keys(A, "Space"); s = await look(A); check(`${tag}：一个字母一次地来也对`, two.buffer === "wo" && s.value === "头你好你们\n我尾" && same(s), J([two.buffer, two.value, s.value]));
    // 不带按键的裸字母（系统软键盘）
    await A.wait(120); await cdp.send("Input.insertText", { text: "d" }); await A.wait(80); await cdp.send("Input.insertText", { text: "e" }); await A.wait(120); s = await look(A); const raw = s; await keys(A, "Space"); s = await look(A); check(`${tag}：没有按键、直接送来的字母也进输入法`, raw.value === "头你好你们\n我尾" && raw.buffer === "de" && s.value === "头你好你们\n我的尾", J([raw.buffer, raw.value, s.value]));
    clean(A, tag); await A.close();
  }

  // 系统输入法开着：引号照设置换
  if (part("标")) for (const [tag, userAgent] of [["别处", null], ["安卓", ANDROID]]) {
    const A = await start("quotes-" + tag, { ime: false, ...(userAgent ? { context: { userAgent } } : {}) }), cdp = await A.ctx.newCDPSession(A.page); let s;
    const send = async (text) => { await cdp.send("Input.insertText", { text }); await A.wait(250); }, compose = async (text) => { await cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length }); await A.wait(40); };
    const set = (id, v) => A.eval(([i, x]) => { const e = document.getElementById(i); if (typeof x === "boolean") e.checked = x; else e.value = x; e.dispatchEvent(new Event("change", { bubbles: true })); }, [id, v]);
    await set("quoteStyleSelect", "corner"); await A.eval(() => window.__xhw.focusWriting());
    await send("“"); await send("字"); await send("”"); s = await look(A); check(`${tag}：直接送来的引号换成设置里的`, s.value === "「字」" && s.sel[0] === 3 && same(s), J(s));
    await compose("ta shuo"); await compose("他说“好”"); await send("他说“好”"); s = await look(A); check(`${tag}：组字上屏带的引号也换`, s.value === "「字」他说「好」" && s.sel[0] === s.value.length && same(s), J(s));
    await keys(A, "Control+z", "Control+z", "Control+z", "Control+z", "Control+z", "Control+z"); s = await look(A); check(`${tag}：能一路撤销`, s.value === "" && same(s), J(s.value));
    await set("autoTidyToggle", false); await A.eval(() => window.__xhw.focusWriting()); await send("“"); s = await look(A); check(`${tag}：总开关关了就不动`, s.value === "“", J(s.value)); clean(A, tag); await A.close();
  }

  if (part("声")) {
    // 麦克风 = 一个振荡器，识别 = 回一句定好的话；别的都是真的
    const fakeMic = () => { try { Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => { const c = new AudioContext(), o = c.createOscillator(), out = c.createMediaStreamDestination(); o.connect(out); o.start(); await c.resume(); return out.stream; } } }); } catch { /* ignore */ } };
    const A = await start("voice", { before: fakeMic }); let s;
    const say = (text) => A.eval((t) => { const { asr } = window.__xhw; asr.isKnownReady = () => true; asr.status = async () => ({ ready: true }); asr.load = async () => ({}); asr.decode = async () => ({ text: t }); }, text);
    const state = () => A.eval(() => document.getElementById("micButton").dataset.state ?? "idle"), stateIs = (v) => A.page.waitForFunction((x) => (document.getElementById("micButton").dataset.state ?? "idle") === x, v, { timeout: 5000 });
    await fill(A, "- 甲\n- 丙\n"); await caret(A, "- 甲"); await say("乙乙");
    await A.page.keyboard.down("ControlLeft"); await stateIs("recording").catch(() => {}); const held = await state(); await A.wait(500); await A.page.keyboard.up("ControlLeft"); await stateIs("idle"); await A.wait(150); s = await look(A);
    check("按住说话：字落在光标处，光标跟到后面，焦点不动", held === "recording" && s.value === "- 甲乙乙\n- 丙\n" && s.sel.join() === "5,5" && s.focus === "rich" && s.drawn[0].endsWith("甲乙乙"), J([held, s]));
    await spell(A, "ni"); await keys(A, "Space"); s = await look(A); check("说完接着打：接在后面", s.value === "- 甲乙乙你\n- 丙\n", J(s.value));
    await say("话筒里说的"); await A.eval(() => document.getElementById("micButton").click()); await stateIs("recording"); await A.wait(400); await A.eval(() => document.getElementById("micButton").click()); await stateIs("idle"); await A.wait(150); s = await look(A); check("话筒钮：开、停，字接着落", s.value === "- 甲乙乙你话筒里说的\n- 丙\n" && s.focus === "rich", J(s.value));
    check("只用嘴的时候有退格钮", await A.eval(() => !document.getElementById("voiceBackspaceButton").hidden)); await A.eval(() => window.__xhw.voiceBackspace()); await A.wait(150); s = await look(A); check("退格钮删光标前一个字", s.value === "- 甲乙乙你话筒里说\n- 丙\n", J(s.value));
    await spell(A, "de"); await keys(A, "Space"); check("敲了键：退格钮收起", await A.eval(() => document.getElementById("voiceBackspaceButton").hidden));
    const spoken = (await look(A)).value; await say("撤"); await A.eval(() => document.getElementById("micButton").click()); await stateIs("recording"); await A.wait(400); await A.eval(() => document.getElementById("micButton").click()); await stateIs("idle"); await A.wait(150); await keys(A, "Control+z"); check("说进来的一句，一步撤销", (await look(A)).value === spoken, J([(await look(A)).value, spoken]));
    // 组着字开话筒：拼音作废；录着音点纸面：这一句不落
    await spell(A, "ni"); await A.eval(() => document.getElementById("micButton").click()); await stateIs("recording"); s = await look(A); check("组着字开话筒：拼音作废，不进稿子", s.buffer === "" && s.value === spoken, J([s.buffer, s.value])); await A.wait(300);
    const p = await A.eval(() => { const r = [...document.querySelectorAll("#markdownPage .cm-line")][1].getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; }); await A.page.mouse.click(...p); await A.wait(300); s = await look(A); check("录着音点了别处：这一句不落", (await state()) === "idle" && s.value === spoken, J([await state(), s.value]));
    // 长稿：说完那一行要露出来
    await fill(A, Array.from({ length: 80 }, (_, i) => `第 ${i + 1} 行。`).join("\n")); await A.wait(200); await say("很长的一句话。".repeat(30)); await A.eval(() => document.getElementById("micButton").click()); await stateIs("recording"); await A.wait(400); await A.eval(() => document.getElementById("micButton").click()); await stateIs("idle"); await A.wait(400); s = await look(A); check("说了很长一句：光标那一行在屏上", s.row && s.row[0] > 40 && s.row[1] < 800, J(s.row));
    clean(A, "声"); await A.close();
  }

  if (part("密")) {
    const A = await start("secret", { encrypted: true }); let s = await look(A);
    check("加密稿开着：词库只进内存", s.mode === "rich" && (await A.eval(() => window.__xhw.ime.memoryOnly)), J(s.mode)); await spell(A, "tuoniao"); await keys(A, "Space"); s = await look(A); check("照样打得进去", s.value === "鸵鸟" && same(s), J(s.value)); await A.wait(500); await A.eval(() => window.__xhw.editor.flushLocal());
    await spell(A, "ni"); await A.eval(() => window.__xhw.lockNow()); await A.wait(700); s = await look(A); check("锁上：编辑面收掉，页上不留字，拼音不落进来", s.mode === "raw" && s.value === "" && !(await A.eval(() => document.documentElement.outerHTML.includes("鸵鸟"))), J([s.mode, s.value, await A.eval(() => { const out = []; for (const e of document.querySelectorAll("*")) if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.includes("鸵鸟"))) out.push(`${e.id || e.className || e.tagName}: ${e.textContent.slice(0, 80)}`); return out; }), s.buffer])); clean(A, "密"); await A.close();
  }

  if (part("窗")) {
    const popup = () => { let up = null; const kit = { get window() { return up; }, requestWindow: async () => { up = window.open("about:blank", "_blank", "width=500,height=300"); return up; } }; try { Object.defineProperty(window, "documentPictureInPicture", { configurable: true, get: () => kit }); } catch { /* ignore */ } };
    const A = await start("pip", { before: popup }); let s;
    await fill(A, "# 题\n第一段\n第二段"); await caret(A, "第一段"); await spell(A, "ni"); await keys(A, "Space");
    const [mini] = await Promise.all([A.ctx.waitForEvent("page"), A.page.keyboard.press("Alt+p")]); await A.wait(800);
    const inside = () => A.eval(() => { const m = window.documentPictureInPicture.window; return { value: m.document.getElementById("editor").value, box: m.document.getElementById("advInput").value, focus: m.document.activeElement?.id, rich: !!m.document.querySelector(".cm-content"), buffer: window.__xhw.ime.getState().buffer.replace(/ /g, "") }; });
    let m = await inside(); check("从所见即所得开小窗：照原文逐段，停在光标那一段", !m.rich && m.box === "第一段你" && m.focus === "advInput", J(m));
    await mini.bringToFront(); for (const k of [..."hao", "Space"]) { await mini.keyboard.press(k); await A.wait(60); } await A.wait(150); m = await inside(); check("小窗里内置输入法照常", m.value === "# 题\n第一段你好\n第二段" && m.box === "第一段你好", J(m));
    await A.eval(() => window.documentPictureInPicture.window.close()); await A.page.waitForFunction(() => document.body.classList.contains("md-editing"), null, { timeout: 6000 }); await A.wait(300); await A.eval(() => window.__xhw.focusWriting()); s = await look(A); check("收回来：又是所见即所得，字和光标都跟着", s.mode === "rich" && s.value === "# 题\n第一段你好\n第二段" && s.sel[0] === s.value.indexOf("你好") + 2, J([s.mode, s.value, s.sel]));
    await spell(A, "ma"); await keys(A, "Space"); s = await look(A); check("接着打", /^# 题\n第一段你好.\n第二段$/u.test(s.value), J(s.value)); clean(A, "窗"); await A.close();
  }
} finally { await w.close(); await server.close(); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
