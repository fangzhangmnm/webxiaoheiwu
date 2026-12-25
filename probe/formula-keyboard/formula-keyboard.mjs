// 公式键盘的键面（工单 keyboard.md 第 3 刀）的无头实测。created 2026-12-24 by Claude Code（会话 wxhw-kb3）
//   核：触屏点按、鼠标、实体键盘各写一遍验收题，输出和光标一样；两指交叠、按住修饰键、拖出、换面后松手、没抬手就收键盘，不掉字不重字不乱序；
//       字母表的拨、点开、滚轮；应用、语音、输入法的键不抢；几种屏上键不重叠、不溢出，换面时别的键不动。
//   用法：在仓目录里 node probe/formula-keyboard/formula-keyboard.mjs [截图目录]。只有 Chromium：iOS 的原生手势这里测不到。
import { createRequire } from "node:module";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("../..", import.meta.url)), SHOTS = process.argv[2] ?? null;
const { chromium } = createRequire(new URL("../../../20260524 WeebPaint/package.json", import.meta.url))("playwright");
const bundle = execFileSync(join(ROOT, "tools/esbuild/esbuild"), [join(ROOT, "probe/formula-keyboard/host.ts"), "--bundle", "--format=esm", "--target=es2020", "--log-level=warning"], { cwd: ROOT });
const page0 = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/vendor/katex/katex.min.css">
<style>body{margin:0;overflow:hidden}#paper{position:fixed;inset:20px 0 auto;font-size:18px}#dock{position:fixed;left:0;right:0;bottom:0}</style><body>${await readFile(join(ROOT, "assets/icons.svg"), "utf8").then((x) => x.slice(x.indexOf("<svg")))}<div id="paper"></div><div id="dock"></div><script src="/vendor/katex/katex.min.js"></script><script type="module" src="/host.mjs"></script></body></html>`;
const MIME = { ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2" };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const [type, body] = p === "/" ? ["text/html", page0] : p === "/host.mjs" ? ["text/javascript", bundle] : [MIME[extname(p)] ?? "application/octet-stream", await readFile(join(ROOT, p)).catch(() => null)];
  res.writeHead(body ? 200 : 404, { "content-type": type }); res.end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch();
let failed = 0, count = 0;
const check = (name, ok, detail = "") => { count++; if (!ok) failed++; console.log(ok ? "  ok " : "  FAIL", name, ok ? "" : JSON.stringify(detail)); };

async function device(w, h, touch, lang = "zh") {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), points = new Map();
  page.on("pageerror", (e) => check("没有报错", false, e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.location().url)) check("没有报错", false, m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.probe);
  if (lang !== "zh") { await Promise.all([page.waitForEvent("load"), page.evaluate((l) => window.probe.setLang(l), lang)]); await page.waitForFunction(() => window.probe); }
  await page.evaluate(() => Promise.all(["KaTeX_Math", "KaTeX_Main", "KaTeX_AMS", "KaTeX_Caligraphic", "KaTeX_Fraktur"].map((f) => document.fonts.load(`20px ${f}`))));
  const D = {
    page, look: () => page.evaluate(() => window.probe.look()), wait: (ms) => page.waitForTimeout(ms),
    start: (tex = "") => page.evaluate((x) => window.probe.start(x), tex),
    /** 键的中心。按 aria-label 找露着的那一个。 */
    at: async (label) => {
      const box = await page.evaluate((l) => { const n = [...document.querySelectorAll(".fk-key")].find((x) => x.getAttribute("aria-label")?.split(" · ")[0] === l && x.getClientRects().length); if (!n) return null; const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, label);
      if (!box) throw new Error("no key: " + label);
      return box;
    },
    // CDP 里 touchEnd 写的是抬起来的那几根
    down: async (id, label) => { const p = { id, ...await D.at(label) }; points.set(id, p); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [p] }); },
    slide: async (id, dx, dy) => { const p = points.get(id); p.x += dx; p.y += dy; await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p] }); },
    up: async (id) => { const p = points.get(id); points.delete(id); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [p] }); },
    tap: async (label) => { if (!touch) { const p = await D.at(label); await page.mouse.click(p.x, p.y); return; } await D.down(9, label); await D.up(9); },
    taps: async (list) => { for (const k of list.trim().split(/\s+/)) await D.tap(SAME[k] ?? k); },
    shot: async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); },
    close: () => ctx.close(),
  };
  return D;
}
/** 写在键单子里的名字 → 读屏的名字。 */
const SAME = { 方括号: "[ ]", 括号: "( )", 根号: "根号", "⇧": "上档", 出: "退出一层", "-": "−", 退: "退格（按住连删）", "←": "左移（按住连走）", "→": "右移（按住连走）", "↑": "上移（按住连走）", "↓": "下移（按住连走）" };
const GOAL = "[J_m^a,J_n^b]=if^{ab}{}_cJ_{m+n}^c+\\frac{k}{2}m\\delta^{ab}\\delta_{m+n,0}";
const TAPS = "方括号 ⇧ J 下标 m 出 上标 a 出 , ⇧ J 下标 n 出 上标 b 出 → = i f 上标 a b 出 另列下标 c 出 ⇧ J 下标 m + n 出 上标 c 出 + 分数 k ↓ 2 出 m 希腊 δ 上标 a b 出 希腊 δ 下标 m + n , 0 出";

try {
  // ── 同一道题，三种手 ──
  const T = await device(375, 667, true), M = await device(1280, 800, false), done = [];
  for (const [D, name] of [[T, "手指"], [M, "鼠标"]]) {
    await D.start(); await D.taps(TAPS);
    const s = await D.look(); done.push(s);
    check(`验收题 · ${name}点按，不用上下滑`, s.tex === GOAL && s.page === "letters", s);
    await D.shot(`goal-${name === "手指" ? "phone" : "desktop"}`);
  }
  check("手指和鼠标走的是同一串动作", done[0].log.join() === done[1].log.join());
  await M.start();
  const kb = M.page.keyboard, hit = async (list) => { for (const k of list.trim().split(/\s+/)) await kb.press(k); };
  await hit("[ J _ m Space ^ a Space , J _ n Space ^ b Space ] = i f ^ a b Space _ _ c Space J _ m + n Space ^ c Space + % k ArrowDown 2 Space m");
  await kb.press("Backquote"); await hit("d ^ a b Space"); await kb.press("Backquote"); await hit("d _ m + n , 0 Space");
  const typed = await M.look();
  check("验收题 · 实体键盘", typed.tex === GOAL && !typed.passed.length, typed);
  check("三种手做完，光标在同一处", new Set([...done, typed].map((s) => JSON.stringify(s.caret))).size === 1, [...done, typed].map((s) => s.caret));

  const MARKS = [["⇧ T 下标 a 出 另列下标 b 出", "T_a{}_b"], ["⇧ T 上标 a 下标 b 出", "T^{a_b}"], ["⇧ T 上标 a 出 下标 下标 b", "T^a{}_b"], ["根号 x + 1 出 y", "\\sqrt{x+1}y"], ["括号 a → 上标 2", "(a)^2"], ["f 符号 ′ ( )", "f'()"]];
  for (const [keys, want] of MARKS) { await T.start(); await T.taps(keys.replace("( )", "括号")); const s = await T.look(); check(`指标 · ${keys} → ${want}`, s.tex === want, s); }

  // ── 手指交叠 ──
  const fresh = async (tex = "") => { await T.start(tex); };
  await fresh(); await T.down(1, "q"); await T.down(2, "w"); await T.up(1); await T.up(2); check("两指交叠，先按的先抬", (await T.look()).tex === "qw", await T.look());
  await fresh(); await T.down(1, "q"); await T.down(2, "w"); await T.up(2); await T.up(1); check("两指交叠，后按的先抬", (await T.look()).tex === "qw", await T.look());
  await fresh(); for (let i = 0; i < 12; i++) { await T.down(1 + (i % 2), "qwertyuiopas"[i]); if (i) await T.up(1 + ((i + 1) % 2)); } await T.up(2);
  check("一直叠着打十二个", (await T.look()).tex === "qwertyuiopas" && !(await T.look()).pressed, await T.look());

  await fresh(); await T.down(1, "上档"); await T.taps("A B"); await T.up(1); await T.tap("c"); check("按住 ⇧ 打两个，松手回小写", (await T.look()).tex === "ABc", await T.look());
  await fresh(); await T.down(1, "希腊"); await T.taps("α - β + γ - δ"); await T.up(1); await T.tap("a"); check("按住希腊连打", (await T.look()).tex === "\\alpha-\\beta+\\gamma-\\delta a", await T.look());
  await fresh(); await T.taps("希腊 α a"); check("点一次希腊只管一个字", (await T.look()).tex === "\\alpha a", await T.look());
  await fresh(); await T.taps("希腊 希腊 α 1 β"); let s = await T.look(); check("连点两下希腊锁住", s.tex === "\\alpha1\\beta" && s.modes.join() === "希腊:lock", s); await T.tap("希腊"); check("再点一下回字母", (await T.look()).page === "letters");
  await fresh(); await T.taps("希腊 希腊 ⇧ Γ γ ⇧ Α Ω".replace("Α", "A").replace(" Ω", "")); s = await T.look(); check("希腊大写在原位；和拉丁同形的写正体", s.tex === "\\Gamma\\gamma\\mathrm{A}", s);
  await fresh(); await T.taps("上档"); await T.wait(400); await T.taps("上档 a"); check("⇧ 隔久了再点 = 关", (await T.look()).tex === "a");
  await fresh(); await T.taps("符号 ∂ a 符号 ⇧ ∇"); s = await T.look(); check("符号写一个就回字母；⇧ 出第二组", s.tex === "\\partial a\\nabla" && s.page === "letters" && !s.modes.length, s);
  await fresh(); await T.taps("希腊 希腊 符号"); s = await T.look(); check("希腊和符号只开一面", s.page === "symbols" && s.modes.join() === "符号:once", s);

  // ── 拖出、换面后松手、收键盘 ──
  await fresh(); await T.down(1, "q"); await T.slide(1, 0, -120); await T.up(1); check("拖出去再抬 = 取消", !(await T.look()).log.length, await T.look());
  await fresh(); await T.down(1, "q"); await T.slide(1, 90, 0); await T.up(1); check("滑到别的键上抬 = 取消，不写那一个", !(await T.look()).log.length, await T.look());
  await fresh(); await T.down(1, "上档"); await T.slide(1, 0, -200); await T.up(1); check("⇧ 拖出去 = 没按", !(await T.look()).modes.length, await T.look());
  await fresh(); await T.tap("上档"); await T.down(1, "Q"); await T.slide(1, 0, -120); await T.up(1); check("取消的那一下不用掉 ⇧", (await T.look()).modes.join() === "上档:once", await T.look());
  await fresh(); await T.down(1, "q"); await T.down(2, "希腊"); await T.up(1); await T.up(2); await T.tap("α"); check("按着字母换面，松手只写一次", (await T.look()).tex === "q\\alpha", await T.look());
  await fresh(); await T.down(1, "希腊"); await T.down(2, "α"); await T.up(2); await T.down(2, "β"); await T.up(1); s = await T.look(); await T.up(2);
  check("希腊先松、字后松：面换回去了，字还是按下时那个", s.page === "letters" && (await T.look()).tex === "\\alpha\\beta" && !(await T.look()).pressed, await T.look());
  await fresh(); await T.down(1, "上档"); await T.down(2, "A"); await T.up(1); await T.up(2); await T.tap("b"); check("⇧ 先松、字后松：还是大写，只管这一个", (await T.look()).tex === "Ab", await T.look());
  const back = async () => { await T.page.evaluate(() => window.probe.kb.setOpen(true)); await T.tap("e"); return T.look(); };
  await fresh(); await T.down(1, "q"); await T.down(2, "收起"); await T.up(2); await T.up(1); s = await T.look(); check("按着字母点收起：字写一次，面板收了", s.tex === "q" && !s.open && !s.pressed, s); s = await back(); check("再展开，没有旧按键", s.tex === "qe", s);
  await fresh(); await T.down(1, "q"); await T.down(2, "w"); await T.page.evaluate(() => window.probe.kb.setOpen(false)); await T.up(1); await T.up(2); s = await back(); check("两指没抬完就收：没抬的作废，下一次不冒出来", s.tex === "qe" && !s.pressed, s);
  await fresh(); await T.down(1, "上档"); await T.page.evaluate(() => window.probe.kb.setOpen(false)); await T.up(1); s = await back(); check("按着 ⇧ 收：不留着", s.tex === "e", s);
  await fresh(); await T.taps("希腊 希腊"); await T.page.evaluate(() => window.probe.kb.reset()); s = await T.look(); check("换公式：锁住的也放开", s.page === "letters" && !s.modes.length, s);
  await fresh(); { const a = await T.at("q"), b = await T.at("w"); for (const x of [a.x, (a.x * 1.02 + b.x * 0.98) / 2, (a.x * 0.98 + b.x * 1.02) / 2]) await T.page.touchscreen.tap(x, a.y); } check("点在两个键的缝上：归哪边都行，不掉字", /^q[qw]{2}$/.test((await T.look()).tex), await T.look());
  await fresh(); await T.down(1, "q"); await T.slide(1, 22, 0); await T.up(1); check("压着晃出键边几个像素：还算这个键", (await T.look()).tex === "q", await T.look());

  // ── 按住 ──
  await fresh("abcdefghijklmnop"); await T.down(1, SAME["退"]); s = await T.look(); check("退格按下就删", s.tex === "abcdefghijklmno"); await T.wait(760); await T.up(1); s = await T.look(); const left = s.tex.length; await T.wait(200); check("按住连删，抬手就停", left < 13 && left > 5 && (await T.look()).tex.length === left, s);
  await fresh("abcdefghijklmnop"); await T.down(1, SAME["←"]); check("方向键抬手才走", !(await T.look()).log.length); await T.up(1); check("点一下走一步", (await T.look()).caret.at === 15); await T.down(1, SAME["←"]); await T.wait(760); await T.up(1); s = await T.look(); check("按住连走", s.caret.at < 13 && s.caret.at > 5 && s.tex.length === 16, s);
  await fresh("abcdefghijklmnop"); await T.down(1, SAME["退"]); await T.wait(500); await T.slide(1, 0, -200); const kept = (await T.look()).tex.length; await T.wait(300); check("退格滑出去就停", (await T.look()).tex.length === kept); await T.up(1);

  // ── 字母表 ──
  const pull = async (dy) => { await T.down(1, "字母表"); for (let i = 0; i < 6; i++) await T.slide(1, 0, dy / 6); await T.up(1); };
  await fresh(); await pull(-30); s = await T.look(); check("往上推一格 = 粗体，不弹出来", s.face === "bf" && !s.list, s); await T.tap("a"); check("写的是粗体", (await T.look()).tex === "\\mathbf{a}");
  await pull(-140); check("一次最多一格", (await T.look()).face === "cal"); await pull(30); check("往下拉回来", (await T.look()).face === "bf"); await pull(60); await pull(60); check("到头就停", (await T.look()).face === "it");
  await T.tap("字母表"); s = await T.look(); check("点一下 = 展开", s.list && s.face === "it", s); await T.shot("faces-phone");
  await T.page.touchscreen.tap(...Object.values(await T.page.evaluate(() => { const r = document.querySelector('.fk-face[data-face="frak"]').getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; }))); s = await T.look(); check("点哪种是哪种，当场收起", s.face === "frak" && !s.list && s.tex === "\\mathbf{a}", s);
  await T.tap("字母表"); await T.tap("p"); s = await T.look(); check("展开时点别处只收起，不写字", !s.list && s.tex === "\\mathbf{a}", s); await T.tap("g"); check("接着写", (await T.look()).tex === "\\mathbf{a}\\mathfrak{g}");
  await T.page.evaluate(() => window.probe.kb.setOpen(false)); await T.tap("字母表"); check("收起了面板也能换字母表", await T.page.evaluate(() => { const r = document.querySelector(".fk-faces").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 100; }));

  // ── 鼠标、实体键盘 ──
  const MK = M.page.keyboard; await M.start(); { const p = await M.at("字母表"); await M.page.mouse.move(p.x, p.y); } await M.page.mouse.wheel(0, 100); await M.wait(50); check("滚轮一格一档", (await M.look()).face === "bf"); for (let i = 0; i < 6; i++) await M.page.mouse.wheel(0, 100); await M.wait(80); check("滚到头就停", (await M.look()).face === "frak");
  await M.tap("字母表"); await MK.press("Escape"); s = await M.look(); check("Esc 收起字母表", !s.list && !s.passed.length, s);
  await M.start(); await MK.down("Backquote"); await hit("a - b + g - d"); await MK.up("Backquote"); await hit("a"); check("按住希腊修饰键连打", (await M.look()).tex === "\\alpha-\\beta+\\gamma-\\delta a", await M.look());
  await M.start(); await hit("Backquote Shift+KeyG x"); check("希腊修饰键点一次管一个", (await M.look()).tex === "\\Gamma x", await M.look());
  await M.start(); await MK.down("Backquote"); await hit("a"); await M.page.evaluate(() => dispatchEvent(new Event("blur"))); await hit("a"); check("切走窗口，修饰键不留着", (await M.look()).tex === "\\alpha a", await M.look()); await MK.up("Backquote");
  await M.start(); { const p = await M.at("q"); await M.page.mouse.move(p.x, p.y); await M.page.mouse.down(); await hit("w"); await M.page.mouse.up(); } check("鼠标按着一个键再敲实体键：先按的在前", (await M.look()).tex === "qw", await M.look());
  await M.start(); { const p = await M.at("q"); await M.page.mouse.click(p.x, p.y, { button: "right" }); } check("右键不写字", !(await M.look()).log.length);
  await M.start("ab"); await hit("Shift+ArrowLeft Shift+ArrowLeft ("); check("选一段括起来", (await M.look()).tex === "(ab)", await M.look());
  await M.start("x+1"); await M.taps("复制此式 = 粘贴 撤销"); s = await M.look(); check("复制、粘贴、撤销交给宿主", s.clip === "x+1" && s.tex === "x+1=" && s.log.includes("undo"), s);
  await M.start("x"); await M.page.evaluate(() => window.probe.kb.setOpen(false)); await hit("+ y"); s = await M.look(); check("收起面板，实体键盘照打", s.tex === "x+y" && !s.open, s); await M.shot("closed-desktop");

  // ── 不抢 ──
  await M.start("x"); await hit("Escape Control+s Control+z Control+c Alt+t Alt+p Alt+ArrowLeft Alt+ArrowUp Shift CapsLock CapsLock F2");
  await MK.down("ControlLeft"); await MK.press("a"); await MK.up("ControlLeft");
  s = await M.look(); check("应用快捷键、语音键、单击 Shift 都放行，公式没动", !s.log.length && s.tex === "x" && ["Escape", "s", "z", "c", "t", "p", "ArrowLeft", "ArrowUp", "Shift", "CapsLock", "F2", "Control", "a"].every((k) => s.passed.includes(k)) && !s.passed.some((k) => k.endsWith("!")), s);
  const taken = await M.page.evaluate(() => { const fire = (init, before) => { const e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }); if (before) e.preventDefault(); return window.probe.kb.keydown(e); }; return [fire({ key: "a", isComposing: true }), fire({ key: "a", keyCode: 229 }), fire({ key: "Process" }), fire({ key: "Dead" }), fire({ key: " ", isComposing: true }), fire({ key: "a" }, true), fire({ key: "a" })]; });
  check("中文组字中的键、输入法已经吃掉的键不碰", taken.join() === "false,false,false,false,false,false,true", taken);
  await M.start(); await M.page.evaluate(() => { window.probe.foldCaps = true; }); await M.page.evaluate(() => { const e = new KeyboardEvent("keydown", { key: "A", modifierCapsLock: true, cancelable: true }); window.probe.kb.keydown(e); }); check("CapsLock 当语音键时，字母还是小写", (await M.look()).tex === "a", await M.look());

  // ── 几种屏 ──
  await T.close(); await M.close();
  for (const [w, h, touch, name, lang] of [[375, 667, true, "phone", "zh"], [667, 375, true, "phone-wide", "zh"], [744, 1133, true, "mini", "zh"], [1133, 744, true, "mini-wide", "zh"], [1280, 800, false, "desktop", "zh"], [560, 760, false, "split", "zh"], [375, 667, true, "phone-en", "en"], [744, 1133, true, "mini-en", "en"]]) {
    const D = await device(w, h, touch, lang), G = lang === "zh" ? "希腊" : "Greek", S = lang === "zh" ? "符号" : "Symbols", bad = [];
    const boxes = () => D.page.evaluate(() => [...document.querySelectorAll(".fk-key")].filter((n) => n.getClientRects().length).map((n) => { const r = n.getBoundingClientRect(), c = n.querySelector(".fk-cap"), x = n.querySelector(".fk-text")?.getBoundingClientRect(), b = c.getBoundingClientRect(); return { n: n.getAttribute("aria-label"), paged: /on-/.test(n.className), l: r.left, t: r.top, r: r.right, b: r.bottom, over: !!x && (x.left < b.left - 0.5 || x.right > b.right + 0.5 || x.top < b.top - 0.5 || x.bottom > b.bottom + 0.5) }; }));
    let fixed = null;
    for (const [mode, keys] of [["letters", ""], ["greek", G], ["symbols", S]]) {
      if (keys) await D.tap(keys);
      const all = await boxes(), still = JSON.stringify(all.filter((k) => !k.paged).map((k) => [k.n, k.l, k.t, k.r, k.b]));
      for (const k of all) { if (k.over) bad.push(`${mode} ${k.n} 字溢出`); if (k.l < 0 || k.r > w + 0.5 || k.b > h + 0.5) bad.push(`${mode} ${k.n} 出屏`); }
      for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) if (a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5) bad.push(`${mode} ${a.n} 压着 ${b.n}`);
      if (fixed && fixed !== still) bad.push(`${mode} 换面时别的键动了`); fixed = still;
      await D.shot(`${name}-${mode}`);
    }
    const size = await D.page.evaluate(() => [document.querySelector(".fk").offsetHeight, Math.min(...[...document.querySelectorAll(".fk-key")].filter((n) => n.getClientRects().length).map((n) => n.offsetWidth))]);
    check(`${name} ${w}×${h}：键不重叠、不溢出、换面不挪（键盘高 ${size[0]}，最窄的键 ${size[1]}）`, !bad.length, bad.slice(0, 8)); await D.close();
  }
} catch (e) { check("没走完", false, e.stack ?? e.message); }
finally { await browser.close(); server.close(); }
console.log(`\n  ${count - failed} / ${count}`); process.exit(failed ? 1 : 0);
