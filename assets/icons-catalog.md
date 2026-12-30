# 本 app 的图标

72 icons · 提取自家族图标库 `../../../../20260708 SVG Icons/icons.svg` · 由 `extract-icons.py` 生成，别手改。

用法：把 sprite 整段内联到 `<body>` 顶部，然后按 id 引用；
⚠ sprite 根自带的隐藏样式（1×1 + `opacity:0`）别换成 `display:none`——
不渲染的子树里 `<mask>`/`<clipPath>` 不生效，靠遮罩留白的图标会静默糊掉；
颜色跟随 CSS `color`（全部 `currentColor`）：

```html
<!-- 内联 icons.svg -->
<svg width="24" height="24"><use href="#pen"/></svg>
```

> 👁 **待过目**（AI 自画、未经人类审阅，`data-review="pending"`）：`book`、`bookshelf`、`wysiwyg`、`hierarchy-tree`、`forward`、`chevron-left`、`chevron-right`、`one-to-one`、`mini-window`、`zoom-fit`、`microphone`、`backspace`、`key-shift`、`key-enter`、`dialog-box`、`key-tab`、`key-tab-back`、`key-up`、`key-down`
> 见库 `index.html` 的「待过目」栏；过目后进库/打回归库 session。


## drawing-tool

| name | 说明 |
|------|------|
| `pen` | 钢笔 (定稿;pen-2 加笔杆版已 archive) |
| `eraser` | 橡皮:18x11 圆角矩形斜置 -45°, 一道分割线在自下端 30% 处(下段=擦头) |
| `lasso` | 套索:闭合绳圈 + 自左下垂出的绳尾 |

## tool

| name | 说明 |
|------|------|
| `text` | 文字工具:框内衬线 T (定稿=原 text-6;其余变体已 archive) |
| `hand` | 手/抓取:食指左线裁到与拇指指尖弧交点 y=11.44,不再穿出 |

## edit

| name | 说明 |
|------|------|
| `move-to-file` | 文件+绕行箭头(移到文件) |
| `copy` | 两个文件叠放 |
| `paste` | 粘贴:剪贴板不缩(库尺寸)+文档探出右下角, 按 copy 的前后件比例 |
| `arrow-undo` | 撤销:向左的直角回勾箭头 |
| `arrow-redo` | 重做:arrow-undo 的水平镜像 |

## media

| name | 说明 |
|------|------|
| `skip-prev` | 上一曲 ⏮: skip-next 的精确镜像(translate+scale(-1,1), 同 replay 画法)。20260821 入库 |
| `skip-next` | 下一曲 ⏭(BR 播放器): 实心右三角+竖杠(stroke 2.8 圆帽), 体量对齐 fast-forward; 与 fast-forward(双三角=快进)分工。20260821 甲方拍板候选1号入库(实心 rect 杠版/轻量版落选) |

## file

| name | 说明 |
|------|------|
| `new` | 新建:纯加号(等长十字线) |
| `clear-trash` | 清空回收站:桶身改虚线表示已空 |
| `trash-can` | 垃圾桶:桶身收口(feather 是直筒);与 fluent(圆提手/更低)、heroicons(弧形透视)亦不同 — own |
| `restore-trash` | 同上但盖只掀 -16° |
| `folder` | 文件夹:左边 tab + 矩形主体 |
| `folder-open` | 打开的文件夹:背板止于盖顶 T 接,不再互相压线 |
| `image` | 从图片新建:相框+山+太阳 |
| `file` | 文档:单张纸+折角(copy/paste/clear-canvas 共用母题) |
| `rename` | 重命名:文字光标+铅笔 |
| `book` 👁待过目 | 书:合上的书侧视——左脊直立、封面与书页在右、脊底一道弧连回封面(与 file 单张纸同族体量,不画文字)【WebXiaoHeiWu 书库工程卡片占位图（无缩略图时,替代名字首字）；2026-09-10 fable 自画未过目】 |
| `bookshelf` 👁待过目 | 书库入口:两本直立的书共边 + 一本斜靠(倾 16°,顶角贴在直立书的上沿)；每本一道书脊标签线(直立两本错开高度)；不画书架线；与 gallery(图片堆叠)分工=书库 vs 图库。cairosvg 渲 160/20/16px 比过 12 个候选(三本各自独立外框 16px 缝糊、三本等高共边像三扇窗、阶梯共框+书架线)后 user 选定【WebXiaoHeiWu 顶栏最左「书库」钮 + 侧栏顶部「书库」入口（v2.1.8 起替换借用的 gallery）；2026-09-10 fable 自画未过目，user 原话「你那个是图库，画一个几个并列在一起的书看看？」→「use 6 two lean but add the bar in each book like 3 three tabs」→「用6d」】 |
| `export` | 导出:向上箭头离开托盘(import 的上下镜像) |
| `wysiwyg` 👁待过目 | 所见即所得(Markdown 边写边排好版):一张纸，上面一道粗的短横 = 标题、一道细的长横 = 正文、下面一个根号 = 排好的公式；与 file(空白文档) / book(一本书) 分工【WebXiaoHeiWu 侧栏顶行「所见即所得」：没锁的 Markdown 页在原文和排好版的样子之间切；Claude Code 2026-12-24 画（渲过 16 / 22 / 96 px、亮暗底）】 |

## hierarchy

| name | 说明 |
|------|------|
| `lock` | 锁:体 13x11+锁梁抬高(腿3.5),整体居中 |
| `unlock` | 开锁:同 lock 体型+锁梁弹开 |
| `edit-disabled` | 不可编辑:同 pencil 加删除线, 方向与笔身垂直(笔身是 ↗, 所以线走 ↘) |
| `edit-enabled` | 可编辑:Bootstrap Icons 的 pencil(MIT) |
| `create-folder` | 加号做成右下角徽标 |
| `move-to-folder` | 移入文件夹(定 2 号):小 folder + 弧箭头, 箭头头部在 folder 内 · 尾巴在外 |
| `visibility-hide` | 隐藏:同 show 撑高版+斜杠(mask 留 gap) |
| `visibility-show` | 可见:撑高眼裂+瞳孔 r4.3(甲方实测原版太小) |
| `hierarchy-tree` 👁待过目 | 层级(场景树 / 大纲):顶行一个实心小块 + 横线，下面两行往右缩进、各一个实心小块 + 横线，一根竖线带两个拐弯把它们连起来 = 谁装着谁；与 layers-stack(图层 = 平铺叠放、没有父子)、folder(文件夹)分工【CatsUp 左上一排「层级」钮（开层级浮窗：组 / 物件的树、小三角、小眼睛）；2026-10-30 Claude Opus 5.5 自画未过目（cairosvg 渲过 96 / 24 px）】 |

## common

| name | 说明 |
|------|------|
| `x` | 叉 |
| `back` | 返回:左向整箭头(带杆;裸 chevron-left 曾因小尺寸渲染差被 sunset) |
| `forward` 👁待过目 | 前进:back 的精确镜像(右向整箭头带杆;与 chevron-right 裸 chevron 分工)【WebXiaoHeiWu 侧栏页头「回退」右邻的「前进」钮（回退之后再回去）；2026-09-10 fable 自画未过目】 |
| `chevron-left` 👁待过目 | ‹ 小尺寸优化裸 chevron:描边 2.4、臂短(14px chip 用)；库里带杆的 back 是另一语义【WeebPaint 参考窗多图时窗底翻页 chip；fable 自画未过目】 |
| `chevron-right` 👁待过目 | › chevron-left 的精确镜像【WeebPaint 参考窗翻页 chip；fable 自画未过目】 |
| `chevron-down` | 下移:竖线 + 底端 ∨ 箭头 |
| `check` | 勾 |
| `chevron-up` | 上移:竖线 + 顶端 ∧ 箭头 |

## cloud

| name | 说明 |
|------|------|
| `refresh` | 刷新:顺时针 3/4 圆 + 箭头(从 12 点绕到 9 点, 箭头尖在右上) |
| `cloud` | 云 |
| `cloud-synced` | 云+勾 |
| `cloud-upload` | 云+上传箭头 (云形统一为 feather 的) |
| `cloud-download` | 云+下载箭头:cloud-upload 的精确上下镜像(箭头绕 y=14 翻转); WeebPaint gallery 同步徽章 newer-on-cloud, 12px 用量 (甲方 20260825 拍板候选 1 号) |
| `cloud-conflict` | 云+感叹号(2.4 描边整体收在云内不破轮廓, 点半径=描边半宽; 与 cloud-pending 问号云成对但云为实线); WeebPaint gallery 同步徽章 conflict, 12px 用量 (甲方 20260825 拍板候选 5 号=大号收内) |
| `cloud-unavailable` | — |
| `cloud-pending` | 待判定:虚线云 + 云内问号(加粗 2.4, 遮罩描边留白与云脱开;问号下点的半径=描边半宽) |
| `download` | 下载 |
| `upload` | 上传 |
| `unload-local-cache` | 卸载本地副本:database(=本地) + 斜删除线(mask 留 gap)【非垃圾桶, 云端仍保留】 |

## viewport

| name | 说明 |
|------|------|
| `picture-in-picture` | 画中画:大框(主画布) + 右下角内嵌小窗(参考小窗自己) |
| `one-to-one` 👁待过目 | 1:1 像素:四角括号 + 中心一颗实心像素=「一图像素对一屏像素」(不写 1:1 文字)【WeebPaint 参考窗 ＋ 菜单「1:1 像素」项；fable 自画未过目】 |
| `mini-window` 👁待过目 | 小窗:比满格小一圈的窗口(14×12 圆角框) + 顶上一条实心标题栏 = 置顶小窗（Document PiP，Alt+P）；与 picture-in-picture(大框里嵌小框 = 参考窗)分工【WebXiaoHeiWu 侧栏顶行「小窗」入口 + KudsRocket 工具栏 / ☰「小窗」钮；2026-10-25 Claude Opus 5.5 自画未过目（渲过亮 / 暗底 16 / 24 px，四案里选的实心标题栏）】 |
| `zoom-fit` 👁待过目 | 缩放到合适:maximize-viewport 的四角取景框 + 正中一个小放大镜(镜片 r3.3 + 粗 2 短柄)；与 maximize-viewport(只有四角 = 适配视口)/ zoom(只有放大镜 = 缩放拖柄)分工【CatsUp 右上角视图 gizmo 下的取景框钮：点一下缩放到选区 / 这一层，点两下缩放到整个场景；user 2026-12-11「小按钮中间加一个放大镜，画一下」；Claude Opus 5.5 2026-12-11 画（无头浏览器渲过 20 / 28 / 56 px 亮暗底）】 |

## ui

| name | 说明 |
|------|------|
| `menu` | 汉堡菜单:三条等长横线(y=7/12/17) |
| `wrench` | 扳手:斜置组合扳手轮廓(feather:wrench 衍生), 20260724 候选 1 号入库 |
| `more` | 溢出菜单:横向三点(原 ⋯ 字符跨平台字形不一) |
| `database` | — |
| `microphone` 👁待过目 | 话筒:胶囊头 + 支架弧 + 底座；录音态由 app CSS 变色【WebXiaoHeiWu 编辑区浮动「语音输入」钮；fable 自画未过目】 |
| `backspace` 👁待过目 | 退格 ⌫:左尖五边形 + 内部 ×【WebXiaoHeiWu 话筒左邻浮动「退格」钮；fable 自画未过目】 |
| `key-shift` 👁待过目 | 上档键 ⇧:空心上箭头(屋顶形箭头+方柄,一笔闭合)；大写锁定态由 app 侧 CSS 填实【WebXiaoHeiWu app 内软键盘字母层左下「上档」键帽；2026-09-29 fable 自画未过目】 |
| `key-enter` 👁待过目 | 回车键 ⏎:右上竖线下行、圆角左拐、左端箭头(与 back 同款箭头臂)【WebXiaoHeiWu app 内软键盘右下「换行 / 确定」键帽；2026-09-29 fable 自画未过目】 |
| `keyboard` | 键盘:圆点加大收紧+空格上移不压框(与 shortcut 不同语义) |
| `archive-box` | 归档箱:顶盖条 + 箱体 + 中间把手横线(与 collection 同形, 均出自 lucide:archive) |
| `dialog-box` 👁待过目 | 逐段:对话气泡(圆角框 + 左下尾巴) + 两行字 + 右下实心 ▼(galgame「点一下看下一句」) = 一次只露一段、写完一段接下一段；与 mini-window(小一圈的窗口 + 标题栏)分工【WebXiaoHeiWu ☰ 侧栏顶行「逐段」入口（Alt+T，v3.0.3 起；替掉 stopgap「框」）；2026-10-26 Claude Opus 5.5 自画未过目（渲过亮 / 暗底 16 / 24 / 60 px）】 |
| `key-tab` 👁待过目 | Tab 键 ⇥:向右的箭头顶到一道竖线；和 key-tab-back 成对【WebXiaoHeiWu 软键盘底排的 Tab】 |
| `key-tab-back` 👁待过目 | Shift+Tab 键 ⇤:key-tab 的水平镜像【WebXiaoHeiWu 软键盘底排的 Shift+Tab】 |
| `key-up` 👁待过目 | 上方向键 ˄:裸 chevron，和 chevron-left / chevron-right 同一粗细；chevron-up 带竿、是「上移」，不是这个【WebXiaoHeiWu 写代码的键面底排，光标往上一行】 |
| `key-down` 👁待过目 | 下方向键 ˅:key-up 的竖直镜像；chevron-down 带竿、是「下移」和「收起键盘」，不是这个【WebXiaoHeiWu 写代码的键面底排，光标往下一行】 |
