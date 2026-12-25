// 回车：换一行，照抄这一行开头的空白。纯函数，不碰 DOM。created 2026-12-25 by Claude Code（会话 wxhw-paper2；工单 ai-docs/workorders/markdown-paper.md 第 2 刀）
//   一行归谁只看缩进列，所以照抄空白 = 还在原来那一层。接着写下一项、退出来一层这些归第 3 刀，写在这里。
export interface Edit { from: number; to: number; insert: string }

/** 在 from–to 按下回车要改什么。光标停在空白中间：只抄光标左边的那些。 */
export function newline(source: string, from: number, to: number): Edit {
  const start = source.lastIndexOf("\n", from - 1) + 1;
  return { from, to, insert: "\n" + /^[ \t]*/.exec(source.slice(start, from))![0] };
}
