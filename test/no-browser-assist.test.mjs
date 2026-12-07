// 全 app 关掉浏览器 / 插件拿走正文的辅助（v3.1.10，user 2026-12-07「wxhw 全app关，这是非常无法容忍的隐私问题」）。结构守卫：开关不许悄悄掉。created 2026-12-07 by Claude Opus 5.5
import { describe, it, assert as ok } from "./runner.mjs";
import { readFileSync } from "node:fs";
import { ROOT_ATTRS, EDITABLE_ATTRS } from "../src/no-browser-assist.ts";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app.ts", import.meta.url), "utf8");
const pip = readFileSync(new URL("../src/pip.ts", import.meta.url), "utf8");

describe("no-browser-assist · 浏览器辅助全 app 关", () => {
  it("清单里有 AI 改写 / 云端拼写 / 翻译 / 插件", () => {
    for (const k of ["writingsuggestions", "spellcheck", "translate", "data-gramm", "data-lt-active"]) ok(k in ROOT_ATTRS, k);
    ok(EDITABLE_ATTRS.autocorrect === "off");
  });
  it("index.html 的 <html> 上写死（JS 起来前就有效）", () => {
    const tag = html.match(/<html[^>]*>/)[0];
    for (const [k, v] of Object.entries(ROOT_ATTRS)) ok(tag.includes(`${k}="${v}"`), `<html> 缺 ${k}="${v}"`);
    ok(/<meta name="google" content="notranslate"/.test(html), "缺 notranslate meta");
  });
  it("app 模块一执行就挂上整页；小窗开了也挂", () => {
    ok(/^shieldDocument\(document\);$/m.test(app), "app.ts 顶层没调 shieldDocument(document)");
    ok(/shieldDocument\(d\)/.test(pip), "pip.ts 没给小窗 document 挂");
  });
  it("页面里的 textarea 没有谁把 spellcheck / writingsuggestions 打开", () => {
    ok(!/spellcheck="true"|writingsuggestions="true"|translate="yes"/.test(html));
  });
});
