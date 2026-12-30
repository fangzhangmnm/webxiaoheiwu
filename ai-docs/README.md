# 小黑屋项目地图

> GPT-6（小版本、变体未知）· Codex · 2026-12-25，更新原 v0.0.82 索引。据本仓 `dc1bac8` 的代码、工单和后续取代旧决定的 ADR 整理。路径从仓根算。入口在 [AGENTS.md](../AGENTS.md)。

## 接哪一件事

工单的表、题头和正文一起看。表写本单前置，题头还可能有跨单先后。不要从下表顺序或旧版本说明推断当前派工。

| 如果是 | 先翻哪份 |
| --- | --- |
| 一行为什么属于这一段、缩进、回车、Tab、退格 | [稿纸重审](workorders/markdown-paper.md)的读法、八行样稿和施工要求。产品选择的依据见 [Markdown 纪元](workorders/markdown-epoch.md)「编辑原则」及后续修订 |
| 成品和编辑面、原文切换、纸纹、对格、像素屏和导出 | [Markdown 纪元](workorders/markdown-epoch.md)。行首和归属的后续改动查稿纸重审 |
| 公式输入、键面、中文选字、两种键盘切换 | [新键盘](workorders/keyboard.md)及[设计稿](20261224-wxhw-keyboard-design.md)，Markdown 记号和写代码看[写代码的键面](20261225-code-keyboard-design.md)。与稿纸重审的前置要核对两张单的题头 |
| 口述写作、回听、校字 | [录音纪元](workorders/voice-origin.md)。识别方式与录音去向分别看 [ADR-0020](adr/0020-voice-policy.md) 和[现行外接范围](20261225-standing-rules.md#黄线区) |
| 正文里的图、白板、公式里放图 | [正文里的图和白板](workorders/pictures.md)，大小和配图的规矩见 [ADR-0013](adr/0013-image-pages-and-slimming-funnel.md) |
| 浏览器后退 | [浏览器的后退](workorders/browser-back.md) |
| 改加密密码、文件夹里的稿没换 | [改密码时文件夹里的稿](workorders/rekey-folders.md) |
| 还没排的想法 | [愿望单](20261001-wishlist.md)。按每条自己的状态读 |

## 从哪里进代码

[app.ts](../src/app.ts) 把书库、单篇稿、书、输入和显示接在一起。先看要改的那一行，再按需要追调用方。原文行号指[切换前的完整入口](20261225-claude-md-archive.md)，按行查历史，不当作今天的指令。

| 要改什么 | 代码和验证入口 | 决定或原文 |
| --- | --- | --- |
| 稿纸读法和显示 | `src/markdown/` 下 `compile.ts` 调 `blocks.ts` 和 `dialect.ts`。宽度在 `lead.ts`，四个键的规则在 `indent.ts`，原文那边接在 `source-keys.ts`，切换在 `view-host.ts`，画在 `view.ts` 和 `edit.ts`。查 `test/markdown-{compile,view,indent}.test.mjs` 和 `probe/md-*` | [原 7–21](20261225-claude-md-archive.md#L7) |
| 公式 | `src/formula/` 的 `edit.ts`、`field.ts`、`keys.ts`、`keyboard.ts` 分管动作、单条编辑、键位和键面。接稿纸看 `src/markdown/edit-formula.ts`、`math-source.ts`。查 `probe/formula-*`、`probe/md-formula/` | [原 8](20261225-claude-md-archive.md#L8) · [原 11–15](20261225-claude-md-archive.md#L11) |
| 写代码的键 | `src/code/languages.ts` 是每种语言一份的数据，`words.ts` 找候选词。接在 `src/input/dock.ts`、`soft-keyboard.ts`。查 `test/code-words.test.mjs`、`probe/code-keys/` | [写代码的键面](20261225-code-keyboard-design.md) |
| 按键、组字和候选 | `src/input/` 的 `field.ts`、`pipeline.ts`、`dock.ts`、`soft-keyboard.ts`。RIME 看 `src/ime.ts`，单行输入看 `src/ui/text-field.ts`。记得覆盖 Quest 和触屏 | [原 84–92](20261225-claude-md-archive.md#L84) · [原 99–110](20261225-claude-md-archive.md#L99) · [原 128–131](20261225-claude-md-archive.md#L128) |
| 纸张、字形和液晶屏 | `src/ui/paper.ts` 量纸，`pixel-layout.ts` 算字宽与折行，`lcd.ts` 画，`styles.css` 管样式。查 `test/pixel-layout.test.mjs` | [纸面决定](20260929-paper-sheet-proposal.md) · [像素排版复盘](20261208-handoff-typesetting-engine-rewrite.md) · [原 22–30](20261225-claude-md-archive.md#L22) |
| 逐段、小窗、参考窗 | `src/adv/`、`src/pip.ts`、`src/reference-host.ts`。逐段已取代打字机方案。参考窗用共享库，书内引用跟着页路径走 | [逐段](20261026-adv-dialog-box.md) · [小窗设计](20261024-mini-window-proposal.md) · [ADR-0016](adr/0016-references-directory-in-book-zip.md) · [原 67](20261225-claude-md-archive.md#L67) |
| 文档名、页树、封面和图片 | `src/identifiers.ts`、`src/docs.ts` 管文档。`src/project/` 的 `page-path.ts`、`graph.ts`、`format.ts`、`migrate/` 管书内页。图片看 `src/image/`、`src/ui/book-cover.ts` | [命名](adr/0007-filename-is-management-handle-not-title.md) · [路径契约](20261201-path-identity-contract.md) · [ADR-0019](adr/0019-page-identity-is-path.md) · [原 96–98](20261225-claude-md-archive.md#L96) |
| 导出 | `src/app.ts` 选范围，`src/export/` 管 TXT、PDF、长图。整本不含散页，隐藏的支剪掉。点名导出本页或本支时起点一定出，子页照隐藏规则。编辑和导出的行宽分别记 | [导出](20260930-export-epoch-proposal.md) · [原 64–66](20261225-claude-md-archive.md#L64) · [原 111–127](20261225-claude-md-archive.md#L111) |
| 换稿、冲突与恢复 | `src/editor.ts` 管单篇，`src/project/mode.ts`、`session.ts` 管书，`src/rescue.ts` 管留底。先查 `test/open-swap.test.mjs`、`probe/open-swap/`、`test/e2e-sync/` | [原 40–41](20261225-claude-md-archive.md#L40) · [原 139](20261225-claude-md-archive.md#L139) |
| 网盘、离线壳、外发 | `src/app-store.ts`、`gallery-host.ts`、`cloud-gate.ts`、`cloud-return.ts`、`egress-redact.ts`，仓根 `service-worker.js`。核对 [文件与同步](20261225-standing-rules.md#文件与同步)及[持久层白名单](20261225-standing-rules.md#持久层白名单) | [下载失败](20261112-content-download-failure-repair-plan.md) · [原 37–46](20261225-claude-md-archive.md#L37) |
| 加密、设备记忆、输入隐私 | `src/encryption.ts`、`crypto-state.ts`、`remember-password.ts`、`enc-dict.ts`、`no-browser-assist.ts`。查 [加密与写作隐私](20261225-standing-rules.md#加密与写作隐私) | [ADR-0005](adr/0005-per-file-password-save-uses-opening-key.md) · [ADR-0017](adr/0017-device-remembers-password.md) · [原 70–77](20261225-claude-md-archive.md#L70) |
| 本机听写 | `src/voice/local.ts` 接麦克风，`src/asr/engine.ts`、`worker.ts` 加载模型和解码，`tools/gen-asr-packs.mjs` 生成清单 | [离线方案](20260903-offline-voice.md) · [原 144](20261225-claude-md-archive.md#L144) |

## 查旧决定

[ADR 目录](adr/)保留历次决定和否决。[9 月的架构图](20260903-v2-architecture.md)和 5 月旧文只供查沿革。例子有三处容易读反。

- [ADR-0006](adr/0006-one-level-folders.md) 的一层夹被 [ADR-0011](adr/0011-nested-folders-supersede-0006.md) 取代。书内页怎么重名另看 ADR-0019。
- [ADR-0014](adr/0014-schema-v2-trunk-tree-plus-links.md) 的树位置已变。路径用 ADR-0019，写出版本查 [FORMAT](../src/project/migrate/index.ts)。
- [打字机提案](20261024-typewriter-mode-proposal.md)已撤。小窗和逐段都已有实现，历史提案里的「没写代码」只描述提案当日。

旧文里写「本仓 CLAUDE.md 某版本」时，按版本或行号查 `20261225-claude-md-archive.md`。该文件是 `dc1bac8:CLAUDE.md` 的原件，保留原署名，后续不改。历史说明和当前工单不一致，回原单修订和 Git 核实。
