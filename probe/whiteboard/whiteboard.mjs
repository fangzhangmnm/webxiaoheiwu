// 正文里的白板（工单 pictures-2，v4.0.26）：真鼠标、真按键。created 2026-12-26 by Claude Code（会话 wxhw-kb5）
//   用法：在仓目录里 node probe/whiteboard/whiteboard.mjs [截图目录]
import fs from "node:fs";
const ROOT = process.cwd(), SHOTS = process.argv[2] ?? null;
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { readBoard, writeBoard } = await import(ROOT + "/src/whiteboard/board-file.ts");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer(), w = await createWorld();
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
try {
  const A = await w.device("A"); await A.boot(server.url);
  await A.ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { page } = A, { keyboard, mouse } = page;
  const key = async (k, ms = 200) => { await keyboard.press(k); await A.wait(ms); };
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const until = async (what, fn, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await fn()) return true; await A.wait(60); } console.log(`  timed out: ${what}`); return false; };
  const shown = () => A.eval(() => !document.getElementById("board").classList.contains("hidden"));
  const toast = () => A.eval(() => document.getElementById("toast")?.textContent ?? "");
  const pages = () => A.eval(() => window.__xhw.project.nodeNames().sort().join());
  const bytes = async (path) => Uint8Array.from(await A.eval((p) => [...(window.__xhw.project.session().bytesOf(p) ?? [])], path));
  const box = () => A.eval(() => { const r = document.querySelector(".board-host").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  /** 画一笔：画板里的坐标（0–1）。 */
  const stroke = async (...points) => { const b = await box(), at = ([x, y]) => [b.x + x * b.w, b.y + y * b.h]; await mouse.move(...at(points[0])); await mouse.down(); for (const p of points.slice(1)) await mouse.move(...at(p), { steps: 6 }); await mouse.up(); await A.wait(80); };
  const tool = (name) => page.click(`#board ${name}`);
  const plus = async (label) => { await page.click("#addPageButton"); await A.wait(200); const list = await A.eval(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((b) => b.textContent.trim())); if (label) { await page.locator('[role="menu"] [role^="menuitem"]', { hasText: label }).first().click(); await A.wait(300); } else { await keyboard.press("Escape"); await A.wait(200); } return list; };
  const done = async () => { await tool('[data-act="done"]'); await until("closed", async () => !(await shown())); await A.wait(500); };
  const picture = () => A.eval(() => [...document.querySelectorAll("#markdownPage .md-image[data-open] img")].map((i) => ({ n: `${i.naturalWidth}x${i.naturalHeight}`, w: i.getBoundingClientRect().width, h: i.getBoundingClientRect().height, note: i.parentElement.querySelector(".md-image-more")?.textContent ?? "" })));
  const undos = () => A.eval(() => !document.querySelector('#board [data-act="undo"]').disabled);

  // ── 单篇稿：先变成书 ──
  await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await A.wait(500); await A.type("前后"); await A.wait(400); await key("ArrowLeft");
  const few = await plus("正文里插白板"); check("单篇 Markdown 稿也有「+」，只有两项", few.join() === "正文里插图…,正文里插白板", few.join());
  check("问要不要变成书", await A.eval(() => /放不下白板/.test(document.getElementById("sheetMessage").textContent)));
  await page.click("#sheetConfirm"); check("变成书以后白板开着", await until("board", shown)); await shot("empty");
  const md = await A.eval(() => window.__xhw.project.current()), dir = md.replace(/\.md$/, "");
  check("还没落笔：书里没有多东西", (await pages()) === md && (await A.text()) === "前后", await pages());

  // ── 落笔、随画随存、完成 ──
  await stroke([0.2, 0.3], [0.3, 0.6], [0.4, 0.3], [0.5, 0.6]);
  const first = `${dir}/白板1.png`; check("第一笔：进了这一页的文件夹，地址写在光标处", (await pages()).split(",").includes(first) && /^前!\[\]\(.*白板1\.png>?\)后$/.test(await A.text()), JSON.stringify([await pages(), await A.text()]));
  let b = readBoard(await bytes(first)); check("原稿已经在文件里，图还没画", !!b && b.deck.length > 40 && !b.drawn);
  await tool('[data-color="#e53935"]'); await tool('[data-width="5"]'); await stroke([0.55, 0.3], [0.8, 0.6]); await stroke([0.8, 0.3], [0.55, 0.6]); await shot("drawing");
  const size1 = b.deck.length; check("后面几笔随落盘进书", await until("saved", async () => (b = readBoard(await bytes(first))).deck.length > size1)); check("图还没跟上，记着", !b.drawn);
  await done(); b = readBoard(await bytes(first)); check("完成：图画好了", b.drawn && b.size?.w > 200, JSON.stringify(b.size));
  let [p] = await picture(); check("正文里按纸上的大小排，不是像素数", !!p && Math.abs(p.w - Math.min(b.size.w, p.w)) < 1 && Number(p.n.split("x")[0]) >= p.w && Math.abs(p.w / p.h - b.size.w / b.size.h) < 0.02 && !p.note, JSON.stringify([p, b.size])); await shot("page");

  // ── 点开重画 ──
  const caret = () => A.eval(() => { const e = document.getElementById("editor"); return `${e.selectionStart},${e.selectionEnd}`; }), before = await caret();
  await page.click("#markdownPage .md-image[data-open] img"); check("点图：打开，光标没动", (await until("board", shown)) && (await caret()) === before, await caret()); await A.wait(300); await shot("reopened");
  check("撤销从空的开始", !(await undos())); await stroke([0.1, 0.8], [0.9, 0.8]); check("画了能撤", await undos()); await key("Control+z"); check("Ctrl+Z 撤掉的是笔，不是正文", !(await undos()) && /白板1/.test(await A.text()));
  await key("Control+y"); await key("e"); check("E = 橡皮", await A.eval(() => document.querySelector('#board [data-tool="eraser"]').getAttribute("aria-pressed") === "true")); await key("p");
  check("底下的正文一个字没多", /^前!\[\]\([^)]*\)后$/.test(await A.text()), await A.text());
  await until("saved", async () => !readBoard(await bytes(first)).drawn); await A.wait(1500);

  // ── 没点完成就关了：笔迹在 ──
  const deck = readBoard(await bytes(first)).deck; await A.eval(() => window.__xhw.project.flushLocal?.()); await A.wait(500);
  await page.reload(); await until("app", () => A.eval(() => !!window.__xhw?.project?.current?.())); await A.wait(1500);
  b = readBoard(await bytes(first)); check("没点「完成」就重载：笔迹都在，图记着没跟上", !!b && !b.drawn && b.deck.length === deck.length); [p] = await picture(); check("图下面说有几笔没画进去", /还没画进图里/.test(p?.note ?? ""), JSON.stringify(p));
  await page.click("#markdownPage .md-image[data-open] img"); await until("board", shown); await done(); check("点开再完成：补上了", readBoard(await bytes(first)).drawn && !(await picture())[0]?.note);

  // ── 文字和公式 ──
  await A.eval(() => window.__xhw.focusWriting()); await key("Control+End"); await key("Enter"); await plus("正文里插白板"); await until("board", shown);
  await key("t"); await stroke([0.2, 0.2], [0.5, 0.35]); await A.wait(300);
  check("文字工具：出来一个框", await A.eval(() => document.activeElement?.matches(".board-host textarea"))); await keyboard.type("x $\\frac{a}{b}$ p"); await A.wait(300); await shot("typing"); await key("Enter", 400);
  await key("p"); await stroke([0.1, 0.7], [0.5, 0.7]); await A.wait(300); check("公式排好了", await A.eval(() => !!document.querySelector(".board-host .katex"))); await shot("text"); await done();
  const second = `${dir}/白板2.png`; b = readBoard(await bytes(second)); check("第二块叫白板2，文字画进了图（没说少了几块）", !!b?.drawn && !/没画进图/.test(await toast()), await toast()); if (SHOTS) fs.writeFileSync(`${SHOTS}/board2.png`, await bytes(second)); await shot("page2");

  // ── 什么都没留下：收干净 ──
  const count = (await pages()).split(",").length, text = await A.text();
  await key("Enter"); const t0 = await A.text(); await plus("正文里插白板"); await until("board", shown); await key("Escape", 500); check("没画就关：什么都没多", !(await shown()) && (await pages()).split(",").length === count && (await A.text()) === t0);
  await plus("正文里插白板"); await until("board", shown); await stroke([0.2, 0.2], [0.4, 0.4]); await key("Control+z"); await done(); check("画了又撤光：那一行和那张图都拿掉", (await pages()).split(",").length === count && (await A.text()) === t0, JSON.stringify([await pages(), await A.text()]));

  // ── 别的设备也改了同一块 ──
  await page.locator("#markdownPage .md-image[data-open] img").first().click(); await until("board", shown); await A.wait(200);
  const other = [...writeBoard(await bytes(first), { deck: readBoard(await bytes(second)).deck, drawn: false })];
  await A.eval((o) => { const { project } = window.__xhw; project.putImage(project.nodeNames().find((n) => n.endsWith("白板1.png")), Uint8Array.from(o), { quiet: true }); }, other); await stroke([0.3, 0.9], [0.7, 0.9]); await A.wait(1200);
  check("书里已经是别的一份：不盖，另存成新的一块，两块都在", same(readBoard(await bytes(first)).deck, readBoard(Uint8Array.from(other)).deck) && !!readBoard(await bytes(`${dir}/白板3.png`)) && /白板3/.test(await A.text()) && /另存成/.test(await toast()), JSON.stringify([await pages(), await toast()])); await done();

  // ── 拖进来的白板，原稿还在 ──
  await A.eval(() => { window.__xhw.project.newChild("别处", "md"); }); await A.wait(600); const child = await A.eval(() => window.__xhw.project.current());
  await A.eval(async (o) => { const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(o)], "旧白板.png", { type: "image/png" })); const el = document.querySelector("#markdownPage .cm-content"); const r = el.getBoundingClientRect(); el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true, clientX: r.x + 5, clientY: r.y + 5 })); }, [...await bytes(second)]); await A.wait(1500);
  const dropped = `${child.replace(/\.md$/, "")}/旧白板.png`; check("白板图片拖进别的页：原稿还在，点得开", same(readBoard(await bytes(dropped))?.deck ?? [], readBoard(await bytes(second)).deck)); await page.locator("#markdownPage .md-image[data-open] img").first().click(); check("打开了", await until("board", shown)); await done();

  // ── 图片页那一栏、锁 ──
  await A.eval((x) => window.__xhw.project.jump(x), second); await A.wait(500); check("图片页有「打开白板」", await A.eval(() => !document.getElementById("pageImageBoard").hidden)); await page.click("#pageImageBoard"); check("从图片页打开", await until("board", shown)); await stroke([0.2, 0.9], [0.3, 0.9]); await done(); check("画好了，还在图片页", readBoard(await bytes(second)).drawn && (await A.eval(() => window.__xhw.project.current())) === second);
  await A.eval((x) => window.__xhw.project.jump(x), md); await A.wait(500); await A.eval(() => window.__xhw.project.toggleReadOnly()); await A.wait(900);
  await page.locator("#markdownPage .md-image img").first().click(); await A.wait(500); check("锁着：点了不打开", !(await shown())); await A.eval(() => window.__xhw.project.toggleReadOnly()); await A.wait(900);

  // ── 切到后台：不等「完成」就把图画了 ──
  await page.locator("#markdownPage .md-image[data-open] img").first().click(); await until("board", shown); await stroke([0.4, 0.95], [0.6, 0.95]);
  await A.eval(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); delete document.visibilityState; });
  check("切到后台：笔迹进书、图也画了，板还开着", (await until("drawn", async () => readBoard(await bytes(first)).drawn)) && await shown());

  // ── 另一台：板开着的时候云端来了新的 ──
  await done(); await A.pushNow(); await A.wait(400); const name = await A.eval(() => window.__xhw.project.name()), B = await w.device("B"); await B.boot(server.url); await B.wait(700); await B.eval((n) => window.__xhw.openAny(n), name); await B.wait(1200);
  await B.eval((x) => window.__xhw.project.jump(x), md); await B.wait(900); await B.page.locator("#markdownPage .md-image[data-open] img").first().click(); await B.wait(1200);
  const shownB = () => B.eval(() => !document.getElementById("board").classList.contains("hidden")), lengthOf = async (D) => readBoard(Uint8Array.from(await D.eval((p) => [...window.__xhw.project.session().bytesOf(p)], first))).deck.length;
  check("另一台也点得开", await shownB()); const old = await lengthOf(B);
  await page.locator("#markdownPage .md-image[data-open] img").first().click(); await until("board", shown); await stroke([0.2, 0.1], [0.6, 0.12], [0.9, 0.1]); await done(); await A.pushNow(); await A.wait(400); const mine = await lengthOf(A);
  await B.eval(() => window.__xhw.project.refreshIfClean()); await B.wait(1500); check("板开着，跟着换成云端那一份", (await shownB()) && (await lengthOf(B)) === mine && mine > old, JSON.stringify([old, mine, await lengthOf(B)]));
  const bb = await B.eval(() => { const r = document.querySelector(".board-host").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await B.page.mouse.move(...bb); await B.page.mouse.down(); await B.page.mouse.move(bb[0] + 80, bb[1] + 30, { steps: 5 }); await B.page.mouse.up(); await B.wait(100); await B.page.click('#board [data-act="done"]'); await B.wait(1200); await B.pushNow(); await B.wait(400);
  check("接着画：两台的笔都在", (await lengthOf(B)) > mine); await A.eval(() => window.__xhw.project.refreshIfClean()); await A.wait(1500); check("推回第一台", (await lengthOf(A)) === await lengthOf(B), JSON.stringify([await lengthOf(A), await lengthOf(B)])); check("另一台没有页面报错", B.errors.length === 0, B.errors.join(" / "));

  // ── 换了稿：板当场收掉 ──
  await page.locator("#markdownPage .md-image[data-open] img").first().click(); await until("board", shown); await stroke([0.7, 0.2], [0.8, 0.3]); await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await A.wait(1500); check("换了稿，板收掉", !(await shown()));
  await A.eval((n) => window.__xhw.openAny(n), name); await A.wait(1500); check("最后那一笔已经在书里", (await lengthOf(A)) > await lengthOf(B)); await A.eval((x) => window.__xhw.project.jump(x), md); await A.wait(700);

  // ── 夜间 ──
  await A.eval(() => { document.documentElement.dataset.theme = "night"; }); await A.wait(300); await shot("night-page"); await page.locator("#markdownPage .md-image[data-open] img").first().click(); await until("board", shown); await A.wait(300); await shot("night-board"); await key("Escape", 600);
  check("没有页面报错", A.errors.length === 0, A.errors.join(" / "));

  // ── 触屏：手指写不写、打字的框不被软键盘盖住 ──
  for (const [tag, width, height] of [["ipad", 1133, 744], ["phone", 390, 844]]) {
    const T = await w.device(tag, { ime: true, width, height, context: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }); await T.boot(server.url); await T.wait(500); await T.eval(() => window.__xhw.newDraft({ kind: "md" })); await T.wait(400);
    const cdp = await T.ctx.newCDPSession(T.page), send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints }), drag = async (pts) => { await send("touchStart", [pts[0]]); for (const p of pts.slice(1)) { await send("touchMove", [p]); await T.wait(16); } await send("touchEnd", []); await T.wait(250); };
    const names = () => T.eval(() => window.__xhw.project.nodeNames().join()), wave = Array.from({ length: 12 }, (_, i) => ({ x: 100 + i * 15, y: 300 + 40 * Math.sin(i / 2) }));
    await T.page.tap("#addPageButton"); await T.wait(300); await T.page.locator('[role="menu"] [role^="menuitem"]', { hasText: "白板" }).tap(); await T.wait(500); await T.page.tap("#sheetConfirm"); await T.wait(2500);
    await drag(wave); const off = await names(); await T.page.tap('#board [data-act="finger"]'); await drag(wave); const on = await names(); check(`${tag}：手指缺省是挪，开了「手指也能写」才写`, !off.includes("白板1") && on.includes("白板1"), JSON.stringify([off, on]));
    await T.page.tap('#board [data-tool="text"]'); await drag(Array.from({ length: 8 }, (_, i) => ({ x: 60 + i * 25, y: 420 + i * 8 }))); await T.wait(700);
    const room = await T.eval(() => { const box = document.activeElement?.closest(".board-host textarea")?.getBoundingClientRect(), dock = document.getElementById("imeDock").getBoundingClientRect(); return box && { bottom: Math.round(box.bottom), dock: Math.round(dock.top), mode: document.activeElement.inputMode }; });
    check(`${tag}：打字的框在软键盘上面，不叫系统键盘`, !!room && room.bottom < room.dock && room.mode === "none", JSON.stringify(room)); if (SHOTS) await T.page.screenshot({ path: `${SHOTS}/${tag}.png` });
    check(`${tag}：没有页面报错`, T.errors.length === 0, T.errors.join(" / "));
  }
} finally { await w.close?.(); await server.close?.(); }
function same(a, b) { return a.length === b.length && a.every((x, i) => x === b[i]); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
