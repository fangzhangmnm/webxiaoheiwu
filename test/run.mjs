// 跑全部测：`npm test`（node 直跑 .ts：node 24 strip-types）。新测文件在这里 import 一行即可。created 2026-09-03 by Claude Fable 5.1
import "./doc-model.test.mjs";
import "./no-browser-assist.test.mjs";   // 2026-12-07 全 app 关掉浏览器 / 插件拿走正文的辅助
import "./zh-punct.test.mjs";
import "./egress-redact.test.mjs";   // 2026-11-12 出口关：黑匣子 / 横幅写之前地址截到主机、密钥参数抹掉（统筹重审裁定二）
import "./gate-faces.test.mjs";   // 2026-11-12 锁屏位的面：问人的先来先答、一个不丢；转圈的让位不悬着（统筹重审裁定四；性质测试）
import "./ime-fuzzy.test.mjs";   // 2026-10-19 模糊音：十对开关 → RIME 方案补丁
import "./rime-userdb.test.mjs";   // 2026-11-03 D3：RIME 词库字节读写
import "./enc-dict.test.mjs";      // 2026-11-03 D3：加密词库的规矩
import "./redline-guard.test.mjs";
import "./i18n-and-assets.test.mjs";
import "./sw-strategy.test.mjs";
import "./crypto-state.test.mjs";
import "./remember-password.test.mjs";   // 2026-10-17 在这台设备上记住密码（≤ 30 天）
import "./password-form.test.mjs";   // 2026-10-21 口令面板 = 真表单（密码管理器能记能填）
import "./ime-memory-only.test.mjs";   // 2026-11-03 加密稿学到的词只进内存 + 先封再存
import "./cloud-gate.test.mjs";   // 2026-11-03 网盘闸门：状态机 + 结构守卫（家族设计稿 cloud-gate §7 §8）
import "./push-consent.test.mjs";   // 2026-10-21 只在本机的稿：登录 / 回线后问一次再补传；2026-11-04 D4 改成三种分
import "./cloud-return.test.mjs";   // 2026-11-04 D4 回来时没传的分三种（纯函数）
import "./share-platform.test.mjs";   // 2026-11-09 F-111 黑匣子分享：只给手机 / 平板，桌面下载
import "./open-swap.test.mjs";   // 2026-11-10 换稿：名字和内容同一步换（结构守卫；行为在 e2e「换稿」）
import "./asr.test.mjs";
import "./storage-whitelist.test.mjs";
import "./csp-guard.test.mjs";   // 2026-10-17 CSP 不许悄悄放松
import "./deploy-list.test.mjs";   // 2026-10-17 新根文件要进部署清单
import "./project-format.test.mjs";
import "./project-migrate.test.mjs";   // 2026-10-21 格式版本纪律：拍子 / 三级语义 / 迁移链
import "./project-fixtures.test.mjs";   // 2026-10-21 冻结样本语料
import "./project-graph.test.mjs";
import "./project-session.test.mjs";
import "./project-naming.test.mjs";
import "./page-path.test.mjs";   // 2026-12-01 页的身份 = 路径（契约 ai-docs/20261201-path-identity-contract.md）：路径的纯函数
import "./page-date.test.mjs";
import "./toc-rows.test.mjs";   // 2026-12-29 目录浮窗的行
import "./name-input.test.mjs";   // 2026-12-24 人打的名字 → 页的文件名（.txt / .md）
import "./project-cadence.test.mjs";   // 2026-09-10 ADR-0015 书的落盘节律
import "./z-index.test.mjs";
import "./formula-edit.test.mjs";   // 2026-12-24 公式编辑的动作和光标
import "./formula-dress.test.mjs";   // 2026-12-24 排好的式子里每个字归原文哪一项
import "./formula-keys.test.mjs";   // 2026-12-24 公式键盘的表、实体键盘的映射、修饰键
import "./code-words.test.mjs";   // 2026-12-25 写代码的键：语言数据、候选里的词（工单 keyboard 第 11、12 刀）
import "./image.test.mjs";
import "./book-cover.test.mjs";   // 2026-09-29 书库封面印书名 + 日期前缀两种写法
import "./long-image.test.mjs";   // 2026-09-30 长图排版：折行 / 避头尾 / 切片（纯函数）
import "./paper-marks.test.mjs";   // 2026-12-24 稿纸的四种样子：认值 + 导出时一行底下画什么（工单 markdown-epoch 第 13 刀）
import "./pdf.test.mjs";
import "./cover-title.test.mjs";
import "./markdown-tree.test.mjs";   // 2026-10-23 TXT 导出 = markdown 树（页名分级 + 正文标题加级 / 转义 / 原样）
import "./markdown-compile.test.mjs";   // 2026-12-24 Markdown 的编译：原文 → 每个字的去向 + 行的角色（工单 markdown-epoch 第 4 刀）
import "./markdown-view.test.mjs";   // 2026-12-24 排好版的 Markdown 页：地址认页、行首多宽、两个包用到才取、两个编辑面不同时活着（工单 markdown-epoch 第 5、7 刀）
import "./markdown-readdress.test.mjs";   // 2026-12-25 页改名、搬家之后正文里的地址跟着
import "./figures.test.mjs";   // 2026-12-26 正文里的贴图：哪些算配图、侧栏和翻页
import "./board-file.test.mjs";   // 2026-12-26 白板存成什么样、包用到才取（工单 pictures 第 2 刀）
import "./markdown-indent.test.mjs";   // 2026-12-25 Markdown 页的四个键：回车、退格、Tab、Shift+Tab（工单 markdown-paper 第 3 刀）
import "./math-at.test.mjs";   // 2026-12-24 光标在哪条公式里、写到一半的公式怎么补全（工单 markdown-epoch 第 6 刀）
import "./math-source.test.mjs";   // 2026-12-24 改过的公式写回原文（工单 keyboard 第 2 刀）
import "./embed-text.test.mjs";   // 2026-09-30 PDF 引擎：TTF 解析 / 子集 + PDF 结构（要一款真字体，没有就 SKIP）
import "./pip.test.mjs";   // 2026-10-24 小窗高度收成整行
import "./adv-paragraphs.test.mjs";   // 2026-10-25 对话框模式：段落模型（纯函数）
import "./adv-speaker.test.mjs";   // 2026-10-26 逐段：说话人识别（纯函数）
import { run } from "./runner.mjs";
console.log("\n  WebXiaoHeiWu —— app 域测试（store 契约在 internal-store/test/）\n");
await run();
import "./first-frame-watchdog.test.ts";   // 2026-09-09 首帧看门狗（从 WeebPaint 搬）
import "./sw-redirect.test.mjs";   // 2026-10-14 离线壳：跳转响应原样交回（家族周账 F-28）
import "./e2e-sync-areas.test.mjs";   // 2026-11-10 测试分档：端到端同步场景的分区表（漏登记 = 红）
import "./pixel-layout.test.mjs";   // 像素字体的排版（整数个物理像素、按点宽硬折行、原文位置和点互查）和从字体取的点阵、字宽
