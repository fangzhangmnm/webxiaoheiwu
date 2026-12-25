// 单篇 Markdown 稿（.md，v4.0.3）的无头实测，界面这一半：新建菜单、顶栏和卡片上的 .md、侧栏换种类、改名留着种类、拖进 .md、变成书、导出这一支、加密副本导回。created 2026-12-24 by Claude Code
//   同步那一半（两台设备、加密、撞名、不欠推）在 test/e2e-sync/run.mjs「换种类」。用法：在仓目录里 node probe/md-docs/md-docs.mjs [截图目录]
import fs from "node:fs";
const ROOT = process.cwd(), SHOTS = process.argv[2] ?? null;
const { buildBundle, startServer, createWorld, makeChecker } = await import(ROOT + "/test/e2e-sync/harness.mjs");
const { check, failed } = makeChecker();
await buildBundle();
const server = await startServer(), w = await createWorld();
try {
  const A = await w.device("A"); await A.boot(server.url);
  const shot = async (n, D = A) => { if (SHOTS) await D.page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const st = () => A.eval(() => { const s = window.__xhw.editor.state; return { name: s.name, kind: window.__xhw.editor.kind(), enc: s.encrypted, title: s.pendingTitle }; });
  const top = () => A.eval(() => { const b = document.getElementById("docNameButton"); return { text: b.textContent, ext: b.querySelector(".doc-ext")?.textContent ?? null }; });
  const side = (on) => A.eval((v) => window.__xhw.setSidebar(v), on);
  const vis = (id) => A.eval((x) => { const e = document.getElementById(x); return !!e && e.getClientRects().length > 0; }, id);
  const sheetUp = () => A.page.waitForFunction(() => !document.getElementById("sheet").classList.contains("hidden"), null, { timeout: 8000 });
  const names = () => A.eval(() => window.__xhw.drawer.items().map((i) => i.name).sort());

  // ── 新建菜单 ──
  await A.page.click("#libraryButton"); await A.wait(500); await A.page.click("#galleryNewBtn"); await A.wait(200);
  const menu = await A.eval(() => [...document.querySelectorAll(".popup-menu [data-id]")].map((b) => b.dataset.id + ":" + b.textContent.trim()));
  await shot("new-menu"); check("新建菜单里有「新建 Markdown 稿」，挨着新建稿", menu[0].startsWith("doc:") && menu[1] === "md:新建 Markdown 稿" && menu[2].startsWith("enc:"), menu.join(" | "));
  await A.page.click('.popup-menu [data-id="md"]'); await A.wait(500);
  check("开出来的是一张空的 Markdown 新稿，顶栏名字后面写着 .md", (await st()).name === null && (await st()).kind === "md" && (await top()).ext === ".md", JSON.stringify([await st(), await top()]));

  // ── 空稿也能换；落盘照最后选的那一种 ──
  await side(true); await A.wait(200);
  check("空稿：侧栏有「改回纯文本稿」，没有「变成书」", (await vis("edgeConvert")) && !(await vis("edgeLift")) && (await A.eval(() => document.getElementById("edgeConvert").textContent.trim())) === "改回纯文本稿");
  await A.page.click("#edgeConvert"); await A.wait(150); check("换成纯文本（还没落盘）", (await st()).kind === "txt" && (await top()).ext === null && (await st()).name === null);
  await A.page.click("#edgeConvert"); await A.wait(150); await side(false);
  await A.type("# hi"); await A.wait(600);
  check("打字之后落成日期码 .md", /^\d{8}-[0-9a-f]{4}\.md$/.test((await st()).name ?? ""), (await st()).name);

  // ── 改名留着种类；明着打 .txt / .md 才换；名字里的点不算 ──
  const rename = async (v) => { await A.page.click("#docNameButton"); await sheetUp(); const def = await A.eval(() => document.getElementById("sheetInput").value); await A.page.fill("#sheetInput", v); await A.page.click("#sheetConfirm"); await A.wait(500); return def; };
  await rename("第1.5话"); check("改名留着 .md；框里的名字不带扩展名", (await st()).name === "第1.5话.md", (await st()).name);
  const def = await rename("笔记.txt"); check("明着打 .txt = 换成纯文本稿", def === "第1.5话" && (await st()).name === "笔记.txt", `${def} → ${(await st()).name}`);
  await side(true); await A.wait(200); await shot("sidebar");
  check("有字的稿：侧栏两样都在，带字", (await vis("edgeConvert")) && (await vis("edgeLift")) && (await A.eval(() => ["edgeLift", "edgeConvert"].every((i) => document.querySelector(`#${i} span`).getBoundingClientRect().width > 40))));
  await A.page.click("#edgeConvert"); await A.wait(500);
  check("侧栏「改成 Markdown 稿」", (await st()).name === "笔记.md" && (await A.text()) === "# hi", (await st()).name);
  const toast = await A.eval(() => document.body.innerText.includes("「笔记」改成 Markdown 稿了")); check("说了一句改成了", toast);
  await side(false);

  // ── 拖进来 ──
  const drop = (name, text, type = "") => A.eval(([n, t, y]) => window.__xhw.importDropped([new File([t], n, { type: y })]), [name, text, type]);
  await drop("外来.md", "# 外来\n\n- 一\n", "text/markdown"); await A.wait(600);
  check("拖进 .md = 同名的 Markdown 稿，字一样", (await st()).name === "外来.md" && (await A.text()) === "# 外来\n\n- 一\n", (await st()).name);
  await drop("外来.txt", "纯文本", "text/plain"); await A.wait(600); check("拖进 .txt = 纯文本稿；和同名的 .md 是两篇", (await st()).name === "外来.txt" && (await names()).includes("外来.md"), JSON.stringify(await names()));

  // ── 变成书：Markdown 稿 = 第一页是 Markdown 页 ──
  await A.eval(() => window.__xhw.openAny("外来.md")); await A.wait(400);
  void A.eval(() => window.__xhw.liftDraft()); await sheetUp(); await A.page.click("#sheetConfirm");
  await A.page.waitForFunction(() => window.__xhw.project.active(), null, { timeout: 8000 }); await A.wait(400);
  check("变成书：第一页 = 外来.md，字一样", (await A.eval(() => window.__xhw.project.current())) === "外来.md" && (await A.text()) === "# 外来\n\n- 一\n", await A.eval(() => window.__xhw.project.current()));
  // ── 导出这一支 → 书库 / 下载，种类跟最上面那一页 ──
  void A.eval(() => window.__xhw.exportBranchFlow("外来.md")); await sheetUp();
  check("导出这一支：说清是 md", /拼成一篇 md/.test(await A.eval(() => document.getElementById("sheet").textContent)));
  await A.page.fill("#sheetInput", "支线"); await A.page.click("#sheetConfirm"); await A.wait(700);
  check("存进书库 = 支线.md", (await names()).includes("支线.md"), JSON.stringify(await names()));

  // ── 加密副本导回：种类照容器里记的 ──
  await A.eval(() => window.__xhw.setPassword("pw")); await A.eval(() => window.__xhw.newDraft({ encrypted: true, kind: "md" })); await A.wait(200);
  await A.eval(() => window.__xhw.editor.renameTo("密")); await A.type("secret md"); await A.wait(600);
  const box = await A.eval(async () => { const b = await window.__xhw.store().file("密.md", { mode: "existing" }).getEncryptedBlob(); const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); });
  const B = await w.device("B"); await B.boot(server.url); await B.eval(() => window.__xhw.setPassword("pw")); await B.wait(200);
  await B.eval((b) => window.__xhw.importDropped([new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], "密.encrypted.zip", { type: "application/zip" })]), box); await B.wait(900);
  const got = await B.eval(() => ({ n: window.__xhw.editor.state.name, e: window.__xhw.editor.state.encrypted }));
  check("加密副本导回：还是加密的 Markdown 稿", /^密.*\.md$/.test(got.n ?? "") && got.e && (await B.text()) === "secret md", JSON.stringify(got));

  // ── 书库卡片 / 抽屉行 ──
  for (const [n, t] of [["20261224 冬至夜的故事.md", "a"], ["20261224 冬至夜的故事.txt", "b"], ["20261101-Reading notes on tides.md", "c".repeat(3000)]]) await A.eval(([x, y]) => window.__xhw.store().file(x, { mode: "new" }).save(new TextEncoder().encode(y), { tryPush: true }), [n, t]);
  if (await A.eval(() => !document.getElementById("sheet").classList.contains("hidden"))) { await A.page.click("#sheet button.primary"); await A.wait(800); }   // 「有 N 份只在这台设备，现在传上去？」（照旧的一问，和这一刀无关）
  await A.page.click("#libraryButton"); await A.wait(1200);
  const tags = await A.eval(() => [...document.querySelectorAll("#galleryMount .xhw-cover")].map((c) => `${c.querySelector(".xhw-cover-title").textContent}${c.querySelector(".xhw-cover-ext")?.textContent ?? ""}`));
  check("卡片：.md 的写着 .md，.txt 的不写", tags.filter((x) => x === "冬至夜的故事.md").length === 1 && tags.filter((x) => x === "冬至夜的故事").length === 1, tags.join(" | "));
  await shot("library");
  const over = () => A.eval(() => [...document.querySelectorAll("#galleryMount .xhw-cover-bar")].filter((b) => b.scrollWidth > b.clientWidth + 1).length);
  check("宽屏：底栏放得下", (await over()) === 0, String(await over()));
  for (const width of [320, 375, 430]) { await A.page.setViewportSize({ width, height: 667 }); await A.wait(500); await shot("library-" + width); check(`${width} 宽（一排三本）：底栏放得下，.md 都看得见`, (await over()) === 0 && (await A.eval(() => [...document.querySelectorAll("#galleryMount .xhw-cover-ext")].every((e) => e.getClientRects().length > 0))), String(await over())); }
  await A.page.setViewportSize({ width: 1100, height: 800 });
  check("页面零报错", A.errors.length + B.errors.length === 0, [...A.errors, ...B.errors].slice(0, 4).join(" ; "));
} catch (e) { check("跑完", false, String(e?.stack ?? e)); }
finally { await w.close(); server.close(); }
console.log(failed() ? `\n✗ ${failed()} 项红` : "\n✓ 全绿"); process.exit(failed() ? 1 : 0);
