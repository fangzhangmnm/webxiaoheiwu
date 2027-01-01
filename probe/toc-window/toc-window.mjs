// 目录浮窗、看法面板、☰ 菜单的无头实测（工单 toc-window 第 2、3 刀）：开关、展开、翻页、改名、拖放、重排撤销、检索、日期、锁着、手机、和参考窗叠放、记住位置。created 2026-12-30 by Claude Code
//   用法：在仓目录里 node probe/toc-window/toc-window.mjs [存图目录]
const ROOT = process.cwd(), SHOTS = process.argv[2];
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { ensureZipLoaded } = await import(ROOT + "/test/zip-node.mjs"); ensureZipLoaded();
const { zipPack } = await import(ROOT + "/src/zip.ts");
const { check, failed } = makeChecker();
await buildBundle(); const server = await startServer();
const files = { "20261220 雨夜.md": "# 雨\n\n她推开门。\n", "20261220 雨夜/开头.md": "一\n", "20261220 雨夜/20261222 人物.md": "二\n", "20261223 想法.md": "三\n", "20251111 旧大纲.txt": "四\n", "设定.txt": "设\n", "散页.txt": "散\n" };
const book = Buffer.from(await (await zipPack([
  { path: "graph.json", data: JSON.stringify({ format: "webxiaoheiwu", version: 3, minor: 1, patch: 0, wroteWith: "v4", trunk: ["20261220 雨夜.md", "20261223 想法.md", "20251111 旧大纲.txt", "设定.txt"], order: { "20261220 雨夜": ["开头.md", "20261222 人物.md"] }, pages: Object.fromEntries(Object.keys(files).map((k, i) => [k, { links: [], created: i + 1, modified: i + 1 }])) }) },
  ...Object.entries(files).map(([k, data]) => ({ path: "pages/" + k, data })),
  { path: ".webxiaoheiwu/editor-state.json", data: JSON.stringify({ version: 1, minor: 2, patch: 0, last: "20261220 雨夜.md", back: [] }) },
])).arrayBuffer()).toString("base64");
const w = await createWorld();
try {
  const A = await w.device("A"); const P = A.page; const errors = []; P.on("pageerror", (e) => errors.push(String(e)));
  await P.setViewportSize({ width: 1280, height: 800 }); await A.boot(server.url);
  const openBook = async () => { await A.eval((d) => { const b = Uint8Array.from(atob(d), (c) => c.charCodeAt(0)); void window.__xhw.openLocalBook({ fileName: "样书.webxiaoheiwu.zip", canWriteBack: true, read: async () => new Blob([b]), write: async () => "written" }); }, book); await P.waitForFunction(() => window.__xhw.project.active() && window.__xhw.project.current(), null, { timeout: 8000 }); await A.wait(500); };
  const rows = () => A.eval(() => [...document.querySelectorAll("#tocTree .wbe-tree-row")].map((r) => ({ y: r.getBoundingClientRect().top, id: r.dataset.key, name: r.querySelector(".wbe-tree-name")?.textContent, here: r.classList.contains("is-here") })).sort((a, b) => a.y - b.y));
  const names = async () => (await rows()).map((r) => r.name + (r.here ? "*" : "")).join("|");
  const shown = () => A.eval(() => document.getElementById("tocWindow").getClientRects().length > 0);
  const box = () => A.eval(() => { const r = document.getElementById("tocWindow").getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const row = (id) => P.locator(`#tocTree [data-key="${id}"]`);
  const cur = () => A.eval(() => window.__xhw.project.current());
  const top = () => A.eval(() => window.__xhw.project.session().treeChildrenOf(null).join("|"));
  const shot = async (n) => { if (SHOTS) await P.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const menu = async (id, ...picks) => { await row(id).locator('[data-act="menu"]').click(); await A.wait(150); for (const p of picks) { await P.click(`.popup-menu [data-id="${p}"]`); await A.wait(200); } };
  const drag = async (from, to, at) => { const a = await row(from).boundingBox(), b = await row(to).boundingBox(); await P.mouse.move(a.x + 70, a.y + a.height / 2); await P.mouse.down(); await P.mouse.move(a.x + 74, a.y + a.height / 2 + 8, { steps: 4 }); await P.mouse.move(b.x + 74, b.y + b.height * at, { steps: 10 }); await A.wait(150); await shot("drag"); await P.mouse.up(); await A.wait(300); };

  check("没开书：没有目录钮", !(await P.locator("#tocButton").isVisible()));
  await openBook();
  check("开了书：钮露出来，窗默认不开", (await P.locator("#tocButton").isVisible()) && !(await shown()));
  await P.click("#tocButton"); await A.wait(300);
  check("钮开窗：整本书的树，当前页那一支展开着", (await names()) === "样书|雨夜*|开头|人物|想法|旧大纲|设定|不在目录里 1", await names());
  const paper = await A.eval(() => document.querySelector(".page").getBoundingClientRect().right); check("宽屏：窗摆在稿纸外面，不压稿纸", (await box()).x >= paper, JSON.stringify([await box(), paper]));

  // ── 翻页：窗不收、别的行不挪 ──
  await row("设定.txt").locator(".wbe-tree-name").click(); await A.wait(300);
  check("点一行 = 去那一页，窗还开着，展开的照旧展开", (await cur()) === "设定.txt" && (await names()) === "样书|雨夜|开头|人物|想法|旧大纲|设定*|不在目录里 1", await names());
  check("焦点回到稿子", await A.eval(() => !document.getElementById("tocWindow").contains(document.activeElement)));
  await P.click("#tocBack"); await A.wait(300); check("后退", (await cur()) === "20261220 雨夜.md");
  await P.click("#tocForward"); await A.wait(300); check("前进", (await cur()) === "设定.txt");

  // ── 改名：收着日期的行只改名字那一段 ──
  await menu("20261223 想法.md", "rename"); await P.keyboard.press("Control+a"); await P.keyboard.type("新想法"); await P.keyboard.press("Enter"); await A.wait(400);
  check("行内改名：日期前缀留着", (await top()).includes("20261223 新想法.md"), await top());

  // ── 拖放 ──
  await drag("设定.txt", "20261220 雨夜.md", 0.08);
  check("拖到第一行上沿 = 排到最前", (await top()).startsWith("设定.txt|20261220 雨夜.md"), await top());
  await drag("20251111 旧大纲.txt", "20261220 雨夜.md", 0.5);
  check("拖到一行中间 = 变成它的子节", await A.eval(() => window.__xhw.project.session().treeChildrenOf("20261220 雨夜.md").some((n) => n.endsWith("旧大纲.txt"))) , await names());

  // ── 重排和撤销 ──
  const before = await top(); await menu("//book", "sortName"); const sorted = await top();
  check("书名那一行的菜单：顶层按名字重排，提示条带撤销", sorted !== before && (await P.locator(".notice-stack .notice-action").isVisible()), `${before} → ${sorted}`); await shot("sorted");
  await P.click(".notice-stack .notice-action"); await A.wait(300); check("撤销：排回原来的先后", (await top()) === before, await top());

  // ── 日期 ──
  await menu("设定.txt", "date"); await P.fill(".date-panel-native", "2026-12-05"); await P.click(".date-panel-ok"); await A.wait(300);
  check("行菜单设日期", (await top()).includes("20261205 设定.txt"), await top());

  // ── 建页时顺手设日期（2027-01-01 Claude Code）：日期写进名字框，框和选择器互相跟着 ──
  const nameBox = () => P.inputValue("#sheetInput"), day = (sel) => P.inputValue(`#sheetExtra ${sel}`);
  const openAdd = async (id) => { await P.click("#addPageButton"); await A.wait(150); await P.click(`.popup-menu [data-id="${id}"]`); await A.wait(300); };
  const here0 = await cur(), noneOff = () => P.locator("#sheetExtra .date-panel-chip").last().isDisabled();
  await openAdd("child"); await shot("add-date-empty");
  check("建页：日期空着，「不写日期」灰", (await day(".date-panel-native")) === "" && (await nameBox()) === "" && (await noneOff()));
  await P.fill("#sheetInput", "夏祭"); await P.fill("#sheetExtra .date-panel-native", "2026-07-07");
  check("选了日期：写进名字框", (await nameBox()) === "20260707 夏祭", await nameBox()); await shot("add-date");
  await P.fill("#sheetInput", "20260808 夏祭"); check("手打八位日期：选择器跟着", (await day(".date-panel-native")) === "2026-08-08");
  await P.locator("#sheetExtra .date-panel-chip").last().click(); check("不写日期：前缀去掉", (await nameBox()) === "夏祭" && (await day(".date-panel-native")) === "" && (await noneOff()), await nameBox());
  const today = await A.eval(() => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; });
  await P.fill("#sheetInput", ""); await P.locator("#sheetExtra .date-panel-chip").first().click(); await P.keyboard.type("晨记"); check("先点今天再打名字", (await nameBox()) === `${today} 晨记`, await nameBox());
  await P.click("#sheetConfirm"); await A.wait(400); check("建出来的页名带日期", (await cur()).split("/").at(-1).startsWith(`${today} 晨记.`), await cur());
  const made = await cur(); await A.eval((n) => { window.__xhw.project.jump(n); }, here0);
  await openAdd("child"); check("下次再开：日期是空的", (await nameBox()) === "" && (await day(".date-panel-native")) === ""); await P.click("#sheetCancel"); await A.wait(200);
  await A.eval((n) => window.__xhw.project.purgePage(n), made); await A.eval((n) => { window.__xhw.project.jump(n); }, here0); await A.wait(300);
  await A.eval(() => { void window.__xhw.exportSheet(); }); await P.waitForSelector("#sheet:not(.hidden)"); check("别的弹面没有日期那一行", !(await P.locator("#sheetExtra").isVisible())); await P.click("#sheetCancel"); await A.wait(200);
  await A.eval(() => window.__xhw.focusWriting()); await P.keyboard.press("Control+End"); await P.keyboard.type("分出去的字"); await P.keyboard.press("Shift+Home");
  void A.eval(() => { void window.__xhw.project.spawnFromSelection(); }); await P.waitForSelector("#sheet:not(.hidden)"); const spawnName = await nameBox(); await P.fill("#sheetExtra .date-panel-native", "2026-09-09");
  check("分裂出新页：同一行日期", spawnName !== "" && (await nameBox()) === `20260909 ${spawnName}`, await nameBox()); await P.click("#sheetCancel"); await P.keyboard.press("Control+End"); for (let i = 0; i < 5; i++) await P.keyboard.press("Backspace"); await A.wait(300);

  // ── 检索 ──
  await P.fill("#tocSearch", "人"); await A.wait(300); check("检索：只剩命中的，写着住在哪", (await names()) === "人物" && /雨夜/.test(await P.locator("#tocTree .wbe-tree-tag").first().textContent() ?? ""), await names());
  await P.fill("#tocSearch", "没有这个"); await A.wait(300); check("没搜到：说一句", await P.locator("#tocEmpty").isVisible());
  await P.focus("#tocSearch"); await P.keyboard.press("Escape"); await A.wait(200); check("Esc 先清检索，窗还在", (await shown()) && (await rows()).length > 5);

  // ── 搬窗、收成圆钮、记住 ──
  const b0 = await box(); await P.mouse.move(b0.x + 90, b0.y + 20); await P.mouse.down(); await P.mouse.move(b0.x - 200, b0.y + 90, { steps: 8 }); await P.mouse.up(); await A.wait(200);
  const b1 = await box(); check("拖标题能搬窗", Math.abs(b1.x - (b0.x - 290)) < 3 && Math.abs(b1.y - (b0.y + 70)) < 3, JSON.stringify([b0, b1]));
  await P.mouse.move(b1.x + b1.w - 5, b1.y + b1.h - 5); await P.mouse.down(); await P.mouse.move(b1.x + b1.w + 45, b1.y + b1.h - 65, { steps: 6 }); await P.mouse.up(); await A.wait(200);
  const b2 = await box(); check("拖右下角能改大小", Math.abs(b2.w - b1.w - 50) < 3 && Math.abs(b2.h - b1.h + 60) < 3, JSON.stringify([b1, b2]));
  await P.click("#tocWindow .wbe-float-knob"); await A.wait(300); check("点左上圆钮：收成小钮", (await box()).w < 60 && !(await P.locator("#tocTree").isVisible())); await shot("knob");
  await P.click("#tocWindow .wbe-float-knob"); await A.wait(300); const b3 = await box(); check("再点：展开回原来的大小", b3.w === b2.w && b3.h === b2.h, JSON.stringify(b3));

  // ── 和参考窗叠着：点哪扇哪扇在上 ──
  await P.click("#menuButton"); await P.click('#mainPanel [data-id="file"]'); await A.wait(150); await shot("file"); await P.click('.popup-menu [data-id="reference"]'); await A.wait(400);
  const z = () => A.eval(() => ["tocWindow", "referenceWindow"].map((i) => Number(getComputedStyle(document.getElementById(i)).zIndex)));
  await A.eval(() => document.querySelector(".toc-title").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }))); await A.wait(100);
  const z1 = await z(), bar = await A.eval(() => Number(getComputedStyle(document.querySelector(".top-bar")).zIndex)); check("点目录：目录在参考窗上面，都在顶栏下面", z1[0] > z1[1] && Math.max(...z1) < bar, JSON.stringify([z1, bar])); await shot("stack");
  await P.click("#menuButton"); await P.click('#mainPanel [data-id="file"]'); await A.wait(150); await shot("file"); await P.click('.popup-menu [data-id="reference"]'); await A.wait(300);

  // ── 锁着：能看能翻，不能改 ──
  await A.eval(() => window.__xhw.project.toggleReadOnly()); await A.wait(300); await menu("20261220 雨夜.md");
  check("锁着：改名、挪、废弃都灰，导出能点", await A.eval(() => ["rename", "move", "discard"].every((i) => document.querySelector(`.popup-menu [data-id="${i}"]`).disabled) && !document.querySelector('.popup-menu [data-id="export"]').disabled));
  await P.keyboard.press("Escape"); await A.eval(() => window.__xhw.project.toggleReadOnly()); await A.wait(200);

  // ── 看法面板 ──
  await P.click("#menuButton"); await P.click('#mainPanel [data-id="look"]'); await A.wait(200); await P.click('#themePicker [data-theme="night"]'); await A.wait(300);
  check("看法：换配色当场变，面板不关", (await A.eval(() => document.documentElement.dataset.theme)) === "night" && (await P.locator("#lookPanel").isVisible())); await shot("night");
  await P.click("#lookAdv"); await A.wait(400); check("看法：逐段进得去，目录还在", (await A.eval(() => document.body.classList.contains("adv"))) && (await shown())); await shot("adv");
  await P.click("#menuButton"); await P.click('#mainPanel [data-id="look"]'); await A.wait(200); check("钮显示开着", (await P.getAttribute("#lookAdv", "aria-pressed")) === "true"); await P.click("#lookAdv"); await A.wait(300);

  // ── 设置的行：下拉、「?」 ──
  await P.click("#menuButton"); await P.click('#mainPanel [data-id="look"]'); await A.wait(200); await P.click("#fontScaleSelect"); await A.wait(200); await shot("select");
  check("下拉里现在选着的那一项有底色", await A.eval(() => getComputedStyle(document.querySelector('.popup-menu [data-id="1"]')).backgroundColor !== getComputedStyle(document.querySelector('.popup-menu [data-id="0.85"]')).backgroundColor));
  await P.click('.popup-menu [data-id="1.15"]'); await A.wait(300);
  check("看法里的下拉：选了就变，面板还开着", (await P.locator("#lookPanel").isVisible()) && (await P.textContent("#fontScaleSelect")).trim() === "大" && (await A.eval(() => document.documentElement.style.getPropertyValue("--font-scale"))) === "1.15");
  await P.click("#readingModeSection .wbe-row:has(#readingModeHint) .wbe-row-mark"); await A.wait(100); const note = await P.locator("#readingModeHint").isVisible(); await P.click("#readingModeSection .wbe-row:has(#readingModeHint) .wbe-row-mark"); await A.wait(100);
  check("「?」点开说明，再点收", note && !(await P.locator("#readingModeHint").isVisible()));
  await P.click("#fontScaleSelect"); await A.wait(150); await P.click('.popup-menu [data-id="1"]'); await P.keyboard.press("Escape"); await A.wait(200);
  await P.click("#menuButton"); await A.wait(150); await P.click('.popup-menu [data-id="settings"]'); await A.wait(400); await A.eval(() => { for (const d of document.querySelectorAll("#settingsView > details")) d.open = d.id === "imeSection"; document.getElementById("imeBuiltinOptions").hidden = false; }); await A.wait(150);
  await P.click("#imeSchemaSelect"); await A.wait(200); await shot("settings"); check("设置里的下拉盖在面板上面", await P.locator('.popup-menu [data-id="wubi86"]').isVisible());
  await P.keyboard.press("Escape"); await A.wait(100); await A.eval(() => { for (const d of document.querySelectorAll("#settingsView > details")) d.open = d.id === "voiceConfigSection"; }); await A.wait(150); await shot("settings-voice"); await P.keyboard.press("Escape"); await A.wait(300);

  // ── 重开：位置和开着都记得 ──
  await A.boot(server.url); await openBook(); await A.wait(300); const b4 = await box();
  check("重开这本：窗开在原来的地方", (await shown()) && Math.abs(b4.x - b3.x) < 2 && Math.abs(b4.w - b3.w) < 2, JSON.stringify([b3, b4]));
  await P.click("#tocButton"); await A.wait(200); check("钮再点 = 关", !(await shown()));

  // ── 手机 ──
  await P.setViewportSize({ width: 390, height: 780 }); await A.wait(400); await P.click("#tocButton"); await A.wait(300); const b5 = await box(); await shot("phone");
  check("手机：窗占满宽，不出屏", b5.x >= 0 && b5.x + b5.w <= 390 && b5.w > 360, JSON.stringify(b5));
  await row("20261220 雨夜.md").locator(".wbe-tree-name").click(); await A.wait(300); check("手机：点了一页窗自己收", (await cur()) === "20261220 雨夜.md" && !(await shown()));
  await openAdd("child"); await P.fill("#sheetInput", "夏祭"); await P.locator("#sheetExtra .date-panel-chip").first().click(); const fit = await A.eval(() => { const c = document.getElementById("sheetCard").getBoundingClientRect(); return [...document.querySelectorAll("#sheetExtra .name-date > *")].every((n) => { const r = n.getBoundingClientRect(); return r.left >= c.left && r.right <= c.right; }); });
  check("手机：日期那一行不出弹面", fit); await shot("add-date-phone"); await P.click("#sheetCancel"); await A.wait(200);
  await P.click("#libraryButton"); await A.wait(500); check("进书库：没有目录钮、没有窗", !(await P.locator("#tocButton").isVisible()) && !(await shown()));
  check("没有页面报错", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally { await w.close?.(); await server.close?.(); }
process.exitCode = failed() ? 1 : 0;
setTimeout(() => process.exit(), 200);
