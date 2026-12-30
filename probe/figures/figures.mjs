// 正文里的贴图（工单 pictures-1，v4.0.25）：真剪贴板、真按键，在编辑面里粘贴。created 2026-12-26 by Claude Code（会话 wxhw-kb5）
//   用法：在仓目录里 node probe/figures/figures.mjs [截图目录]
import fs from "node:fs";
const ROOT = process.cwd(), SHOTS = process.argv[2] ?? null;
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer(), w = await createWorld();
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
try {
  const A = await w.device("A"); await A.boot(server.url);
  await A.ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  const key = async (k, ms = 700) => { await A.page.keyboard.press(k); await A.wait(ms); };
  const shot = async (n) => { if (SHOTS) await A.page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const picture = (W, H, seed) => A.eval(async ({ W, H, seed }) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { const r = (n) => Math.abs(Math.sin(seed * 97 + i * 31 + n)) ; x.fillStyle = `hsl(${r(1) * 360} 60% 45%)`; x.fillRect(r(2) * W, r(3) * H, r(4) * W / 4, r(5) * H / 6); } const b = await new Promise((r) => c.toBlob(r, "image/png")); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); }, { W, H, seed });
  const drawn = () => A.eval(() => [...document.querySelectorAll("#markdownPage .md-picture img, #markdownPage img")].filter((i) => i.closest(".md-image")).map((i) => `${i.naturalWidth}x${i.naturalHeight}`).join());
  const toast = () => A.eval(() => document.getElementById("toast")?.textContent ?? "");
  const pages = () => A.eval(() => window.__xhw.project.nodeNames().filter((n) => /png|jpg/.test(n)).sort().join());
  const side = () => A.eval(() => [...document.querySelectorAll("#tocTree .wbe-tree-name")].map((l) => l.textContent.trim()).join("|"));
  const sheet = () => A.eval(() => document.getElementById("sheet").classList.contains("hidden") ? null : [...document.querySelectorAll("#sheetChoices button")].map((b) => b.textContent + (b.classList.contains("primary") ? "*" : "") + (b === document.activeElement ? "!" : "")).join("|"));

  // ── 单篇稿：先变成书，图落在原来的光标那儿 ──
  await A.eval(() => window.__xhw.newDraft({ kind: "md" })); await A.wait(500); await A.type("前后"); await A.wait(400); const md = await A.eval(() => window.__xhw.editor.kind()); check("新稿是 Markdown 稿", md === "md", md);
  await A.eval(() => window.__xhw.focusWriting()); await key("ArrowLeft", 100); await picture(300, 200, 1); await key("Control+v", 600);
  check("单篇稿贴图：问要不要变成书", await A.eval(() => !document.getElementById("sheet").classList.contains("hidden") && /放不下图/.test(document.getElementById("sheetMessage").textContent)));
  await A.page.click("#sheetConfirm"); await A.wait(1800);
  let page = await A.eval(() => window.__xhw.project.current()); const dir = page.replace(/\.md$/, ""), at = (n) => { const a = `${dir.split("/").at(-1)}/${n}`; return /[\s()]/.test(a) ? `<${a}>` : a; };
  check("变成书，图在原来的光标处", (await A.text()) === `前![](${at("图1.png")})后`, JSON.stringify(await A.text()));
  check("图画出来了", (await drawn()) === "300x200", await drawn());

  // ── 撤销、重做 ──
  await key("Control+z"); check("撤销：正文退回去，图还在书里", (await A.text()) === "前后" && (await pages()) === `${dir}/图1.png`, JSON.stringify([await A.text(), await pages()]));
  await A.eval(() => window.__xhw.toc.open()); await A.wait(400);
  check("目录：单独列在「正文里没用到的图」", /正文里没用到的图 1/.test(await side()) && !/配图/.test(await side()), await side()); await shot("loose");
  await A.eval(() => window.__xhw.focusWriting()); await key("Control+y", 900);
  check("重做：图回来，目录收成「配图 1」", (await A.text()).includes("图1.png") && /配图 1/.test(await side()) && !/没用到/.test(await side()), JSON.stringify([await A.text(), await side()]));

  // ── 查重 ──
  await A.eval(() => window.__xhw.focusWriting()); await key("Control+End", 100); await key("Enter", 100); await picture(300, 200, 1); await key("Control+v", 900);
  check("同一张再贴：不另存一份", (await pages()) === `${dir}/图1.png` && (await A.text()).split("图1.png").length === 3 && /用的是同一张/.test(await toast()), JSON.stringify([await pages(), await toast()]));
  await picture(240, 160, 1); await key("Enter", 100); await key("Control+v", 1500);
  check("缩小过的同一张：两张都留，说一声像", (await pages()) === `${dir}/图1.png,${dir}/图2.png` && /像是同一张/.test(await toast()), JSON.stringify([await pages(), await toast()]));
  await picture(300, 200, 5); await key("Enter", 100); await key("Control+v", 1500);
  check("不一样的：不说像", /放进来了：图3.png · 300×200/.test(await toast()), await toast());

  // ── 多大 ──
  await picture(1920, 1080, 7); await key("Enter", 100); await key("Control+v", 1500); check("1920×1080 不问，原样进", (await sheet()) === null && (await drawn()).endsWith("1920x1080"), JSON.stringify([await sheet(), await drawn()]));
  await picture(2560, 1600, 8); await key("Enter", 100); await key("Control+v", 1200); check("2560×1600：问，默认短边 1080，回车就是它", (await sheet()) === "短边缩到 1080 · 1728×1080*!|原样 · 2560×1600|自己定…", await sheet()); await shot("size");
  const t0 = Date.now(); await A.page.keyboard.press("Enter"); await A.eval(async () => { for (let i = 0; i < 100 && !/1728/.test(document.getElementById("toast")?.textContent ?? ""); i++) await new Promise((r) => setTimeout(r, 50)); }); console.log("  缩一张 2560×1600 用时 ms:", Date.now() - t0, await toast()); await A.wait(500);
  check("缩好放进去", (await drawn()).endsWith("1728x1080"), await drawn());
  await picture(800, 600, 9); await key("Enter", 100); await key("Control+Shift+v", 1200); check("Ctrl+Shift+V：小图也问", (await sheet()) === "原样 · 800×600*!|自己定…", await sheet());
  await A.page.click("#sheetChoices button:last-child"); await A.wait(300); await A.page.fill("#sheetInput", "300"); await A.page.click("#sheetConfirm"); await A.wait(1500);
  check("自己定 300：400×300", (await drawn()).endsWith("400x300"), await drawn());
  await key("Control+Shift+v", 1200); check("下次默认是上次的数", (await sheet()) === "短边缩到 300 · 400×300*!|原样 · 800×600|自己定…", await sheet());
  const before = await A.text(); await A.page.keyboard.press("Escape"); await A.wait(400); if (await sheet()) await A.page.click("#sheetCancel"); await A.wait(300); check("取消：什么都没放", (await A.text()) === before);
  await A.eval(() => navigator.clipboard.writeText("只是字")); await A.eval(() => window.__xhw.focusWriting()); await key("Control+Shift+v", 500); check("Ctrl+Shift+V 贴字照旧", (await A.text()) === before + "只是字", JSON.stringify((await A.text()).slice(-30)));

  // ── 目录点开、翻页跳过 ──
  const count = (await pages()).split(",").length; await A.page.locator("#tocTree .wbe-tree-row", { hasText: "配图" }).click(); await A.wait(300); check("点开「配图」逐张列", (await A.eval(() => document.querySelectorAll("#tocTree [data-key$='.png']").length)) === count, String(count)); await shot("side");
  await A.eval(() => { window.__xhw.project.newSibling("第二页", "md"); }); await A.wait(500); await A.eval(() => window.__xhw.project.prevPage()); await A.wait(500); check("从下一页翻回来：直接到这一页，不停在图上", (await A.eval(() => window.__xhw.project.current())) === page);
  await A.eval(() => window.__xhw.toc.close()); await A.wait(300);

  // ── 拷到别的文件夹里的页：地址跟着改 ──
  await A.eval(() => window.__xhw.focusWriting()); await key("Control+a", 200); await key("Control+c", 200);
  await A.eval(() => { window.__xhw.project.newChild("子页", "md"); }); await A.wait(700); await A.eval(() => window.__xhw.focusWriting()); await key("Control+v", 1200);
  const child = await A.text(); check("子页里图都画得出来", (await drawn()).split(",").length === before.split("![").length - 1 && !/\]\(<?[^)]*子页/.test(child), JSON.stringify([child.slice(0, 80), await drawn()]));

  // ── 公式里、纯文本页 ──
  await A.eval((p) => window.__xhw.project.jump(p), page); await A.wait(700);
  await A.eval(() => window.__xhw.project.convertTextPage(window.__xhw.project.current(), "txt")); await A.wait(500); await picture(100, 80, 11); await A.eval(() => window.__xhw.focusWriting()); await key("Control+v", 500);
  check("纯文本页：照旧先问要不要加成新页", await A.eval(() => /加成新页/.test(document.getElementById("sheetTitle").textContent) && !document.getElementById("sheet").classList.contains("hidden"))); await A.page.click("#sheetCancel");
  await A.eval(() => window.__xhw.project.convertTextPage(window.__xhw.project.current(), "md")); await A.wait(500);

  // ── 拖进来：落在松手的地方 ──
  await A.eval(() => { window.__xhw.project.newChild("拖", "md"); }); await A.wait(600); await A.eval(() => window.__xhw.focusWriting()); await A.page.keyboard.type("第一行\n第二行\n第三行"); await A.wait(500);
  await A.eval(async () => { const line = [...document.querySelectorAll("#markdownPage .cm-line")][1].getBoundingClientRect(); const c = document.createElement("canvas"); c.width = 60; c.height = 40; const b = await new Promise((r) => c.toBlob(r, "image/png")); const dt = new DataTransfer(); dt.items.add(new File([b], "拖来的 图.png", { type: "image/png" })); document.querySelector("#markdownPage .cm-content").dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: line.left + 400, clientY: line.top + 10 })); }); await A.wait(1200);
  check("拖进来的留着自己的名字，落在松手那一行", (await A.text()) === "第一行\n第二行![](<拖/拖来的 图.png>)\n第三行", JSON.stringify(await A.text()));
  check("没有页面报错", A.errors.length === 0, A.errors.join(" / "));
} finally { await w.close?.(); await server.close?.(); }
console.log(failed() ? `${failed()} failed` : "all passed");
process.exit(failed() ? 1 : 0);
