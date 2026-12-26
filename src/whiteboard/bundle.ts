// 白板那个包的入口（scripts/build.sh → dist/whiteboard-<hash>.mjs），用到才取。主包只准 import type，取包在 desk.ts。created 2026-12-26 by Claude Code（会话 wxhw-kb5）
export { openBoardWindow } from "./board-window.ts";
