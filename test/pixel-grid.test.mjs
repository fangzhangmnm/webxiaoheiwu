// 像素字体的格子（src/ui/pixel-grid.ts）和点阵（src/ui/pixel-glyphs.ts）。created 2026-12-07 by Claude Fable 5.2
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { describe, it } from "./runner.mjs";
import { pixelGrid, columnsFor, layoutRows, layoutRowsAt, makeGridCheck, PIXEL_LINE_DOTS } from "../src/ui/pixel-grid.ts";
import { createPixelGlyphs, TOFU_ROWS } from "../src/ui/pixel-glyphs.ts";
import { parseTtf } from "../src/export/ttf.ts";

describe("ui/pixel-grid", () => {
  it("一个字像素 = 整数个物理像素；字号 = 8k ÷ 像素比；行高 = 每档的点数", () => {
    for (const dpr of [1, 1.25, 1.5, 1.75, 2, 3]) for (const scale of [0.85, 1, 1.15, 1.3, 1.5]) for (const dots of Object.values(PIXEL_LINE_DOTS)) {
      const g = pixelGrid({ dpr, basePx: 24, scale, lineDots: dots });
      assert.ok(Number.isInteger(g.k) && g.k >= 1);
      assert.ok(Math.abs(g.fontCss * dpr - 8 * g.k) < 1e-9 && Math.abs(g.cellCss * dpr - 6 * g.k) < 1e-9);
      assert.equal(g.lineDots, dots);
      assert.ok(Math.abs(g.lineCss * dpr - g.lineDots * g.k) < dpr / 64);   // 行高取到 1/64 CSS px
      assert.equal(g.lineCss * 64, Math.round(g.lineCss * 64));
    }
    assert.deepEqual(PIXEL_LINE_DOTS, { 28: 9, 20: 10, 14: 12 });
    assert.equal(pixelGrid({ dpr: 1, basePx: 24, scale: 1, lineDots: 3 }).lineDots, 8);   // 不比字矮
    assert.equal(pixelGrid({ dpr: 1.75, basePx: 24, scale: 1, lineDots: 10 }).k, 5);
    assert.equal(pixelGrid({ dpr: 2, basePx: 16, scale: 1, lineDots: 10 }).k, 4);
  });
  it("一行几格：留半格余量，垫掉的宽度不为负", () => {
    assert.deepEqual(columnsFor(20 * 18 + 9, 18), { cols: 20, padRight: 0 });
    assert.equal(columnsFor(20 * 18 + 8.99, 18).cols, 19);
    const c = columnsFor(371, 18); assert.equal(c.cols, 20); assert.ok(Math.abs(c.padRight - 2) < 1e-9);
    assert.equal(columnsFor(3, 18).cols, 1);
  });
  it("文字 → 行：按换行分段、每段按格数硬切；空段和末尾的换行各算一行；代理对算一个字", () => {
    assert.deepEqual(layoutRows("", 4), [""]);
    assert.deepEqual(layoutRows("abcdefghi", 4), ["abcd", "efgh", "i"]);
    assert.deepEqual(layoutRows("abcd\n\nef\n", 4), ["abcd", "", "ef", ""]);
    assert.deepEqual(layoutRows("a 。b，c", 3), ["a 。", "b，c"]);   // 不避头尾、空格不悬挂
    assert.deepEqual(layoutRows("a\u{20000}bc", 2), ["a\u{20000}", "bc"]);
    assert.deepEqual(layoutRowsAt("abcde\n\nf", 2), { rows: ["ab", "cd", "e", "", "f"], starts: [0, 2, 4, 6, 7] });   // 每行在原文里的起点（光标、选区按它找格）
    assert.deepEqual(layoutRowsAt("a\u{20000}bc", 2).starts, [0, 3]);
  });
  it("占不占一格：字体里有的、缺字方框盖住的 = 占；表情、谚文、制表符 = 不占，返回头一个", () => {
    const check = makeGridCheck((cp) => cp === 0x41 || cp === 0x20);
    assert.equal(check("A A\n一丁　"), null);          // 汉字、全角空格落在缺字方框的区间里
    assert.equal(check("A\tA"), "\t");
    assert.equal(check("A한"), "한");
    assert.equal(check("一😀二"), "😀");
    assert.equal(check("B"), "B");
  });
});

const FONT = decodeURIComponent(new URL("../vendor/fonts/pixel.ttf.gz", import.meta.url).pathname);
describe("ui/pixel-glyphs（vendor/fonts/pixel.ttf.gz）" + (existsSync(FONT) ? "" : "（SKIP：没有这份字体）"), () => {
  if (!existsSync(FONT)) return;
  const font = parseTtf(new Uint8Array(gunzipSync(readFileSync(FONT)))), gl = createPixelGlyphs(font);
  const art = (rows) => [...rows].map((b) => [0, 1, 2, 3, 4, 5].map((x) => (b & (1 << x) ? "#" : ".")).join(""));
  it("字体的形状：em = 8 个字像素、每个字都是 6 个字像素宽", () => {
    assert.equal(font.unitsPerEm % 8, 0);
    for (const ch of "一A。永") assert.equal(font.advance(font.glyphId(ch.codePointAt(0))) * 8 / font.unitsPerEm, 6);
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
