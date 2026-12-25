// Markdown 页的四个键（工单 markdown-paper 第 3 刀）的无头实测：回车、退格、Tab、Shift+Tab。created 2026-12-25 by Claude Code（会话 wxhw-paper3）
//   每一段在所见即所得和原文里各走一遍：从空稿把样稿打出来（字节一样）、每个键每一条各一例、撤销一次一步、程序补的空白、经 Field 发的缩进和退一级。
//   规则本身的单测在 test/markdown-indent.test.mjs。用法：在仓目录里 node probe/md-indent/md-indent.mjs [截图目录]
const ROOT = process.cwd(), SHOTS = process.argv[2] || null;
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer(), w = await createWorld(), J = JSON.stringify;
const SAMPLE = `- 一个问题
    我怀疑等式右边第二项的下标有误，先把这个疑问完整地写在这里。
    - 直接展开
        设 $J_m^a$ 为流的模式。
    - 换个次序
        先保留原式。
    小结
另起一件事`;

async function start(tag, { rich, kind = "md", ime = false }) {
  const D = await w.device(tag, { ime, mdSource: !rich });
  await D.boot(server.url);
  if (ime) await D.page.waitForFunction(() => window.__xhw.ime.initialized && !window.__xhw.ime.initializeError, null, { timeout: 30000 });
  await D.eval((k) => window.__xhw.newDraft({ kind: k }), kind); await D.wait(400);
  if (rich && kind === "md") await D.page.waitForFunction(() => document.body.classList.contains("md-editing"), null, { timeout: 8000 });
  await D.eval(() => window.__xhw.focusWriting()); await D.wait(150);
  return D;
}
const look = (D) => D.eval(() => { const e = document.getElementById("editor"), cm = document.querySelector("#markdownPage .cm-content"), a = document.activeElement; return { value: e.value, sel: [e.selectionStart, e.selectionEnd], dir: e.selectionDirection, writing: a === e || !!cm?.contains(a) }; });
const keys = async (D, ...list) => { for (const k of list) { await D.page.keyboard.press(k); await D.wait(15); } await D.wait(60); };
const type = async (D, text) => { await D.page.keyboard.type(text, { delay: 3 }); await D.wait(50); };
/** 「|」= 光标，两个 = 选中的一段。 */
const read = (s) => { const [a, b, c] = s.split("|"); return c === undefined ? [a + b, a.length, a.length] : [a + b + c, a.length, a.length + b.length]; };
const draw = ({ value: v, sel: [s, e] }) => (s === e ? `${v.slice(0, s)}|${v.slice(s)}` : `${v.slice(0, s)}|${v.slice(s, e)}|${v.slice(e)}`);
const fill = async (D, marked, dir = "forward") => { await D.eval(([v, s, t, d]) => { const e = document.getElementById("editor"); for (const x of ["", v]) { e.setRangeText(x, 0, e.value.length, "end"); e.dispatchEvent(new Event("input", { bubbles: true })); }   /* 先清空：不然新旧两份只差几格时，算成在别处改了字 */ e.setSelectionRange(s, t, d); window.__xhw.focusWriting(); }, [...read(marked), dir]); await D.wait(60); };
const clean = (D, name) => check(`${name}：没有页面报错`, D.errors.length === 0, D.errors.join(" / "));

const CASES = [
  ["回车照抄前导空白", "        先保留原式。|", ["Enter"], "        先保留原式。\n        |"], ["Shift+回车一样", "    甲|", ["Shift+Enter"], "    甲\n    |"],
  ["回车不续记号", "    - 甲|", ["Enter"], "    - 甲\n    |"], ["围栏里回车一样", "```\n  a|\n```", ["Enter"], "```\n  a\n  |\n```"], ["光标在空白中间：只抄左边的", "  |  甲", ["Enter"], "  \n  |  甲"],
  ["退格：第 8 列到第 4 列", "        |甲", ["Backspace"], "    |甲"], ["退格：第 6 列到第 4 列", "      |甲", ["Backspace"], "    |甲"], ["退格：第 3 列到行首", "   |甲", ["Backspace"], "|甲"], ["退格：前面有字，一次一个", "    甲乙|", ["Backspace"], "    甲|"], ["退格：行首并到上一行", "甲\n|乙", ["Backspace"], "甲|乙"], ["退格：选中的删掉", "甲|乙丙|丁", ["Backspace"], "甲|丁"],
  ["Tab：到下一个 4 的倍数", "  |甲", ["Tab"], "    |甲"], ["Tab：汉字占两列", "甲|", ["Tab"], "甲  |"], ["Tab：空行一次一级，不看上面", "        甲\n|", ["Tab"], "        甲\n    |"], ["Tab：再进一级", "    甲\n    |", ["Tab"], "    甲\n        |"],
  ["Tab：几行各进一级", "一|甲\n\n  乙|", ["Tab"], "    一|甲\n\n    乙|"], ["Tab：正好一整行", "|甲|", ["Tab"], "|    甲|"], ["Tab：一行里选了一截", "ab|cd|e", ["Tab"], "ab  |e"],
  ["Shift+Tab：不看光标在哪", "        甲|乙", ["Shift+Tab"], "    甲|乙"], ["Shift+Tab：几行；没选中的下属不动", "    |甲\n      乙|\n        丙", ["Shift+Tab"], "|甲\n    乙|\n        丙"], ["Shift+Tab：没有可退的，焦点也不走", "甲|", ["Shift+Tab"], "甲|"],
  ["补出来的空白，再回车就删掉", "    甲|", ["Enter", "Enter"], "    甲\n\n    |"], ["补出来的空白，光标走开不动字", "    甲|", ["Enter", "ArrowUp", "Home"], null], ["走开、在别处打了字才删", "    甲|", ["Enter", "ArrowUp", "End", "x"], "    甲x|\n"], ["自己打的空白不删", "    |", ["Enter"], "    \n    |"],
];
try {
  for (const rich of [true, false]) {
    const name = rich ? "所见即所得" : "原文", D = await start(rich ? "rich" : "raw", { rich }); let s;
    await type(D, "- 一个问题"); await keys(D, "Enter", "Tab"); await type(D, "我怀疑等式右边第二项的下标有误，先把这个疑问完整地写在这里。"); await keys(D, "Enter"); await type(D, "- 直接展开"); await keys(D, "Enter", "Tab"); await type(D, "设 $J_m^a$ 为流的模式。");
    await keys(D, "Enter", "Backspace"); await type(D, "- 换个次序"); await keys(D, "Enter", "Tab"); await type(D, "先保留原式。"); await keys(D, "Enter", "Backspace"); await type(D, "小结"); await keys(D, "Enter", "Backspace"); await type(D, "另起一件事"); s = await look(D);
    check(`${name}：从空稿把样稿打出来，字节一样`, s.value === SAMPLE && s.sel[0] === SAMPLE.length, J(s.value)); if (SHOTS) await D.page.screenshot({ path: `${SHOTS}/indent-${rich ? "rich" : "raw"}.png`, caret: "initial" });
    for (let i = 0; i < 300 && (await look(D)).value; i++) await keys(D, "Control+z"); const empty = (await look(D)).value; for (let i = 0; i < 300 && (await look(D)).value !== SAMPLE; i++) await keys(D, "Control+Shift+Z"); check(`${name}：一路撤销到空稿，再一路重做回来`, empty === "" && (await look(D)).value === SAMPLE, J([empty, (await look(D)).value]));
    for (const [what, from, list, want] of CASES) {
      await fill(D, from); await keys(D, ...list); s = await look(D);
      check(`${name}：${what}`, s.writing && (want === null ? s.value === "    甲\n    " : draw(s) === want), J(draw(s)));
    }
    await fill(D, "    甲|\n乙|", "backward"); await keys(D, "Tab"); s = await look(D); check(`${name}：倒着选的，方向不变`, s.dir === "backward" && draw(s) === "        甲|\n    乙|", J([s.dir, draw(s)]));
    for (const [what, from, k] of [["回车", "    甲|", "Enter"], ["Tab", "甲\n|", "Tab"], ["Shift+Tab", "    甲\n    乙|", "Shift+Tab"], ["退格", "        |甲", "Backspace"]]) {
      await fill(D, from); const before = read(from)[0]; await D.page.keyboard.press(k); const once = (await look(D)).value; await D.page.keyboard.press(k); const twice = (await look(D)).value; await keys(D, "Control+z"); const back = (await look(D)).value;
      if (twice !== once) await keys(D, "Control+z"); check(`${name}：${what}连按两下，撤销一次退一步`, back === (twice === once ? before : once) && (await look(D)).value === before, J([before, once, twice, back, (await look(D)).value]));
    }
    await fill(D, "    甲|"); await D.page.keyboard.press("Enter"); await D.page.keyboard.type("bc"); await keys(D, "Control+z"); check(`${name}：回车之后马上打字，撤销先退字、不连着回车一起退`, /^    甲\n    b?$/.test((await look(D)).value), J((await look(D)).value));
    // 软键盘、以后的键面走的那条路
    const soft = async (...list) => { for (const k of list) await D.eval((x) => window.__xhw.pressKey(x), k); await D.wait(120); };
    for (const [what, from, list] of [["回车", "    甲|", ["Enter"]], ["两次回车", "    甲|", ["Enter", "Enter"]], ["退格", "      |甲", ["Backspace"]], ["缩进", "        甲\n|", ["Tab"]], ["选了几行缩进", "|甲\n乙|", ["Tab"]], ["退一级", "        甲|", ["Shift+Tab"]]]) {
      await fill(D, from); await keys(D, ...list); const hard = draw(await look(D)); await fill(D, from); await soft(...list); s = await look(D); check(`${name}：经 Field 发和实体键一样：${what}`, draw(s) === hard && hard !== from, J([hard, draw(s)]));
    }
    clean(D, name); await D.close();
  }
  { // 组着字：几个键归输入法
    for (const rich of [true, false]) { const name = rich ? "所见即所得" : "原文", D = await start("ime" + rich, { rich, ime: true }); await fill(D, "    甲|"); for (const k of "nihao") { await D.page.keyboard.press(k); await D.wait(50); } await keys(D, "Tab", "Shift+Tab"); let s = await look(D), buffer = await D.eval(() => window.__xhw.ime.getState().buffer.replace(/ /g, "")); check(`${name}：组着字按 Tab：稿子、拼音、焦点都不动`, s.value === "    甲" && buffer === "nihao" && s.writing, J([s, buffer]));
      await keys(D, "Backspace"); await D.wait(100); buffer = await D.eval(() => window.__xhw.ime.getState().buffer.replace(/ /g, "")); check(`${name}：组着字按退格：删拼音`, buffer === "niha" && (await look(D)).value === "    甲", J(buffer)); await keys(D, "Space"); await D.wait(150); await keys(D, "Enter", "ArrowUp", "End"); for (const k of "de") { await D.page.keyboard.press(k); await D.wait(50); } await keys(D, "Space"); await D.wait(150); s = await look(D); check(`${name}：内置输入法上屏也算在别处打字：补的空白删掉`, /^ {4}甲\p{sc=Han}+的\n$/u.test(s.value), J(s.value)); clean(D, name); await D.close(); }
  }
  { // 不归它的地方
    const T = await start("txt", { rich: false, kind: "txt" }); await fill(T, "    甲|"); await keys(T, "Enter"); let s = await look(T); check("纯文本：回车不带空白", s.value === "    甲\n", J(s.value)); await fill(T, "        |甲"); await keys(T, "Backspace"); check("纯文本：退格一次一个", (await look(T)).value === "       甲", J((await look(T)).value)); const was = (await look(T)).value; await keys(T, "Tab"); s = await look(T); check("纯文本：Tab 照旧挪焦点，不写字", s.value === was && !s.writing, J(s)); clean(T, "纯文本"); await T.close();
    const F = await start("formula", { rich: true }); await F.eval(() => window.__xhw.formula.enable(true)); await fill(F, "甲 $x^2$ 乙|"); await F.wait(1200); const at = await F.eval(() => { const m = document.querySelector("#markdownPage .md-math"); if (!m) return null; const r = m.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await F.page.mouse.click(...at); await F.wait(300); const open = await F.eval(() => !document.querySelector("#markdownPage .cm-content").isSameNode(document.activeElement)); await F.eval(() => window.__xhw.pressKey("Tab")); await F.wait(120); await keys(F, "Tab"); s = await look(F); check("公式开着：缩进不动稿子", open && s.value === "甲 $x^2$ 乙", J([open, s.value])); clean(F, "公式"); await F.close();
  }
} finally { await w.close(); await server.close(); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
