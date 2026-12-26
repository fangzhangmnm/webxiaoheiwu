export declare function loadClassicScript(url: string, ready: () => boolean): Promise<void>;
/** 用到才取的模块包（scripts/build.sh 打出来的 dist/<name>-<hash>.mjs，地址写在 index.html 的 <meta name>）。取不到就抛，下一次叫会真的再取。edited by Claude Code（会话 wxhw-kb5）2026-12-26：从 markdown/packages.ts 搬来，白板也用 */
export declare function lazyModule<M>(name: string): () => Promise<M>;
