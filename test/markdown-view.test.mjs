// 锁着的 Markdown 页的成品（v4.0.4）：地址认页的纯函数 + 「两个包用到才取」的结构守卫。画出来的样子和锁上 / 解锁在 probe/md-locked。created 2026-12-24 by Claude Code（会话 wxhw-md5）
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it, eq, assert } from "./runner.mjs";
import { relativeAddress, resolvePageTarget } from "../src/markdown/page-target.ts";

const PAGES = ["序.md", "册.md", "册/图 页.md", "册/甲.png", "册/图 页/乙(1).png", "丙.png", "100%.png", "Photo.PNG", "左/同名.png", "右/同名.png"];
const from = (page) => (address) => { const r = resolvePageTarget(address, page, PAGES); return r.kind === "page" ? r.path : r.kind === "url" ? `网 ${r.url}` : `没有 ${r.suggest ?? "—"}`; };

describe("markdown 地址认页", () => {
  it("相对这一页所在的文件夹；./ ../ 照走；开头的 / 是书的根", () => {
    const at = from("册/图 页.md");
    eq(at("甲.png"), "册/甲.png"); eq(at("./甲.png"), "册/甲.png"); eq(at("图 页/乙(1).png"), "册/图 页/乙(1).png");
    eq(at("../丙.png"), "丙.png"); eq(at("/丙.png"), "丙.png"); eq(at("/册/甲.png"), "册/甲.png");
  });
  it("转义解开；名字里自己带 % 的照原样认", () => {
    eq(from("册/图 页.md")("%E5%9B%BE%20%E9%A1%B5/乙(1).png"), "册/图 页/乙(1).png");
    eq(from("序.md")("100%.png"), "100%.png"); eq(from("序.md")("100%25.png"), "100%.png");
  });
  it("大小写和 Unicode 写法不计较，认到的是书里的写法", () => eq(from("序.md")("photo.png"), "Photo.PNG"));
  it("走出书外、写错文件夹 = 没有；同名的只有一张就报出正确写法，有两张不猜", () => {
    eq(from("序.md")("../丙.png"), "没有 丙.png"); eq(from("序.md")("甲.png"), "没有 册/甲.png");
    eq(from("序.md")("乙(1).png"), "没有 <册/图 页/乙(1).png>"); eq(from("左/同名.png")("../同名.png"), "没有 —"); eq(from("序.md")("丁.png"), "没有 —"); eq(from("序.md")(""), "没有 —");
  });
  it("带协议的、// 开头的是网址，不在书里找", () => { eq(from("序.md")("https://example.com/丙.png"), "网 https://example.com/丙.png"); eq(from("序.md")("//example.com/a.png"), "网 //example.com/a.png"); eq(from("序.md")("data:image/png;base64,AA=="), "网 data:image/png;base64,AA=="); });
  it("报出来的写法照着写回去，就认得到那一页", () => {
    for (const a of PAGES) for (const b of PAGES) if (a !== b) eq(from(a)(relativeAddress(a, b).replace(/^<|>$/g, "")), b, `${a} → ${b}`);
  });
});

const sources = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : []));
describe("markdown 的两个包用到才取", () => {
  const files = sources("src").map((path) => ({ path, text: readFileSync(path, "utf8") }));
  it("CodeMirror 只有 src/markdown/view.ts 用；它只被当类型引用，进不了主包", () => {
    const wrong = files.filter((f) => f.path !== join("src", "markdown", "view.ts") && /from\s*"@codemirror\//.test(f.text)).map((f) => f.path);
    eq(wrong.join(), "", "imports @codemirror outside view.ts");
    const values = files.filter((f) => /^\s*import\s+(?!type\b)[^;]*from\s*"[^"]*markdown\/view\.ts"/m.test(f.text) || (f.path.includes(join("src", "markdown")) && /^\s*import\s+(?!type\b)[^;]*from\s*"\.\/view\.ts"/m.test(f.text))).map((f) => f.path);
    eq(values.join(), "", "value-imports view.ts");
  });
  it("index.html 不直接带 KaTeX 和成品的包；离线壳都预缓存", () => {
    const html = readFileSync("index.html", "utf8"), sw = readFileSync("service-worker.js", "utf8");
    assert(!/<(?:script|link)\b[^>]*(?:katex|markdown-view)/i.test(html), "index.html loads a Markdown package at boot");
    const css = readFileSync("vendor/katex/katex.min.css", "utf8"), fonts = [...new Set([...css.matchAll(/fonts\/[\w-]+\.woff2/g)].map((m) => m[0]))];
    assert(fonts.length === 20, `fonts in katex.min.css: ${fonts.length}`);
    for (const f of ["katex.min.js", "katex.min.css", ...fonts]) assert(sw.includes(f), `not precached: ${f}`);
    assert(sw.includes("vendor/zip-js/zip-full.min.js"), "not precached: zip-js (no book opens offline without it)");
    assert(/viewUrl \? \[viewUrl\]/.test(sw), "service worker does not precache the markdown-view bundle");
  });
});
