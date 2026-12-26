// 在排好的式子上点、选、改（工单 keyboard 第 2 刀）的无头实测。created 2026-12-24 by Claude Code（会话 wxhw-kb2）
//   核：手机、平板、桌面三种宽，每个字点左边右边都落到那一层的那一处；每个停靠点画得不一样、都点得到；和成品一个样；拖着选、替掉、撤回，别处逐字不变；
//       手指上下滑归页面，长公式左右挪；接不了手的照原文；字体晚到、宽度变了会自己重画；第 3 刀的键面接上来能把验收题写出来。
//   用法：在仓目录里 node probe/formula-edit/formula-edit.mjs [截图目录]
import http from "node:http";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeChecker } from "../../test/e2e-sync/harness.mjs";
import { act, formulas, random } from "../../test/formula-random.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url)), OUT = join(ROOT, "tmp", "formula-edit"), SHOTS = process.argv[2] ?? null;
const playwright = createRequire(new URL("../../../20260524 WeebPaint/package.json", import.meta.url))("playwright");
const { check, failed } = makeChecker();
await mkdir(OUT, { recursive: true });
execFileSync(join(ROOT, "tools/esbuild/esbuild"), [join(ROOT, "probe/formula-edit/page.ts"), "--bundle", "--format=esm", "--target=es2020", "--log-level=warning", `--outfile=${join(OUT, "page.mjs")}`], { cwd: ROOT, stdio: "inherit" });

const HTML = `<!doctype html><html data-theme="day"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/vendor/katex/katex.min.css">
<style>html, body { height: auto; overflow: auto; } #paper { font: 18px/1.9 var(--font-editor), serif; padding: 20px 16px; white-space: pre-wrap; background: var(--bg); min-height: 100vh; box-sizing: border-box; } .long #paper { padding-bottom: 1200px; }</style>
<main id="paper" class="md-page"></main><script src="/vendor/katex/katex.min.js"></script><script type="module" src="/tmp/formula-edit/page.mjs"></script></html>`;
const MIME = { ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".woff2": "font/woff2" };
let slowFonts = 0;
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  try {
    if (path === "/") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(HTML); return; }
    const body = await readFile(join(ROOT, path));
    if (path.endsWith(".woff2") && slowFonts) await new Promise((r) => setTimeout(r, slowFonts));
    res.writeHead(200, { "content-type": MIME[extname(path)] ?? "application/octet-stream" }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_ = `http://127.0.0.1:${server.address().port}/`;

// ── 验收题 ──
const EXAM = "[J_m^a,J_n^b]=if^{ab}{}_cJ_{m+n}^c+\\frac{k}{2}m\\delta^{ab}\\delta_{m+n,0}";
/** 画出来的先后（下标在上标前，分母在分子前）：这个字、它在原文第几个字起、占几个字。手写的，不从编辑面来。 */
const GLYPHS = [["[", 0], ["J", 1], ["m", 3], ["a", 5], [",", 6], ["J", 7], ["n", 9], ["b", 11], ["]", 12], ["=", 13], ["i", 14], ["f", 15], ["a", 18], ["b", 19], ["c", 24], ["J", 25], ["m", 28], ["+", 29], ["n", 30], ["c", 33], ["+", 34],
  ["2", 44], ["k", 41], ["m", 46], ["δ", 47, 6], ["a", 55], ["b", 56], ["δ", 58, 6], ["m", 66], ["+", 67], ["n", 68], [",", 69], ["0", 70]].map(([char, from, size = 1]) => ({ char, from, to: from + size }));
const DOC = `设流代数\n$$${EXAM}$$\n其中 k 是能级。`;

const browser = await playwright.chromium.launch();
async function device(name, options) {
  const page = await (await browser.newContext(options)).newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL_);
  await page.waitForFunction(() => !!window.kb);
  const kb = (fn, ...args) => page.evaluate(([n, a]) => window.kb[n](...a), [fn, args]);
  const dev = { name, page, errors, kb, look: () => kb("look"), press: (...a) => kb("press", ...a), wait: (ms) => page.waitForTimeout(ms), shot: async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-${n}.png`), clip: { x: 0, y: 0, width: options.viewport.width, height: Math.min(options.viewport.height, 260) } }); } };
  await kb("open", DOC); await page.evaluate(() => document.fonts.ready); await dev.wait(80);
  return dev;
}
const type = (tex) => ({ type: "insert", tex }), at = (c) => `${c.row}/${c.at}`;
/** 换掉原文里第 i 个字。 */
const swap = (text, from, to, by) => text.slice(0, from) + by + text.slice(to);

const SIZES = [
  ["phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }],
  ["tablet", { viewport: { width: 744, height: 1133 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }],
  ["desktop", { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }],
];

try {
  for (const [name, options] of SIZES) {
    const d = await device(name, options), tag = (s) => `${name} · ${s}`, touch = !!options.hasTouch;
    const tap = (x, y) => (touch ? d.page.touchscreen.tap(x, y) : d.page.mouse.click(x, y));

    // ── 每个字点得准 ──
    let wrong = [], glyphs = await d.kb("chars");
    check(tag("画出来的字和手写的那张表一样"), glyphs.map((g) => g.char).join("") === GLYPHS.map((g) => g.char).join(""), glyphs.map((g) => g.char).join(""));
    for (let i = 0; i < GLYPHS.length; i++) for (const right of [false, true]) {
      const want = GLYPHS[i], row = await d.kb("rowOf", want.from, want.to);
      await d.press({ type: "place", caret: { row: 0, at: 0 } }); await d.page.evaluate((n) => { const e = document.querySelector(".formula-field"), g = window.kb.chars()[n], r = e.getBoundingClientRect(); if (g.l < r.left + 8 || g.r > r.right - 8) e.scrollLeft += (g.l + g.r) / 2 - (r.left + r.right) / 2; }, i);
      const g = (await d.kb("chars"))[i];
      await tap(g.l + (g.r - g.l) * (right ? 0.75 : 0.25), (g.t + g.b) / 2);
      const { caret } = await d.look();
      if (at(caret) !== `${row}/${right ? want.to : want.from}`) wrong.push(`${want.char}@${want.from} ${right ? "右" : "左"} → ${at(caret)}，该是 ${row}/${right ? want.to : want.from}`);
    }
    check(tag(`${GLYPHS.length} 个字，点左边、点右边都落在那一层的那一处`), !wrong.length, wrong.join("；"));

    // ── 每个停靠点画得不一样，也都点得到 ──
    const stops = await d.kb("stops"), seen = new Map(), twins = [];
    for (const c of stops) {
      await d.press({ type: "place", caret: c });
      const s = await d.look(), key = [s.bar.x + s.scroll, s.bar.y, s.bar.h, s.row?.w ?? 0].map((v) => Math.round(v * 2) / 2).join();
      if (seen.has(key)) twins.push(`${seen.get(key)} = ${at(c)}`); else seen.set(key, at(c));
      if (s.bar.h < 6 || s.hidden) twins.push(`看不见 ${at(c)}`);
    }
    check(tag(`${stops.length} 个停靠点，光标没有两处画得一样`), !twins.length, twins.join("；"));
    const hits = await d.kb("sweep"), missed = stops.map(at).filter((k) => !hits[k]), small = stops.map(at).filter((k) => hits[k] && hits[k] < 20);
    check(tag("每个停靠点都有地方点得到"), !missed.length && !small.length, `点不到 ${missed.join(" ")}；太小 ${small.map((k) => `${k}:${hits[k]}`).join(" ")}`);
    check(tag("点遍了，原文没动"), (await d.kb("text")) === DOC);

    // ── 改一个指标 ──
    await d.kb("open", DOC, 0, { row: 3, at: 4 }); await d.shot("1-caret-in-subscript");
    await d.press({ type: "backspace" }); let s = await d.look();
    check(tag("删掉唯一的下标：空位看得见，稿子里留着空的花括号"), s.holes === 1 && s.text === DOC.replace("J_m^a", "J_{}^a"), JSON.stringify(s)); await d.shot("2-hole");
    await d.press(type("p")); s = await d.look();
    check(tag("填上：只有那一个字变了"), s.text === swap(DOC, DOC.indexOf("J_m") + 2, DOC.indexOf("J_m") + 3, "p"), s.text);
    await d.kb("undo"); await d.kb("undo"); check(tag("撤回两次：逐字回到原样"), (await d.kb("text")) === DOC && !(await d.kb("undo")));
    await d.kb("redo"); await d.kb("redo"); check(tag("再做回来"), (await d.kb("text")).includes("[J_p^a,"));

    // ── 拖着选，替掉 ──
    await d.kb("open", DOC, 0, "start"); await d.page.evaluate((n) => { const e = document.querySelector(".formula-field"), g = window.kb.chars()[n]; e.scrollLeft += g.l - e.getBoundingClientRect().left - 60; }, 15);
    glyphs = await d.kb("chars"); const J = glyphs[15], c = glyphs[19], from = [J.l + (J.r - J.l) * 0.2, (J.t + J.b) / 2], to = [c.r + 1, (J.t + J.b) / 2];
    if (!touch) { await d.page.mouse.move(...from); await d.page.mouse.down(); await d.page.mouse.move((from[0] + to[0]) / 2, from[1], { steps: 4 }); await d.page.mouse.move(...to, { steps: 4 }); await d.page.mouse.up(); }
    else { await tap(...from); await swipe(d, from, to); }
    s = await d.look(); check(tag("拖过一整个带标的字：选中的是整项"), s.picked === "J_{m+n}^c" && s.marks.length === 1 && s.hidden, JSON.stringify(s)); await d.shot("3-picked");
    await d.press(type("K")); s = await d.look(); check(tag("替掉：别处不动"), s.text === DOC.replace("J_{m+n}^c", "K"), s.text);
    await d.kb("undo"); s = await d.look(); check(tag("撤回：选区也回来"), s.text === DOC && s.picked === "J_{m+n}^c");
    check(tag("没有报错"), !d.errors.length, d.errors.join(" | "));
    await d.page.context().close();
  }

  // ── 手指 ──
  {
    const d = await device("phone", SIZES[0][1]), tag = (s) => `手指 · ${s}`;
    await d.kb("open", `长的\n$$${EXAM}=${EXAM}$$\n后面`); let s = await d.look(); check(tag("公式比屏宽：自己横着滚，页面不撑宽"), s.el.x >= 0 && s.el.x + s.el.w <= 390 && (await d.page.evaluate(() => document.documentElement.scrollWidth)) <= 390 && (await d.page.evaluate(() => { const e = document.querySelector(".formula-field"); return e.scrollWidth > e.clientWidth; })), JSON.stringify(s.el));
    check(tag("打开时光标在末尾：已经滚到看得见"), s.bar.x > s.el.x && s.bar.x < s.el.x + s.el.w, JSON.stringify(s));
    const y = s.el.y + s.el.h / 2, before = s;
    await swipe(d, [60, y], [260, y]); s = await d.look(); check(tag("离光标远的地方左右拖：挪着看，光标和选区不动"), s.scroll < before.scroll - 100 && at(s.caret) === at(before.caret) && !s.picked, `${before.scroll} → ${s.scroll}`);
    await d.press({ type: "move", dir: "left" }); s = await d.look(); check(tag("一动光标，又滚回看得见的地方"), s.bar.x > s.el.x && s.bar.x < s.el.x + s.el.w);
    await d.page.evaluate(() => document.body.classList.add("long")); const was = await d.look();
    await swipe(d, [200, y + 6], [205, y - 90], true); await d.wait(200);
    const top = await d.page.evaluate(() => scrollY); s = await d.look(); check(tag("在公式上上下滑：滚的是页面，光标不动"), top > 30 && at(s.caret) === at(was.caret) && !s.picked, `scrollY ${top}`);
    await d.page.context().close();
  }

  // ── 四种定界符、夹在字里、和成品一个样 ──
  {
    const d = await device("desktop", SIZES[2][1]), tag = (s) => `写法 · ${s}`;
    for (const [name, a, b] of [["$…$", "设 $", "$ 为流"], ["\\(…\\)", "设 \\( ", " \\) 为流"], ["$$…$$", "> 设\n> $$\n> ", "\n> $$\n> 为流"], ["\\[…\\]", "- 设\n  \\[\n  ", "\n  \\]\n- 为流"]]) {
      const text = a + "J_m^a+\\mathbf{T}\\text{ 陌生 }x" + b; await d.kb("open", text, 0, "start");
      const all = (await d.kb("stops")).length;
      for (let i = 0; i < all; i++) await d.press({ type: "move", dir: "right" });
      await d.press({ type: "leave" }); const kept = await d.kb("text");
      await d.kb("open", text); const m = (await d.kb("chars"))[1]; await d.page.mouse.click(m.l + (m.r - m.l) * 0.75, (m.t + m.b) / 2); await d.press({ type: "backspace" }, type("n"));
      check(tag(`${name}：走一遍出来一个字不变；点下标改掉，只有它变`), kept === text && (await d.kb("text")) === text.replace("J_m", "J_n"), await d.kb("text"));
    }
    for (const bad of ["前 $\\foo{a}+J_m$ 后", "前 $x^a^b$ 后", "前 $a % b$ 后", "前 $\\quad_m$ 后"]) check(tag(`接不了手，照原文摆着：${bad}`), !(await d.kb("open", bad)) && (await d.page.locator("#paper").textContent()) === bad && !(await d.page.locator(".formula-field").count()));
    await d.kb("open", "前 $x$ 后"); const did = await d.press(type("\\foo"), type("a$b"), type("`"), type("\\quad"), { type: "script", which: "sub" });
    let s = await d.look(); check(tag("粘进来画不出的、写不进稿子的：那一下不做"), did[0] === "refused" && did[1] === "refused" && s.text.startsWith("前 $x") && s.text.endsWith("$ 后"), JSON.stringify([did, s]));
    await d.kb("open", "前 $x$ 后"); await d.press({ type: "backspace" }); s = await d.look(); const empty = s.text; await d.press(type("y")); check(tag("删空：定界符不留在稿子里，方框等着；再写字还是原来的定界符"), empty === "前  后" && s.holes === 1 && (await d.kb("text")) === "前 $y$ 后", empty);

    const MANY = ["\\int_{-\\infty}^{\\infty}e^{-x^2}\\,dx=\\sqrt{\\pi}", "\\sum_{n=1}^\\infty\\frac{1}{n^2}=\\frac{\\pi^2}{6}", "\\left(\\frac{a}{b}\\right)^2\\hat{x}\\sqrt[3]{y+1}", "f'^2+\\overline{AB}\\begin{pmatrix}1&0\\\\0&1\\end{pmatrix}\\binom{n}{k}", EXAM];
    for (const display of [true, false]) for (const tex of MANY) {
      const text = display ? `$$${tex}$$` : `前面的字 $${tex}$ 后面的字`;
      const shape = async () => { await d.page.evaluate(() => document.fonts.ready); await d.wait(60); return d.kb("chars"); };
      await d.page.setViewportSize({ width: display ? 1280 : 330, height: 800 });   // 行内的摆窄一点，让它折行
      await d.kb("plain", text); const plain = await shape(); await d.kb("open", text, 0, "start"); const mine = await shape();
      const off = Math.max(...plain.map((g, i) => Math.max(Math.abs(mine[i].l - g.l), Math.abs(mine[i].t - g.t))));
      check(tag(`${display ? "独立" : "行内"}，打开编辑以后每个字都在成品原来的地方：${tex.slice(0, 28)}`), mine.length === plain.length && off < 0.6, `off ${off.toFixed(2)}`);
      const stops = await d.kb("stops"), hits = await d.kb("sweep"), missed = stops.map(at).filter((k) => !hits[k]);
      check(tag(`  每个停靠点都点得到`), !missed.length, missed.join(" "));
      await d.kb("open", text, 0, stops[Math.floor(stops.length / 2)]); await d.shot(`tex-${display ? "d" : "i"}${MANY.indexOf(tex)}`);
    }
    await d.page.setViewportSize(SIZES[2][1].viewport); await d.kb("open", `$$${EXAM}$$`, 0, { row: 28, at: 29 }); await d.page.evaluate(() => { document.documentElement.dataset.theme = "night"; }); await d.shot("night");
    check(tag("没有报错"), !d.errors.length, d.errors.join(" | "));
    await d.page.context().close();
  }

  // ── 接上第 3 刀的键面 ──
  //   从一个方框开始，把验收题一个键一个键按进去；再点回加号，改成减号。
  const KEYS = "[ ]|上档|J|下标|m|退出一层|上标|a|退出一层|,|上档|J|下标|n|退出一层|上标|b|退出一层|→|=|i|f|上标|a|b|退出一层|另列下标|c|退出一层|上档|J|下标|m|+|n|退出一层|上标|c|退出一层|+|分数|k|↓|2|退出一层|m|希腊|δ|上标|a|b|退出一层|希腊|δ|下标|m|+|n|,|0|退出一层".split("|");
  const FULL = { "→": "右移（按住连走）", "↓": "下移（按住连走）", 退: "退格（按住连删）" };
  for (const [name, options] of [SIZES[0], SIZES[2]]) {
    const d = await device(name, options), tag = (s) => `${name} · 键面 · ${s}`, touch = !!options.hasTouch, tap = (x, y) => (touch ? d.page.touchscreen.tap(x, y) : d.page.mouse.click(x, y));
    const key = async (k) => tap(...(await d.kb("keyAt", FULL[k] ?? k)));
    await d.kb("open", "设\n$$\nx\n$$\n后面"); await d.kb("keys");
    await key("退"); for (const k of KEYS) await key(k);
    let s = await d.look(); check(tag("验收题从空位按出来，写进稿子里逐字相同"), s.text === `设\n$$\n${EXAM}\n$$\n后面`, s.text);
    await d.press({ type: "place", caret: { row: 0, at: 0 } }); await d.page.evaluate((n) => { const e = document.querySelector(".formula-field"), g = window.kb.chars()[n]; e.scrollLeft += g.l - e.getBoundingClientRect().left - 60; }, 17);
    const g = (await d.kb("chars"))[17]; await tap(g.l + (g.r - g.l) * 0.75, (g.t + g.b) / 2); await key("退"); await key("−"); s = await d.look();
    check(tag("点到第三个 J 下标的加号后面，退格、按减号：只有它变"), s.text.includes(EXAM.replace("J_{m+n}", "J_{m-n}")) && at(s.caret) === "28/30", s.text);
    await key("撤销"); await key("撤销"); check(tag("键面上的撤销"), (await d.kb("text")).includes(EXAM)); if (SHOTS) await d.page.screenshot({ path: join(SHOTS, `${name}-keys.png`) });
    check(tag("没有报错"), !d.errors.length, d.errors.join(" | "));
    await d.page.context().close();
  }

  // ── 随机公式 ──
  {
    const d = await device("desktop", SIZES[2][1]), tag = (s) => `随机 · ${s}`, rnd = random(31), bad = [], astray = [];
    let walked = 0, left = 0;
    for (const f of formulas(150, 32)) {
      const tex = f.trim(), text = `甲\n\n$$${tex}$$\n\n乙`, r = await d.kb("walk", text);
      if (!r) { left++; continue; }
      walked++;
      if (r.length) bad.push(`${tex} ← ${r.slice(0, 3).join(" ")}`);
      for (let k = 0; k < 10; k++) {
        const a = act(rnd, await d.look()); if (a.type === "leave") break;
        await d.press(a);
        const s = await d.look();
        if (!s.text.startsWith("甲\n\n") || !s.text.endsWith("\n\n乙") || (s.clean.trim() && s.text !== `甲\n\n$$${s.clean.trim()}$$\n\n乙`) || !(s.bar.h > 4 || s.hidden)) { astray.push(`${tex} · ${JSON.stringify(a)} → ${s.text}`); break; }
      }
    }
    check(tag(`${walked} 条走遍每个停靠点（${left} 条接不了手）：每按一下都看得出光标动了`), walked > 100 && !bad.length, `${bad.length} 条：\n${bad.slice(0, 12).join("\n")}`);
    check(tag("随机动作：稿子里一直正是那条公式，前后的字不动"), !astray.length && !d.errors.length, [...astray.slice(0, 4), ...d.errors.slice(0, 3)].join("\n"));
    await d.page.context().close();
  }

  // ── 宽度变了、字体晚到 ──
  {
    const d = await device("desktop", SIZES[2][1]), tag = (s) => `重画 · ${s}`, inline = `前面的字 $${EXAM}$ 后面的字`;
    await d.kb("open", inline, 0, { row: 0, at: 47 }); const wide = await d.look(); await d.page.setViewportSize({ width: 300, height: 800 }); await d.wait(120);
    const narrow = await d.look(); await d.kb("refresh"); const again = await d.look();
    check(tag("窗口变窄，行内公式折成几行：光标自己跟过去"), narrow.bar.y > wide.bar.y + 10 && Math.abs(narrow.bar.x - again.bar.x) < 0.6 && Math.abs(narrow.bar.y - again.bar.y) < 0.6, JSON.stringify([wide.bar, narrow.bar, again.bar]));
    const g = (await d.kb("chars"))[24]; await d.page.mouse.click(g.l + (g.r - g.l) * 0.25, (g.t + g.b) / 2); check(tag("折到第二行的字照样点得准"), at((await d.look()).caret) === "0/47", at((await d.look()).caret)); await d.shot("wrapped");
    await d.page.context().close();
    slowFonts = 700; const page = await (await browser.newContext(SIZES[2][1])).newPage(); await page.goto(URL_); await page.waitForFunction(() => !!window.kb);
    await page.evaluate((t) => window.kb.open(t), DOC); const early = await page.evaluate(() => window.kb.look().bar); await page.waitForTimeout(1800); const late = await page.evaluate(() => window.kb.look().bar); await page.evaluate(() => window.kb.refresh()); const settled = await page.evaluate(() => window.kb.look().bar);
    slowFonts = 0; check(tag("字体晚到：装好以后自己量一遍"), Math.abs(late.x - early.x) > 1 && Math.abs(late.x - settled.x) < 0.6 && Math.abs(late.y - settled.y) < 0.6, JSON.stringify([early, late, settled]));
  }
} finally { await browser.close(); server.close(); }
console.log(failed() ? `\n${failed()} 条没过` : "\n全过");
process.exit(failed() ? 1 : 0);

/** 一根手指从 a 划到 b：真的触摸事件，滚不滚由浏览器自己决定。 */
async function swipe(d, a, b, slow = false) {
  const steps = slow ? 12 : 8, cdp = await d.page.context().newCDPSession(d.page);
  const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [{ x: a[0], y: a[1] }]);
  for (let i = 1; i <= steps; i++) { await send("touchMove", [{ x: a[0] + (b[0] - a[0]) * i / steps, y: a[1] + (b[1] - a[1]) * i / steps }]); if (slow) await d.wait(16); }
  await send("touchEnd", []);
  await d.wait(40);
}
