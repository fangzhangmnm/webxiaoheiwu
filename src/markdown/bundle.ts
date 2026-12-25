// 「Markdown 的画法」那个包的入口（scripts/build.sh → dist/markdown-view-<hash>.mjs），用到才取。主包只准 import type，取包在 packages.ts。created 2026-12-24 by Claude Code（会话 wxhw-md7）
export { renderFinished } from "./view.ts";            // 锁着的成品
export { openEditing } from "./edit.ts";               // 没锁的「所见即所得」
export { createMathPreview } from "./math-preview.ts"; // 公式预览：源码模式和所见即所得共用
