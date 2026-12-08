#!/usr/bin/env node
// 把字体仓里最新一版的像素字体拉进 vendor/fonts/。created 2026-12-07 by Claude Fable 5.2
//   user 12-07「小黑屋把原来的像素字体换成新的5x7像素字体。这个字体一直在更新所以不应该留旧的」「记得取最新的字模」。
//   方向 = 小黑屋来拉（字体仓不推）。字体仓那边先跑它自己的 scripts/build_font.py，这里只拷 dist/ 里现成的三样：
//     TinyChinese.ttf        → vendor/fonts/pixel.ttf.gz   （gzip；编辑器装字体、PDF 取子集都要原始 TTF 表）
//     TinyChinese-3w.ttf     → vendor/fonts/pixel-3w.ttf.gz（3 宽那一份：西文占 4 个字像素，别的字同上；2026-12-08 加，Claude Fable 5.2）
//     TinyChinese-Tofu.woff2 → vendor/fonts/pixel-tofu.woff2（缺字方框，原样；两份字体共用）
//     BUILD.txt + 字体仓的提交号 + 各文件的 sha256 → vendor/fonts/pixel.json（现在用的是哪一版，只记在这一处）
//     字体仓 scripts/build_font.py 里的 TOFU_RANGES（缺字方框盖住哪些码位）→ src/pixel-font.gen.ts（程序要知道哪些字占一格）
//   用法：node tools/pull-pixel-font.mjs [字体仓 TinyChinese 的路径]
//   同一版字体跑几次，三个文件逐字节一样。
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(process.argv[2] ?? join(here, "../../../20261204 Fonts and Glyphs/20261204 TinyChinese"));
const dist = join(repo, "dist"), out = join(here, "../vendor/fonts");
for (const f of ["TinyChinese.ttf", "TinyChinese-3w.ttf", "TinyChinese-Tofu.woff2", "BUILD.txt"]) if (!existsSync(join(dist, f))) { console.error(`[pull-pixel-font] missing ${join(dist, f)}`); process.exit(1); }

const sha = (b) => createHash("sha256").update(b).digest("hex");
const git = (...a) => execFileSync("git", ["-C", repo, ...a], { encoding: "utf8" }).trim();
const dirty = git("status", "--porcelain", "--", "dist").length > 0;
if (dirty) console.warn("[pull-pixel-font] warning: the font repo has uncommitted changes under dist/ — the commit recorded below does not describe these bytes");

const ttf = readFileSync(join(dist, "TinyChinese.ttf")), tofu = readFileSync(join(dist, "TinyChinese-Tofu.woff2")), build = readFileSync(join(dist, "BUILD.txt"), "utf8");
const ttf3 = readFileSync(join(dist, "TinyChinese-3w.ttf")), gz3 = gzipSync(ttf3, { level: 9 });
const gz = gzipSync(ttf, { level: 9 });   // Node 写的 gzip 头没有时间戳、没有文件名：同样的字节进来，出去的也一样
writeFileSync(join(out, "pixel.ttf.gz"), gz);
writeFileSync(join(out, "pixel-3w.ttf.gz"), gz3);
writeFileSync(join(out, "pixel-tofu.woff2"), tofu);
const info = {
  font: "TinyChinese",
  version: (build.match(/^TinyChinese\s+(\S+)/m) ?? [])[1] ?? "unknown",
  sourceCommit: git("rev-parse", "--short", "HEAD") + (dirty ? "+uncommitted" : ""),
  build: build.trim().split("\n"),
  files: {
    "pixel.ttf.gz": { bytes: gz.length, sha256: sha(gz), from: "dist/TinyChinese.ttf", fromSha256: sha(ttf) },
    "pixel-3w.ttf.gz": { bytes: gz3.length, sha256: sha(gz3), from: "dist/TinyChinese-3w.ttf", fromSha256: sha(ttf3) },
    "pixel-tofu.woff2": { bytes: tofu.length, sha256: sha(tofu), from: "dist/TinyChinese-Tofu.woff2" },
  },
};
// 缺字方框盖住的码位：字体仓的构建脚本里写着（woff2 这边不解包，直接读它的定义；读不到就停，不猜）
const script = readFileSync(join(repo, "scripts/build_font.py"), "utf8");
const m = script.match(/^TOFU_RANGES\s*=\s*\[(.*)\]\s*$/m);
if (!m) { console.error("[pull-pixel-font] cannot find TOFU_RANGES in the font repo's scripts/build_font.py"); process.exit(1); }
const ranges = [...m[1].matchAll(/\(\s*(0x[0-9A-Fa-f]+)\s*,\s*(0x[0-9A-Fa-f]+)\s*\)/g)].map((r) => [Number(r[1]), Number(r[2])]);
if (!ranges.length) { console.error("[pull-pixel-font] TOFU_RANGES is empty or in an unexpected shape"); process.exit(1); }
info.tofuRanges = ranges.map(([a, b]) => [a.toString(16).toUpperCase(), b.toString(16).toUpperCase()]);
writeFileSync(join(out, "pixel.json"), JSON.stringify(info, null, 2) + "\n");
writeFileSync(join(here, "../src/pixel-font.gen.ts"),
  `// 生成物，勿手改：node tools/pull-pixel-font.mjs 写的（像素字体换版时跟着变）。\n` +
  `/** 现在随 app 发的像素字体是哪一版（vendor/fonts/pixel.json 同一个数）。 */\n` +
  `export const PIXEL_FONT_VERSION = ${JSON.stringify(info.version)};\n` +
  `/** 缺字方框字体盖住的码位区间（闭区间）。像素字体里没有、但落在这里面的字 = 一个方框，照样占一格。 */\n` +
  `export const PIXEL_TOFU_RANGES: readonly (readonly [number, number])[] = [${ranges.map(([a, b]) => `[0x${a.toString(16).toUpperCase()}, 0x${b.toString(16).toUpperCase()}]`).join(", ")}];\n`);
console.log(`[pull-pixel-font] TinyChinese ${info.version} @ ${info.sourceCommit}`);
for (const [n, f] of Object.entries(info.files)) console.log(`  ${n}  ${f.bytes} bytes  sha256 ${f.sha256}`);
