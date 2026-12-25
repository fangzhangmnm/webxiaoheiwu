# 小黑屋现行规矩

> GPT-6（小版本、变体未知）· Codex · 2026-12-25。按用户要求从本仓 `dc1bac8` 的旧入口整理，核对了相关工单、ADR、源码和守卫。下文是转述。标「原」的链接跳到旧文对应行，供查原话、例外和缘由。旧文中的版本、待办和发布记录止于当时。

## 开工

- 守住作者的字。换显示、挪光标、锁稿、打开旧稿不顺手改原文。换稿不能把上一份的字存到下一份名下。存不上就明说，保留救稿出口。[原 40–41](20261225-claude-md-archive.md#L40) · [Markdown 纪元「编辑原则」](workorders/markdown-epoch.md)
- 浏览器、系统和插件的默认写作辅助全应用关闭。加密稿的副产品只以密文落盘。别让日志、报错或分享带出密钥和签名地址。[原 37](20261225-claude-md-archive.md#L37) · [原 44–45](20261225-claude-md-archive.md#L44) · [原 163–171](20261225-claude-md-archive.md#L163)
- 动存储、同步、离线壳或书库前先读家族根 `20260601 MyPWAPatterns/docs/MASTER.md` 的 §A。改 store 或同步引擎、新开派生缓存、新接外部服务须有相应用户批准。下列白名单只说明应用可做什么，不授权 AI 接触私人资料。
- 用第三方服务或向第三方上传数据，遵守[黄线区](#黄线区)的统一披露和开关规则。浏览器和输入框自带的服务也算。

## 稿纸与输入

| 要动的地方 | 要守住的事 | 出处 |
| --- | --- | --- |
| Markdown 读法 | 每行归上面最近的、列更小的那行。无惰性续行，四格缩进也能写正文。行首空白和记号保留，编号照原文。块由 `readBlocks` 读，行内用 Lezer。行首、折行、Home 共用 `lead.ts`。规范以外的例子在 `test/markdown-compile.test.mjs` 交代差异 | [稿纸重审](workorders/markdown-paper.md) · [原 7](20261225-claude-md-archive.md#L7) |
| 显示与选区 | 缺省所见即所得，设备键 `mdEdit=source` 才选原文。锁只管写入。像素字体、逐段、小窗仍看原文。状态变化走 `syncMarkdown`，焦点走 `focusWriting` / `writingFocused`。局部替换走 `replaceRange`，整篇换字通知 `onTextLoaded` 并清旧撤销。明文不留在已收掉的 DOM 里 | [原 9](20261225-claude-md-archive.md#L9) · [原 12](20261225-claude-md-archive.md#L12) · [显示切换](../src/markdown/view-host.ts) |
| 公式 | 原文管内容。用 `mathSource` 只换那一截并复核，不把显示盒子的 TeX 盖回去。画不出或对应不上就让人改原文。稿纸管撤销，外部换稿或改选区时收起公式，不写回旧内容。探针有入口不代表产品已开放 | [原 8](20261225-claude-md-archive.md#L8) · [原 11](20261225-claude-md-archive.md#L11) · [键盘工单](workorders/keyboard.md) |
| 新编辑面、输入法 | 取得焦点前登记 `Field`。输入管线、键盘停靠只认接口，不直读文本框。正文判定用 `isBody`。软硬键走同一编辑动作。保留 `EditorView.EDIT_CONTEXT = false`。系统组字中 Enter / Esc 不作命令，密码框不走内置输入法 | [原 10](20261225-claude-md-archive.md#L10) · [原 84–92](20261225-claude-md-archive.md#L84) · [Field](../src/input/field.ts) |
| 键盘与语音 | 内置输入法默认开，系统键盘是设备选择。Shift 单击切中英。语音默认左 Ctrl 按住，250 ms 门槛，可选 CapsLock 或禁用。没语音包不碰麦克风。开录先 `voiceToBody()`，加密稿也能离线听写 | [原 141](20261225-claude-md-archive.md#L141) · [原 104–110](20261225-claude-md-archive.md#L104) |
| 纸面与像素 | 字号是锚，窄屏减少每行字数。纸纹与排版只共享尺寸，稿纸风格和上下对行独立。整张纸由 `main.surface` 滚动。像素字体按点宽排，折行、光标和选区用同一份结果。加密和云状态保持可见 | [原 16](20261225-claude-md-archive.md#L16) · [原 24–25](20261225-claude-md-archive.md#L24) · [原 100](20261225-claude-md-archive.md#L100) |
| 逐段与小窗 | 逐段是普通文本框，改的是正文里的一段。默认单回车分段，换段清段内撤销。说话人标记仍在原文。小窗是另一个 document，也要保护输入和焦点。旧打字机方案已撤 | [原 48–56](20261225-claude-md-archive.md#L48) · [原 59–61](20261225-claude-md-archive.md#L59) |

## 书页和界面

- 作品的修改锁跟着作品走。书的改动经 [session.ts](../src/project/session.ts) 的 `assertMutable`。跳转、滚动不标脏，书级偏好改了要标脏。普通打开落在开头。章节名失焦或回车才提交，组字未结束不交。[原 75](20261225-claude-md-archive.md#L75) · [原 81](20261225-claude-md-archive.md#L81) · [原 84](20261225-claude-md-archive.md#L84)
- 改名默认保留种类。明确换 `.txt`、`.md` 时走改名路径，只换后缀，正文原字节保留。书中判断正文用 `isTextPage`，单篇用 `textKind` 或 `editor.kind()`。图片仍按图片处理。[原 18](20261225-claude-md-archive.md#L18) · [原 20](20261225-claude-md-archive.md#L20)
- 图层次序用 `styles.css` 顶部的 `--z-*`，层内小序 0–3 例外。小窗只点名隐藏元素，保留纸面的量尺。小窗开着时父页的 `beforeunload` 是已批准的例外。[守卫](../test/z-index.test.mjs) · [原 60](20261225-claude-md-archive.md#L60)
- 插图、封面、导出分别看[项目地图](README.md#从哪里进代码)。工作台仍能看到隐藏页。按范围导出时区分点名的页和随父页带出的子页。TXT 标题按页加级，另可选转义或原样。[原 64](20261225-claude-md-archive.md#L64) · [原 122](20261225-claude-md-archive.md#L122) · [原 126](20261225-claude-md-archive.md#L126)

## 文件与同步

- 书库支持嵌套文件夹，早先「只一层」已由 [ADR-0011](adr/0011-nested-folders-supersede-0006.md) 取代。书内树按[路径契约](adr/0019-page-identity-is-path.md)走，改名、移动、废弃要带子树。立项日期取页名前八位，修改时间另算。日期收起来时别把显示名存回去。[原 31–36](20261225-claude-md-archive.md#L31)
- 单篇稿和书同一时刻只有一方管正文框。身份与字同一步换，旧的异步读取到达时作废。云端替掉本地后禁止旧内容写回原名。快进前核对未落盘的字并冻结输入，重载在保存链之外。库备份没收住的新增文字走 `rescue.ts`。冲突由库出面、保留输家，备份箱由 gallery 管。[原 40–41](20261225-claude-md-archive.md#L40) · [原 139](20261225-claude-md-archive.md#L139) · [换稿守卫](../test/open-swap.test.mjs)
- 本机保存和推云分开。切页先落盘。推云停笔 15 秒、连续写 30 秒，闲置 2 分钟锁屏，醒来先核对云端。不要把干净的稿变成待传。排队中和正在保存的改动也算。核对失败不能说已是最新。登录、回线、解锁先快进再推，离线选择只在内存里。等人回答的框排队，进度罩不能顶掉它。[节律](../src/config.ts) · [原 37](20261225-claude-md-archive.md#L37) · [原 43](20261225-claude-md-archive.md#L43) · [原 135–139](20261225-claude-md-archive.md#L135)
- 回来补传只走 `settleReturn`。全是传过的脏稿可续传，混有从没传过的待传稿就先问，没同意不整批推。干净的本机稿不算。旧文末尾「零调用 pushAll」已被 11 月 4 日的决定取代。[分法](../src/cloud-return.ts) · [守卫](../test/push-consent.test.mjs) · [旧说原 212](20261225-claude-md-archive.md#L212)
- 不信任远端文件名。数据操作只经 `src/app-store.ts`，`src/identifiers.ts` 只取身份纯函数。加密从 `src/encryption.ts` 接。禁止深引库内部。冲突不做末写胜出。删除进回收站，未同步改动不得驱逐。[构建检查](../scripts/build.sh) · [原 80](20261225-claude-md-archive.md#L80) · 家族 MASTER §A

## 加密与写作隐私

- 加密可在新建时决定，首次落盘前封好。每篇可有独立口令，保存沿用打开时那把。换钥匙显式，错密码不改文件。转加密不改名。只记用户在本机勾选的当前密码，最长 30 天。闲置锁屏不清，主动锁定、退出、重置按[设备记密码的决定](adr/0017-device-remembers-password.md)执行。[口令契约](adr/0005-per-file-password-save-uses-opening-key.md) · [原 140–141](20261225-claude-md-archive.md#L140)
- 加密稿的留底、崩溃副本、词库都不能落明文。加密词库用图库口令，和明文词库分开。没有图库口令就只留内存。加密稿另存保留加密。取明文要显式选择并在下载前说明，不能要求先在书库解除加密。[原 44–45](20261225-claude-md-archive.md#L44) · [词库实现](../src/enc-dict.ts)
- 全应用防浏览器、系统和插件取字。保留 `index.html` 初始属性和 [shieldDocument](../src/no-browser-assist.ts) 对主页面、小窗和动态输入框的保护，禁用写作预测、改写、拼写、翻译等。口令表单的密码管理器属性保留。网页管不到浏览器自身菜单。报错、诊断对外之前过 [redactForEgress](../src/egress-redact.ts)。[原 163–171](20261225-claude-md-archive.md#L163)

## 持久层白名单

仓主 9 月 3 日要求显式登记。[原 146–161](20261225-claude-md-archive.md#L146)保留原表和设备键沿革。改范围同步本表、[storage-whitelist](../test/storage-whitelist.test.mjs) 和 [redline-guard](../test/redline-guard.test.mjs) 的相应检查。登记已有用途不代表可以新增数据库。

| 谁能碰 | 用途和限制 |
| --- | --- |
| `@internal/store`、`vendor/msal/msal-browser.min.js` | 库管理稿件、偏好、同步和登录缓存。应用不直连 MSAL，不改 `webxiaoheiwu` 命名空间 |
| `@internal/gallery`、`@internal/encryption` | 分别管可再生的 `webxiaoheiwu-thumbs` 和用户选择的 `webxiaoheiwu-remember`。配置在 `src/config.ts`，记密码接线见 `LIB_HANDLES` |
| `src/device-kv.ts` | 设备标量唯一 localStorage 入口，带命名空间。输入法、键盘、显示选择按设备记。退役键不顺手删 |
| `service-worker.js`、`src/pwa-shell.ts` | 离线壳。激活时开发版 `xiaoheiwu-dev-` 和正式版的缓存分开。强刷只动本应用壳和当前作用域的 SW，不清模型库 |
| `src/asr/worker.ts` | 家族共享的 `pwa-models` 模型缓存 |
| `src/factory-reset.ts` | 还原出厂按确认范围清本应用命名空间、RIME、记密码、缩略图、壳和本应用认得的模型。未同步稿先提示。其他应用的包保留 |
| `vendor/my-rime/worker.js`、`vendor/my-rime/dist/rime.js` | RIME 的 IDB 与 IDBFS，含词典缓存、模糊音配置。旁边的 `worker-guard.js` 只控制写回。旧表标「user 追认待记」，不推断已追认 |

## 黄线区

**小黑屋使用第三方服务或向第三方上传数据时，用户和开发者都要能在一处看清用的是谁的服务、何时把什么数据交给谁、用来做什么，并能在那里开启或关闭相应的服务或上传。披露、开关和实际调用共用同一份配置。**

第三方服务和数据去向要查全，包括浏览器、系统、插件和依赖代为调用的服务，尤其是浏览器自带的语音识别和文本框里自动介入的 AI 补全。

> GPT-6（小版本、变体未知）· Codex · 2026-12-25。据仓主本轮决定整理，仅适用于小黑屋。[原意与沿革](adr/0020-voice-policy.md) · [仓主原话](workorders/project-entry.md#第-3-刀)

外接新域名、服务或 API 要先获用户明确批准，再登记并核对 [CSP](adr/0018-content-security-policy.md) 和 [网络守卫](../test/redline-guard.test.mjs)。[原 173–180](20261225-claude-md-archive.md#L173)记当时的范围。家族硬规则 6、7 仍适用。

| 已批准的服务 | 授权范围 |
| --- | --- |
| OneDrive | 只经 `@internal/store`，个人微软账号 `/consumers`，仅 `Files.ReadWrite.AppFolder`。同步稿件和偏好 |
| 语音模型源 | `src/asr/worker.ts` 只读 GET 取模型分片，按内嵌清单逐片校验。默认源看 `src/config.ts` 的 `MODEL_SOURCE_DEFAULT`，允许用户选择镜像 |

仓主于 2026-12-25 废止「只能本机识别」与「语音字节绝不离开设备」，见 [ADR-0020](adr/0020-voice-policy.md)。当前听写仍在本机，未接系统或云识别服务，未开录音上传。旧云语音凭据不读不删。录音上传的设想见[录音工单第 6 刀](workorders/voice-origin.md#第-6-刀)。
