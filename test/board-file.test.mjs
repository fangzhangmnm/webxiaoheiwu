// 白板存成什么样（工单 pictures-2，src/whiteboard/board-file.ts）。created 2026-12-26 by Claude Code（会话 wxhw-kb5）
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it, assert, eq } from "./runner.mjs";
import { crc32 } from "@internal/gallery";
import { BLANK_PNG, readBoard, writeBoard } from "../src/whiteboard/board-file.ts";
import { stripMetadata } from "../src/image/metadata.ts";
import { sniffImageSize, sniffImageType } from "../src/image/policy.ts";

const bytes = (n, seed = 1) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + seed * 17) & 255);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
function chunks(png) {
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength), out = [];
  for (let at = 8; at < png.length;) {
    const n = v.getUint32(at), type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    eq(v.getUint32(at + 8 + n), crc32(png, at + 4, at + 8 + n) >>> 0, `crc of ${type}`);
    out.push({ type, data: png.slice(at + 8, at + 8 + n) }); at += 12 + n;
  }
  return out;
}
describe("白板的文件", () => {
  const deck = bytes(5000), board = writeBoard(BLANK_PNG, { deck, drawn: true, ratio: 2 });
  it("放进去、读回来一样；还是一张好好的 PNG，像素没动", () => {
    const got = readBoard(board);
    assert(got && same(got.deck, deck) && got.drawn, "deck");
    eq(chunks(board).map((c) => c.type).join(), "IHDR,pHYs,wbDK,IDAT,IEND");
    eq(sniffImageType(board), "png"); eq(JSON.stringify(sniffImageSize(board)), JSON.stringify(sniffImageSize(BLANK_PNG)));
    assert(same(chunks(board).find((c) => c.type === "IDAT").data, chunks(BLANK_PNG).find((c) => c.type === "IDAT").data), "pixels changed");
  });
  it("换原稿：旧的不留，密度照旧，「图画过没有」跟着写", () => {
    const next = bytes(300, 4), again = writeBoard(board, { deck: next, drawn: false }), got = readBoard(again);
    eq(chunks(again).map((c) => c.type).join(), "IHDR,pHYs,wbDK,IDAT,IEND");
    assert(same(got.deck, next) && !got.drawn, "deck"); eq(JSON.stringify(got.size), JSON.stringify(readBoard(board).size));
  });
  it("纸上多大：2 倍的图排成一半；没写 = null", () => {
    const { w, h } = readBoard(board).size; assert(Math.abs(w - 0.5) < 1e-3 && Math.abs(h - 0.5) < 1e-3, `${w}x${h}`);
    eq(readBoard(writeBoard(BLANK_PNG, { deck, drawn: false })).size, null);
  });
  it("普通的图、读不通的 = null", () => {
    eq(readBoard(BLANK_PNG), null); eq(readBoard(bytes(100)), null); eq(readBoard(board.slice(0, 60)), null); eq(readBoard(new Uint8Array(0)), null);
  });
  it("贴图时剥 metadata，原稿还在", () => { assert(same(readBoard(stripMetadata(board, "png")).deck, deck), "deck lost"); });
});
describe("白板的包用到才取", () => {
  const src = readdirSync("src", { recursive: true }).filter((f) => f.endsWith(".ts")).map((f) => ({ path: join("src", f), text: readFileSync(join("src", f), "utf8") }));
  const users = (from) => src.filter((f) => new RegExp(`^\\s*(?:import|export)\\s+(?!type\\b)[^;]*from\\s*"${from}"`, "m").test(f.text)).map((f) => f.path).join();
  it("引擎只有 board-window.ts 用；窗口只有 bundle.ts 带", () => { eq(users("@internal/whiteboard"), join("src", "whiteboard", "board-window.ts")); eq(users("[^\"]*board-window\\.ts"), join("src", "whiteboard", "bundle.ts")); eq(users("[^\"]*whiteboard/bundle\\.ts"), ""); });
  it("开机不带，离线壳预缓存", () => {
    const html = readFileSync("index.html", "utf8"), sw = readFileSync("service-worker.js", "utf8");
    assert(!/<script\b[^>]*(?:whiteboard|html2canvas)/i.test(html), "loaded at boot");
    for (const x of ["vendor/html2canvas/html2canvas.min.js", "vendor/internal-css/whiteboard.css", "boardUrl ? [boardUrl]"]) assert(sw.includes(x), `not precached: ${x}`);
  });
  it("随仓的样式和包里的是同一份", () => eq(readFileSync("vendor/internal-css/whiteboard.css", "utf8"), readFileSync("node_modules/@internal/whiteboard/dist/whiteboard.css", "utf8")));
  it("零件库的样式和包里的是同一份，也预缓存了", () => {
    eq(readFileSync("vendor/internal-css/workbench-elements.css", "utf8"), readFileSync("node_modules/@internal/workbench-elements/src/workbench-elements.css", "utf8"));
    assert(readFileSync("service-worker.js", "utf8").includes("./vendor/internal-css/workbench-elements.css"), "not precached");
  });
});
