# vendor/fonts —— 内置字体（兜底）

> created 20260930 · by Claude Fable 5.1 (claude-fable-5-1)

app 的正文字体：编辑器、长图、PDF 嵌字共用这一份。**定位 = 兜底**（user 2026-09-30「还是全量兜底吧，别的语言也兜底，就用全量但是压缩」）：全量字形、不取子集，只做无损压缩。

| 文件 | 是什么 |
|---|---|
| `sans.ttf.gz` | **思源黑体 / Noto Sans SC Regular**（静态 TrueType，glyf 轮廓，31,036 字形）的 gzip。按角色起名、不带品牌：以后换字体只换这个文件 |
| `OFL.txt` | 许可证全文（SIL Open Font License 1.1；版权行在文件头） |
| `pinyin.ttf.gz` | **萌神手写体 Mengshen-Handwritten 2.0**（汉字头上带拼音的注音字体，64,762 字形）的 gzip。**只给导出用**（长图 / PDF），选了才取 |
| `OFL-pinyin.txt` | 萌神的许可证全文（SIL OFL 1.1；文件头抄了字体 name 表里的版权行） |
| `pixel.ttf.gz` / `pixel-tofu.woff2` / `pixel.json` | **TinyChinese**（5×7 像素字体，一直在更新）、缺字方框、版本记录。见最后一节 |

## 出处与制作（可复现）

1. 上游：Google Fonts `google/fonts` 仓 `ofl/notosanssc/NotoSansSC[wght].ttf`（可变字体，wght 100–900，**缺省 100**），提交 `2894aab31764f10f29c421bdfd2340d3b382d384`（2022-12-09「Noto Sans SC hotfix2」）。sha256 `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da`，17,772,300 字节。
2. 定字重：`python3 -m fontTools.varLib.instancer "NotoSansSC[wght].ttf" wght=400 --update-name-table -o NotoSansSC-Regular.ttf`（fontTools 4.66.1）。PDF 嵌字要的是轮廓表里那一套——可变字体的轮廓表存的是缺省字重（极细），所以必须先定成 400。产物 10,595,876 字节，sha256 `2703f0e86f4723cf19a9881c162a76afe4c10ea25e0939b26d5c9b8cd0d9201a`，字体名仍是 Noto Sans SC / Regular（没用保留名「Source」）。
3. 压缩：`gzip -9 -n` → `sans.ttf.gz` 6.3 MB，sha256 `e29b80bf17ad17bbd07b59642a817b04075b5a9001c53f4783e42c82188d575a`。浏览器里 `DecompressionStream("gzip")` 解一次（没有就退 vendored fflate），解出来与第 2 步逐字节相同。

没有取子集、没有删表。

## 覆盖

CJK 基本区 20,976 字（全）、扩展 A 6,582 字（全）——简体 / 繁体 / 日文汉字都在；GB2312 6763 / 6763、Big5 常用 5495 / 5495；假名、注音、拉丁、希腊、西里尔。**没有韩文谚文**（落到系统字体；PDF 里印方框并报数）。

## 许可证

SIL OFL 1.1：可随软件再分发、可修改（本目录做了「定字重」这一处修改）、不得单独售卖字体文件；随附版权行与许可证全文（`OFL.txt`）。保留字体名是「Source」，我们没用。设置页「维护」一节有署名。

## 没走的路（别再提）

- 霞鹜新晰黑：IPA Font License，随 app / 网页分发要给「换回 IPA 原版」的办法，霞鹜自己的嵌入须知不建议做 Web Font（user 看过两条单图后说思源「更舒服」且许可更宽）。
- 取子集到通规 8105（≈3 MB）：user 否决，「全量兜底」。
- WOFF2：再小 30%，但 PDF 嵌字要原始 TTF 表，得另带解码器。

## 萌神手写体（`pinyin.ttf.gz`，2026-10-01 进仓；by Claude Fable 5.1）

user 2026-10-01「萌神拼音也vendor进去吧，导出的时候还蛮需要的」。

1. 上游：GitHub `MaruTama/Mengshen-pinyin-font`，release **`v20260721-150022`**（提交 `1370f59dd5675f58fc99d5bb14e6e7c684286dda`）的资产 `Mengshen-Handwritten.ttf`：19,747,620 字节，sha256 `53087a7b6d57cc782afac793c24162bcdd434a15dfc5db7a183b0e6a5ba28166`，字体自报 Version 2.0。底字 = 小赖字体 Xiaolai + 濑户字体 SetoFontSP。**没有改动**。
   - user 本机试样用的那份（`OneDrive/Lib/Fonts/cute/萌神手写体.ttf`）= 上游 release `1.02` 的同名文件（sha256 `bf99b132…` 逐字节相同）。进仓选 2.0 是因为上游 2026-07 修了拼音数据和 GSUB 的替换表（release 说明：「stop generating corrupted lookup_aalt_1, correct GSUB ss-index mapping and pinyin data」）。
2. 压缩：`gzip -9 -n` → `pinyin.ttf.gz` 12,162,659 字节，sha256 `354bf347aa43f09aae2712bbb329498a39d14af1a413e25088954b424f3d8c6a`。
3. 许可证：SIL OFL 1.1（上游仓库 `LICENSE`，GitHub 标注 OFL-1.1）。字体 name 表里没有许可证字段，版权行是「[萌神PROJECT] Copyright © 2020 mengshen project with Copyright © 2020 LXGW」。设置页「维护」一节有署名。

**它怎么给多音字选读音**（接线的人要知道的三件事）：
- 每个汉字字形自带一个缺省读音的拼音；别的读音是另一个字形（`uniXXXX.ssNN`）。按词选读音靠 GSUB 的 `rclt`（链式上下文替换）。
- **Chromium 的 canvas 画字不做 rclt**（网页正文做；实测 2026-10-01）。iOS Safari 的 canvas 认变体选择符——user 2026-10-01 在 iPhone 上导拼音长图成功。所以长图不能指望浏览器：`src/export/ttf.ts` 自己实现了 rclt（和 HarfBuzz 对 9,289 字语料逐字比过，零差异），再用 cmap 14 的**变体选择符**（U+E01E0 起，每个读音一个）把选好的读音写进文字——canvas 认变体选择符。PDF 直接用选好的字形号。
- 读音对不对取决于字体自带的词表：表里有的词（银行、音乐、朝阳、首都…）选得对，没有的多音字用缺省读音，**可能是错的**（实测「头发很长」的长标成 zhǎng、「重庆」标成 zhòng）。导出给孩子看之前要人过一遍。手动指定读音（在字后面打变体选择符）以后可以做，现在没有入口。

升级这份字体：换文件后跑 `npm test`（`test/pdf.test.mjs` 里有一组 HarfBuzz 录的期望字形号——字形号变了要重录：开发机 `pip install uharfbuzz` 后照测试文件头的说明）。

## 像素字体 TinyChinese（`pixel.ttf.gz` + `pixel-tofu.woff2`，2026-12-07 换；by Claude Fable 5.2）

user 2026-12-07「小黑屋把原来的像素字体换成新的5x7像素字体。这个字体一直在更新所以不应该留旧的」。原来的 Mono8px（8×8，2026-10-01 进仓）整份撤掉，出处记录在 git 历史里。

| 文件 | 是什么 |
|---|---|
| `pixel.ttf.gz` | TinyChinese 暂行版的 TTF（gzip）：格子 6×8、汉字守在左上 5×7，每个字都是 6 像素宽；em = 8 像素、一像素 128 单位、基线在第 7 行底下。编辑器装字体、液晶屏取点阵、PDF 取子集都用这一份 |
| `pixel-tofu.woff2` | 缺字方框：汉字、中文符号、全角区每个码位都指向同一个 5×7 方框。排在像素字体后面，没画的字显示方框、不换成别的字体（user 12-05 在读书那边定的「显示方框」） |
| `pixel.json` | **现在用的是哪一版**：字体版本、字体仓提交号、收了多少字、各文件的 sha256。只记在这一处，由脚本写 |

- **出处**：私有仓 `~/jupyter/20261204 Fonts and Glyphs/20261204 TinyChinese/`，它的 `scripts/build_font.py` 从字模台导出生成 `dist/`。
- **换新版 = 一条命令**：字体仓那边重跑流程之后，这里 `node tools/pull-pixel-font.mjs`（拷 `dist/TinyChinese.ttf` → gzip、拷缺字方框、重写 `pixel.json`），再 build、提交。旧版不留。
- **许可**：汉字字形是作者（fangzhangmnm）自己画的；其余字形取自 k6x8（© 門真なむ，littlelimit.net，原文「Unlimited permission is granted to use, copy, and distribute them, with or without modification, either commercially or noncommercially」）。设置页「维护」一节有署名行。公开范围 = 公开内测（user 12-05 在读书那边定的：以后可以更新或者拿掉）。
- **3 宽那一份（2026-12-08，Claude Fable 5.2）**：`pixel-3w.ttf.gz` = 字体仓 `dist/TinyChinese-3w.ttf`（西文字母数字标点占 4 个字像素，别的字和 5 宽那份一样占 6 个）；同一条命令一起拉，版本同记在 `pixel.json`。
- **怎么用**：排版在 `src/ui/pixel-layout.ts`（一个字像素占整数个物理像素；字号、行高、一行多少个点、每个字多宽都从它和字体出）；正文由 `src/ui/lcd.ts` 按物理像素直接画，不靠浏览器排字的抗锯齿。
