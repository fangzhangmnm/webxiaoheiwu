// 稿件清单（没有界面）：盯着库里根目录的 watchDocs，留着最近一帧，给开机挑稿、改密码、锁卡提示用。文件管理的界面全在书库（gallery-host.ts）。
// Claude Code · 2026-12-30，从 drawer.ts 拆出来；抽屉的文件列表、回收站和设置外壳那一版撤掉了（工单 toc-window 第 5 刀）。
import { watchDocs, type DocListItem } from "./docs.ts";
import { reportError } from "./error-badge.ts";
import { note as diagNote } from "./diag-log.ts";
import { createFirstFrameWatchdog } from "./first-frame-watchdog.ts";

export function createDocList() {
  let items: DocListItem[] = [];
  let resolveFirst: (() => void) | null = null;
  const firstFramePromise = new Promise<void>((r) => { resolveFirst = r; });
  let unsub: (() => void) | null = null;
  // 首帧 8s 不来 → warning 横幅 + 黑匣子记一笔（2026-09-09 审计 #2）
  const wd = createFirstFrameWatchdog(({ elapsedMs }) => {
    diagNote("list", `first frame timeout after ${elapsedMs}ms (store listing did not respond — IDB wedged?)`);
    reportError(new Error(`[list] first frame timeout after ${elapsedMs}ms (store listing did not respond — IDB wedged?)`), "warning");
  });
  /** 重订 = 拉一帧云端最新的。 */
  function subscribe(): void {
    unsub?.();
    const t0 = Date.now(); let seen = 0;
    wd.arm("");
    diagNote("list", "subscribe");
    unsub = watchDocs("", (frame) => {
      wd.frame("");
      if (seen++ === 0) diagNote("list", `first frame items=${frame.items.length} folders=${frame.folders.length} complete=${String(frame.complete)} in ${Date.now() - t0}ms`);
      items = frame.items; resolveFirst?.(); resolveFirst = null;
    }, { onError: (err, phase) => {
      const msg = err instanceof Error ? err.message : String(err);
      diagNote("list", `frame error phase=${phase}: ${msg}`);
      reportError(new Error(`doc list frame failed (${phase}): ${msg}`), phase === "local" ? "warning" : "log");
      if (phase === "local" && seen === 0) wd.cancel();
    } });
  }
  return { subscribe, items: () => items, firstFrame: () => firstFramePromise, findByName: (name: string) => items.find((it) => it.name === name) ?? null };
}
