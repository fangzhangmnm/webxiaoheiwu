// 像素字体的排版（src/ui/pixel-layout.ts；2026-12-08 重写，Claude Fable 5.2）和点阵（src/ui/pixel-glyphs.ts）。created 2026-12-07 by Claude Fable 5.2
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { describe, it } from "./runner.mjs";
import { pixelGrid, lineWidthFor, layoutPixel, rowOf, xOf, posAt, makeAdvance, firstUnplaceable, PIXEL_LINE_DOTS } from "../src/ui/pixel-layout.ts";
import { createPixelGlyphs, TOFU_ROWS } from "../src/ui/pixel-glyphs.ts";
import { parseTtf } from "../src/export/ttf.ts";

describe("ui/pixel-layout", () => {
  it("一个字像素 = 整数个物理像素；字号 = 8k ÷ 像素比；行高 = 每档的点数", () => {
    for (const dpr of [1, 1.25, 1.5, 1.75, 2, 3]) for (const scale of [0.85, 1, 1.15, 1.3, 1.5]) for (const dots of Object.values(PIXEL_LINE_DOTS)) {
      const g = pixelGrid({ dpr, basePx: 24, scale, lineDots: dots });
      assert.ok(Number.isInteger(g.k) && g.k >= 1);
      assert.ok(Math.abs(g.fontCss * dpr - 8 * g.k) < 1e-9 && Math.abs(g.dotCss * dpr - g.k) < 1e-9);
      assert.equal(g.lineDots, dots);
      assert.ok(Math.abs(g.lineCss * dpr - g.lineDots * g.k) < dpr / 64);   // 行高取到 1/64 CSS px
      assert.equal(g.lineCss * 64, Math.round(g.lineCss * 64));
    }
    assert.deepEqual(PIXEL_LINE_DOTS, { 28: 9, 20: 10, 14: 12 });
    assert.equal(pixelGrid({ dpr: 1, basePx: 24, scale: 1, lineDots: 3 }).lineDots, 8);   // 不比字矮
    assert.equal(pixelGrid({ dpr: 1.75, basePx: 24, scale: 1, lineDots: 10 }).k, 5);
    assert.equal(pixelGrid({ dpr: 2, basePx: 16, scale: 1, lineDots: 10 }).k, 4);
  });
  it("一行多少个点：整数格 × 6，留 1 个点的余量，垫掉的宽度不为负", () => {
    assert.deepEqual(lineWidthFor(20 * 18 + 3, 3), { cols: 20, dots: 120, pad: 0 });
    assert.equal(lineWidthFor(20 * 18 + 2.99, 3).cols, 19);
    const c = lineWidthFor(371, 3); assert.equal(c.cols, 20); assert.ok(Math.abs(c.pad - 8) < 1e-9);
    assert.equal(lineWidthFor(3, 3).cols, 1);
  });
  const six = () => 6, mixed = (cp) => (cp < 0x80 ? 4 : 6);   // 5 宽字体：都是 6；3 宽字体：西文 4、别的 6
  const rows = (text, w, adv) => { const l = layoutPixel(text, w, adv); return l.starts.map((s, i) => text.slice(s, l.ends[i])); };
  it("文字 → 行（每个字 6 个点）：按换行分段、每段按宽度硬切；空段和末尾的换行各算一行；代理对算一个字", () => {
    assert.deepEqual(rows("", 24, six), [""]);
    assert.deepEqual(rows("abcdefghi", 24, six), ["abcd", "efgh", "i"]);
    assert.deepEqual(rows("abcd\n\nef\n", 24, six), ["abcd", "", "ef", ""]);
    assert.deepEqual(rows("a 。b，c", 18, six), ["a 。", "b，c"]);   // 不避头尾、空格不悬挂
    assert.deepEqual(rows("a\u{20000}bc", 12, six), ["a\u{20000}", "bc"]);
    const l = layoutPixel("abcde\n\nf", 12, six);
    assert.deepEqual([l.starts, l.ends], [[0, 2, 4, 6, 7], [2, 4, 5, 6, 8]]);
    assert.deepEqual(layoutPixel("a\u{20000}bc", 12, six).starts, [0, 3]);
    assert.deepEqual(rows("abc", 2, six), ["a", "b", "c"]);   // 再窄一行也至少一个字
  });
  it("文字 → 行（西文 4 个点、汉字 6 个点）：按点数折，不按字数", () => {
    assert.deepEqual(rows("abcdefg", 24, mixed), ["abcdef", "g"]);            // 6 × 4 = 24
    assert.deepEqual(rows("一ab二cd三", 24, mixed), ["一ab二c", "d三"]);       // 6+4+4+6+4 = 24
    assert.deepEqual(rows("一二三abc", 24, mixed), ["一二三a", "bc"]);          // 18+4 = 22，再放 b 就 26
    assert.deepEqual(rows("一二三a四", 24, mixed), ["一二三a", "四"]);          // 剩 2 个点放不下
  });
  it("原文位置 ↔ 点：rowOf / xOf / posAt 互相对得上", () => {
    const text = "一ab二cd三\nxy", l = layoutPixel(text, 24, mixed);
    assert.equal(rowOf(l, 0), 0); assert.equal(rowOf(l, 4), 0); assert.equal(rowOf(l, 5), 1);   // 折行处的位置 = 下一行开头
    assert.equal(rowOf(l, 7), 1); assert.equal(rowOf(l, 8), 2); assert.equal(rowOf(l, text.length), 2);
    assert.deepEqual([0, 1, 2, 3, 4, 5].map((p) => xOf(l, 0, p, mixed)), [0, 6, 10, 14, 20, 24]);
    assert.equal(xOf(l, 1, 6, mixed), 4);
    for (let r = 0; r < l.starts.length; r++) for (let p = l.starts[r]; p <= l.ends[r]; p++) assert.equal(posAt(l, r, xOf(l, r, p, mixed), mixed), p);
    assert.equal(posAt(l, 0, 2, mixed), 0); assert.equal(posAt(l, 0, 3, mixed), 1);   // 左半边 = 字前，右半边 = 字后
    assert.equal(posAt(l, 0, 999, mixed), 5);
  });
  it("字宽：字体里有的照字体，缺字方框盖住的 = 6，别的 = 0；firstUnplaceable 返回头一个不知道宽度的", () => {
    const adv = makeAdvance((cp) => (cp === 0x41 ? 4 : cp === 0x20 ? 4 : cp === 0x3b1 ? 6 : 0));
    assert.deepEqual([0x41, 0x3b1, 0x4e00, 0x3000, 0x09, 0xd55c, 0x1f600].map(adv), [4, 6, 6, 6, 0, 0, 0]);
    assert.equal(firstUnplaceable("A A\n一丁　", adv), null);
    assert.equal(firstUnplaceable("A\tA", adv), "\t");
    assert.equal(firstUnplaceable("A한", adv), "한");
    assert.equal(firstUnplaceable("一😀二", adv), "😀");
    assert.equal(firstUnplaceable("B", adv), "B");
  });
});

const FONT = decodeURIComponent(new URL("../vendor/fonts/pixel.ttf.gz", import.meta.url).pathname);
describe("ui/pixel-glyphs（vendor/fonts/pixel.ttf.gz）" + (existsSync(FONT) ? "" : "（SKIP：没有这份字体）"), () => {
  if (!existsSync(FONT)) return;
  const font = parseTtf(new Uint8Array(gunzipSync(readFileSync(FONT)))), gl = createPixelGlyphs(font);
  const art = (rows) => [...rows].map((b) => [0, 1, 2, 3, 4, 5].map((x) => (b & (1 << x) ? "#" : ".")).join(""));
  it("字体的形状：em = 8 个字像素、每个字都是 6 个字像素宽", () => {
    assert.equal(font.unitsPerEm % 8, 0);
    for (const ch of "一A。永") { assert.equal(font.advance(font.glyphId(ch.codePointAt(0))) * 8 / font.unitsPerEm, 6); assert.equal(gl.adv(ch.codePointAt(0)), 6); }
    assert.equal(gl.adv(0x1f600), 0);
  });
  it("取出来的点阵：「一」有一条 5 格的横、「口」有两横两竖；汉字守在左上 5×7（第 6 列、第 8 行空着）", () => {
    const yi = art(gl.rows(0x4e00)); assert.ok(yi.includes("#####."), yi.join("\n"));
    const kou = art(gl.rows(0x53e3)); assert.ok(kou.filter((r) => r === "#####.").length >= 2 && kou.filter((r) => r === "#...#.").length >= 2, kou.join("\n"));
    for (const ch of "一口永字国的是") { const r = gl.rows(ch.codePointAt(0)); assert.ok(r, ch); assert.equal(r[7], 0, ch); for (const b of r) assert.equal(b & 0b100000, 0, ch); }
  });
  it("字体里没有的码位 → null（调用方画缺字方框）；空格是全空的", () => {
    assert.equal(gl.rows(0x1f600), null); assert.equal(gl.has(0x1f600), false);
    assert.deepEqual([...gl.rows(0x20)], [0, 0, 0, 0, 0, 0, 0, 0]);
    assert.deepEqual(art(TOFU_ROWS)[0], "#####.");
  });
});

const FONT3 = decodeURIComponent(new URL("../vendor/fonts/pixel-3w.ttf.gz", import.meta.url).pathname);
describe("ui/pixel-glyphs（vendor/fonts/pixel-3w.ttf.gz）" + (existsSync(FONT3) ? "" : "（SKIP：没有这份字体）"), () => {
  if (!existsSync(FONT3)) return;
  const font = parseTtf(new Uint8Array(gunzipSync(readFileSync(FONT3)))), gl = createPixelGlyphs(font);
  it("3 宽字体：西文字母数字标点和半角空格占 4 个点，汉字、全角占 6 个点；每个字的宽只会是 4 或 6", () => {
    for (const ch of "Aaz09 .,!?") assert.equal(gl.adv(ch.codePointAt(0)), 4, ch);
    for (const ch of "一永。，　") assert.equal(gl.adv(ch.codePointAt(0)), 6, ch);
    for (let cp = 0x20; cp < 0x3000; cp++) { const a = gl.adv(cp); assert.ok(a === 0 || a === 4 || a === 6, `U+${cp.toString(16)} = ${a}`); }
  });
  it("3 宽的字形守在左边 3 列（第 4 列起空着）", () => {
    for (const ch of "AMWmw08") { const r = gl.rows(ch.codePointAt(0)); for (const b of r) assert.equal(b & 0b111000, 0, ch); }
  });
});
