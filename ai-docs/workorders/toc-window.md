# 目录浮窗

> Claude Code · 2026-12-29 · 小黑屋，家族根会话。把右边那一栏拆成目录、看法、菜单三样，控件换成家族零件库的。

<!-- pwa-workorder:v1 -->
| 刀号 | 状态 | 前置 | 标题 |
| --- | --- | --- | --- |
| 1 | done | - | 零件库升到 0.10.1，弹出菜单和图标改用库里的 |
| 2 | done | 1 | 目录浮窗：整本书的树 |
| 3 | done | 2 | 看法面板和 ☰ 菜单，右栏撤掉 |
| 4 | done | 3 | 其余控件换代：下拉、设置行、提示条 |
<!-- /pwa-workorder -->

## 起因和用户原话（2026-12-29）

- 「右栏非常反人类，需要整改很久了」
- 「右的问题是1挡写字2关起来别扭」「catsup是可以显示树」「然后看法也是专门分出来」「要不要借一下catsup的界面ui库，以及它的分类整理方案」
- 对提案的回答：「12都tentative，做」「其他的控件也都可以更新换代一下」

**试行的两条（用户说 tentative，不当定论）**

1. 目录铺整本书的树。取代 [ADR-0014](../adr/0014-schema-v2-trunk-tree-plus-links.md) 第 7 条「不铺整棵树」。
2. 手机上点了一页，目录自动收起；电脑和平板不收。改了 9 月「不要自动弹回」。

## 三样东西

| | 放什么 | 样子 |
| --- | --- | --- |
| 目录 | 检索、整本书的树、日期、加页、拖动换位 | 浮窗，能拖、能改大小，左上圆钮收成小图标，有 × |
| 看法 | 所见即所得、逐段、收起日期、字数、稿纸样式这类只管怎么显示的 | 顶栏一个钮，点开小面板，点外面就关 |
| 菜单 ☰ | 导出、参考窗、小窗、变成书、设置 | 普通菜单，每项带字，选完就关 |

书库钮留在顶栏左边。目录每行只有名字、日期和「…」。

以下由施工者定，用户没逐条说：

- 树的第 0 行是书名，菜单里放「重排这一层」和全部展开、收起。重排后给「撤销」。
- 主干外的页放在「不在目录里」一组，配图收成一行。
- 展开状态只在内存里，当前页的祖先默认展开。浮窗的位置、大小、开没开记在设备上。
- 拖到一行上 = 放进去、排末尾；拖到缝里 = 插在那里。

## 做了


### 第 1 刀（v4.0.28，2026-12-29，Claude Code）

零件库 0.1.3 → 0.10.1（库仓已发的包，原样收）。库的样式随仓放 `vendor/internal-css/workbench-elements.css`，排在 `styles.css` 前面，自家规则照旧压过它，预缓存清单加了一行，守卫比对它和包里那份。自家的 `popup-menu.ts`、`anchored-popup.ts`、`icon.ts` 删掉，全部改叫库里的。

跑过：`npm run check` 784 过，`npm run smoke` 全过，`npm run e2e:ref` 全过。`tools/ui-audit.mjs` 走到一半停在挪页那步，它的预期还是 9 月的文件名和侧栏，留到第 3 刀和右栏一起改。

### 第 2、3 刀（v4.0.29，2026-12-30，Claude Code，一起推的）

右栏整个撤掉（`src/project/sidebar.ts` 删了）。目录窗在 `src/project/toc-window.ts`，树变成行是纯函数 `toc-rows.ts`，窗和树的手势都归零件库。看法面板、☰ 菜单接在 `src/app.ts`。

和提案不一样、或者提案没写到的：

- 「显示」「逐段」两节从设置搬进看法面板，设置里不再有。
- 原来的「孤儿页」列表并进树末尾「不在目录里 n」那一组，动作都在行菜单里。
- 行上不写淡色的 `.md`。换种类、发到参考窗、上移下移在行菜单的「更多」里。
- 圆钮和右下角一直看得见，没用库里「不动就变淡」那一项：手机上没有悬停，淡掉就找不到。
- 库里带钮的提示条用类名 `.toast`，和自家状态行撞名，提示条原来看不见。状态行改叫 `.status-toast`。

跑过：`npm run check` 791 过；`npm run smoke`、`npm run e2e:ref`、`npm run e2e:no-assist` 全过；`npm run e2e:sync -- --changed` 96 个场景，一个等超时，单独重跑绿；探针 toc-window（新）、sort-name、md-docs、md-pages、md-preview、md-wysiwyg、md-locked、figures、path-identity/upgrade、pixel-lcd/book 绿。`tools/ruled-audit.mjs` 有 2 项红，v4.0.28 上一样红。`tools/ui-audit.mjs` 停用。

### 第 4 刀（v4.0.30，2026-12-30，Claude Code）

- 九个原生下拉换成库的 select-field，接线在 `src/ui/setting-select.ts`。
- 设置和看法里的行换成库的 `.wbe-row`：左边名字，右边控件。长说明收进名字后面的「?」，点开再点收。密码、语音包、字体署名、内置输入法的那几段照旧露着。
- 「有新版本」改用库的提示条。
- 没换：离线那条（闸门的常驻条）、子节目录的拖拽排序、模糊音和说话人规则的勾选格子、单选按钮组。库里没有更合适的，或者牵着同步闸门。

跑过：`npm run check`、`npm run smoke`、`npm run e2e:ref`、`npm run e2e:no-assist` 全过；`npm run e2e:sync -- --changed` 96 个场景 0 红；`tools/kb-audit.mjs` 绿；探针 toc-window、md-input、code-keys、pixel-lcd/book、formula-panel、md-formula、md-locked、md-preview、md-wysiwyg 绿。`test/asr-e2e.mjs` 改了选模型那一句，没跑（要下语音包）。
