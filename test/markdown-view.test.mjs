// 排好版的 Markdown 页（锁着的成品 v4.0.4、所见即所得 v4.0.9）：地址认页、行首多宽的纯函数 + 「两个包用到才取」「两个编辑面不同时活着」的结构守卫。
//   画出来的样子和真的打字在 probe/md-locked、probe/md-wysiwyg。created 2026-12-24 by Claude Code（会话 wxhw-md5；编辑面 = wxhw-md7；行首 = wxhw-paper2；四个键在 markdown-indent.test.mjs）
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it, eq, assert } from "./runner.mjs";
import { relativeAddress, resolvePageTarget } from "../src/markdown/page-target.ts";
import { compile } from "../src/markdown/compile.ts";
import { leadAt, textStart } from "../src/markdown/lead.ts";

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

// 一个字 10 px。每一段：原文=宽
const lead = (text, columns = 28) => { const c = compile(text); return c.lines.map((l) => { const { pieces, hang } = leadAt(text, c, l, { font: 10, columns }); return `${pieces.map((p) => `${text.slice(p.from, p.to).replace(/ /g, "·")}=${p.width}${p.kind === "item" ? p.mark : ""}`).join(" ")} @${hang}`; }).join(" / "); };
describe("markdown 行首画多宽", () => {
  it("一列半个字：四格 = 两个字；记号照字数占，后面那一格也是半个字", () => {
    eq(lead("    甲"), "····=20 @20"); eq(lead("- 甲"), "-=5• ·=5 @10"); eq(lead("10. 甲"), "10.=1510. ·=5 @20"); eq(lead("正文"), " @0"); eq(lead("# 标题"), " @0");
  });
  it("同一列落在同一处：项、项下面的正文、小结", () => {
    eq(lead("- 甲\n    乙\n    - 丙\n        丁\n    戊"), "-=5• ·=5 @10 / ····=20 @20 / ····=20 -=5◦ ·=5 @30 / ········=40 @40 / ····=20 @20");
  });
  it("一行放不下二十个字：前导空白收一半，记号和它后面那一格不收", () => { eq(lead("    - 甲", 20), "····=20 -=5• ·=5 @30"); eq(lead("    - 甲", 19), "····=10 -=5• ·=5 @20"); });
  it("Tab 走到下一个四的倍数", () => { eq(lead("\t甲"), "\t=20 @20"); eq(lead("  \t甲"), "··=10 \t=10 @20"); });
  it("引用的 > 连后面一格占一个字，后面有没有空格都一样；套几层就占几份", () => { eq(lead("> 甲\n>乙"), ">·=10 @10 / >=10 @10"); eq(lead(">> 甲"), ">=10 >·=10 @20"); eq(lead(">     甲"), ">·=10 ····=20 @30"); });
  it("圆点看套在第几层列表里", () => eq(lead("- - 甲\n    - 乙\n        - 丙"), "-=5• ·=5 -=5◦ ·=5 @20 / ····=20 -=5▪ ·=5 @30 / ········=40 -=5• ·=5 @50"));
  it("缩进深过半行：字不再往里让", () => eq(lead(" ".repeat(80) + "甲", 20), `${"·".repeat(80)}=400 @100`));
  it("Home 到的地方：空白、记号、> 、任务的方框后面", () => {
    const at = (text) => text.slice(textStart(text, compile(text), 0));
    eq(at("    甲"), "甲"); eq(at("- 甲"), "甲"); eq(at("> - [x] 甲"), "甲"); eq(at("# 标题"), "# 标题"); eq(at("    "), "");
  });
});

const sources = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : []));
describe("markdown 的两个包用到才取", () => {
  const files = sources("src").map((path) => ({ path, text: readFileSync(path, "utf8") }));
  it("CodeMirror 只有 src/markdown/ 的 view.ts、edit.ts、edit-formula.ts 用；这三个和 bundle.ts 只在自己的包里互相引用，别处只当类型引用，进不了主包", () => {
    const own = ["view.ts", "edit.ts", "edit-formula.ts", "bundle.ts"].map((f) => join("src", "markdown", f)), others = files.filter((f) => !own.includes(f.path));
    eq(others.filter((f) => /from\s*"@codemirror\//.test(f.text)).map((f) => f.path).join(), "", "imports @codemirror outside view.ts / edit.ts / edit-formula.ts");
    const values = others.filter((f) => /^\s*(?:import|export)\s+(?!type\b)[^;]*from\s*"(?:[^"]*markdown\/|\.\/)(?:view|edit|edit-formula|bundle)\.ts"/m.test(f.text) && (/markdown\/(?:view|edit|edit-formula|bundle)\.ts"/.test(f.text) || f.path.startsWith(join("src", "markdown")))).map((f) => f.path);
    eq(values.join(), "", "value-imports the Markdown display package");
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

// 真相只有正文框（工单 markdown-epoch「真相只有正文框」）。真的打字、切换、云端换字在 probe/md-wysiwyg 和 e2e:sync；这里守住接线。
describe("markdown 两个编辑面不同时活着", () => {
  const read = (p) => readFileSync(p, "utf8"), host = read("src/markdown/view-host.ts"), app = read("src/app.ts"), css = read("styles.css");
  it("编辑面开着时正文框看不见、点不到（看不见就拿不到焦点）", () => assert(/body\.md-finished #editor, body\.md-editing #editor \{[^}]*visibility: hidden;[^}]*pointer-events: none;/.test(css), "styles.css no longer hides #editor while the Markdown surface is shown"));
  it("换上、收掉只在 view-host.ts 一处：换上之前先拆旧的，收掉 = 拆掉编辑面、连 DOM 一起清", () => {
    eq([...host.matchAll(/openEditing\(/g)].length, 1, "openEditing call sites");
    assert(/drop\(\);\s*up = fresh;/.test(host), "show() must drop the old surface before mounting the new one");
    assert(/function drop\(\): void \{[\s\S]*?up\?\.page\.destroy\(\); up = null;[\s\S]*?host\.replaceChildren\(\);/.test(host), "drop() must destroy the surface and clear its DOM");
  });
  it("编辑面写回正文框只有一条路（replaceRange，照旧发 input），写之前核对还是同一份字、正文框没锁着", () => {
    assert(/if \(editor\.readOnly \|\| editor\.value !== edit\.before\)[^\n]*return;/.test(host), "missing the check before writing back");
    eq([...host.matchAll(/replaceRange\(/g)].length, 1, "replaceRange call sites");
    assert(!/\.value\s*=(?!=)|localStorage|indexedDB/.test(read("src/markdown/edit.ts")), "edit.ts must not write anywhere itself");
  });
  it("app 只经 syncMarkdown 对显示；原文还是所见即所得只看这台设备的选择，修改锁只决定能不能写；密码锁着、像素屏、逐段照原文", () => {
    eq([...app.matchAll(/mdPage\.sync\(\)/g)].length, 1, "mdPage.sync call sites");
    assert(/if \(!mdEditOn \|\| !open \|\| wysiwygBlocked\(\)\) return null;[\s\S]{0,120}if \(open === "read"\) return \{[^}]*edit: false \};/.test(app), "page() must pick the display before looking at the edit lock");
    assert(/function markdownOpen\(\)[^{]*\{\s*if \(project\.active\(\)\) return project\.locked\(\) \|\|[^;]*\? null : project\.readOnly\(\) \? "read" : "write";[\s\S]*?!st\.locked/.test(app), "markdownOpen() must exclude locked books and drafts, and report read-only pages as read");
    assert(/let mdEditOn = deviceKvGet\("mdEdit"\) !== "source";/.test(app), "live preview is the default display");
  });
});

// 打字的每一条路都经 Field（工单 markdown-epoch 第 8 刀）：多一种编辑面 = 多写一份 Field，不在管线里分叉。真的打字在 probe/md-input、tools/kb-audit.mjs。
describe("输入管线只认 Field", () => {
  const read = (p) => readFileSync(p, "utf8"), code = (p) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, "");
  it("管线、候选和软键盘里不碰文本框，也不认哪一种编辑面", () => {
    for (const f of ["pipeline.ts", "dock.ts", "soft-keyboard.ts"]) {
      const hit = code(`src/input/${f}`).match(/HTMLTextAreaElement|HTMLInputElement|\.selection(?:Start|End)|\.setSelectionRange|setRangeText|execCommand|replaceRange|cm-content|markdown/);
      assert(!hit, `src/input/${f} reaches past the Field interface: ${hit?.[0]}`);
    }
  });
  it("所见即所得登记进来，在拿到焦点之前；它自己那个包不带第二份登记表", () => {
    const host = read("src/markdown/view-host.ts");
    assert(/registerField\(fresh\.page\.field\);[\s\S]{0,200}d\.onSwitched\(\);\s*if \(focus\)/.test(host), "register the surface, let the app set the input mode, then focus");
    for (const f of ["view.ts", "edit.ts", "edit-formula.ts", "math-preview.ts", "bundle.ts"]) assert(!/^import (?!type\b)[^;]*\/input\//m.test(read(`src/markdown/${f}`)), `src/markdown/${f} must import src/input/ as types only`);
  });
  it("原文的四个键：正文框登记自己的一份，改字只经 replaceRange；规则只有 indent.ts 一份", () => {
    const keys = code("src/markdown/source-keys.ts"), edit = code("src/markdown/edit.ts");
    assert(/registerField\(\{/.test(keys) && !/\.value\s*=(?!=)|setRangeText|execCommand/.test(keys), "source-keys.ts must register a Field and write through replaceRange");
    for (const [name, text] of [["source-keys.ts", keys], ["edit.ts", edit]]) assert(/import \{[^}]*backspace[^}]*indent[^}]*newline[^}]*outdent[^}]*\} from "\.\/indent\.ts"/.test(text), `${name} must take the four keys from indent.ts`);
  });
  it("安卓上也走普通的 contenteditable：EditContext 的组字事件不到页面上来", () => assert(/\.EDIT_CONTEXT = false;/.test(read("src/markdown/edit.ts")), "EditorView.EDIT_CONTEXT must stay off"));
});

// 公式在排好的样子上改（工单 keyboard 第 4 刀，会话 wxhw-kb4）。真的点、打、撤销在 probe/md-formula。
describe("所见即所得里改公式的接线", () => {
  const read = (p) => readFileSync(p, "utf8"), desk = read("src/markdown/edit-formula.ts"), edit = read("src/markdown/edit.ts"), app = read("src/app.ts");
  it("公式不自己往外写：改动只经编辑面的 dispatch，写回原文只经 math-source", () => {
    assert(!/replaceRange|localStorage|indexedDB|\.value\s*=(?!=)/.test(desk), "edit-formula.ts must not write anywhere but the editor view");
    assert(!/#editor|editorEl|HTMLTextAreaElement/.test(desk), "edit-formula.ts must not know about the textarea");
  });
  it("别处换了字、锁上、重排之前先收掉：重载、只读、换尺寸、拆掉", () => {
    for (const [name, call] of [["reset", "desk\\.shut\\(true\\)"], ["freeze", "[^\\n]*desk\\.close\\(\\)"], ["renew", "\\s*desk\\.close\\(\\)"], ["destroy", "\\s*desk\\.destroy\\(\\)"]]) assert(new RegExp(`${name}: \\([^)]*\\) => \\{\\s*${call}`).test(edit), `${name}() must close the open formula first`);
  });
  it("公式里打的字算正文：同一把锁、同一套落盘；拿焦点之前登记", () => {
    assert(/mdPage\?\.owns\(f\)/.test(app), "isBody must ask the Markdown display");
    assert(/if \(face\) registerField\(face\);/.test(read("src/markdown/view-host.ts")), "register the formula's field when it opens");
    assert(/d\.onFormula\(it\.face\);\s*field\.el\.focus\(/.test(desk), "register before focusing");
  });
  it("设置里选了 wxhw 原版、或者用着系统输入法，一个键都不多，公式也不接手；没选过 = 新键盘", () => {
    assert(/let on = false/.test(desk) && /let formulaOn = false;/.test(read("src/markdown/view-host.ts")), "off by default");
    assert(/const formulaKeyboardOn = \(\): boolean => deviceKvGet\("keyboardFace"\) !== "builtin" && ime\.enabled;/.test(app), "a missing key means the new keyboard");
    eq([...app.matchAll(/enableFormula\(/g)].length, 2, "only applyFormulaKeyboard and the probe hook turn it on");
    assert(/if \(!formulaKeyboardOn\(\) \|\| markdownOpen\(\) !== "write"\) return \[\];/.test(app), "the original keyboard shows no tools");
  });
});
