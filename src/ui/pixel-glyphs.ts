// 从像素字体的 TTF 里取每个字的点阵和宽度。created 2026-12-07 by Claude Fable 5.2；2026-12-08 加宽度（3 宽字体的西文占 4 个点），Claude Fable 5.2
//   字体的轮廓是「像素拼成的」横平竖直的多边形：在每个字像素的正中心问一次「在不在轮廓里」（非零环绕）就是点阵，
//   不经过浏览器的字体光栅化，所以和抗锯齿、次像素渲染、最小字号这些都没有关系。纯函数，不碰 DOM。
import type { TtfFont } from "../export/ttf.ts";
import { CELL_DOTS as CELL_W, DOT_ROWS as CELL_H, makeAdvance, type Advance } from "./pixel-layout.ts";

export interface PixelGlyphs {
  /** 像素字体里有没有这个码位。 */
  has(codePoint: number): boolean;
  /** 这个码位的点阵：8 行，每行一个字节，第 x 位（最低位 = 最左一列）亮 = 1。字体里没有 → null（调用方画缺字方框）。 */
  rows(codePoint: number): Uint8Array | null;
  /** 这个码位占几个点（从字体的 hmtx 读：4 或 6；字体里没有、缺字方框盖得住 = 6；都不是 = 0）。排版用的就是它。 */
  adv: Advance;
}

/** 缺字方框：5×7 的空心框（和缺字方框字体画的是同一个形状）。 */
export const TOFU_ROWS: Uint8Array = Uint8Array.of(0b11111, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11111, 0);

export function createPixelGlyphs(font: TtfFont): PixelGlyphs {
  const u = font.unitsPerEm / CELL_H;   // 一个字像素 = 多少字体单位；基线在第 7 行底下
  const cache = new Map<number, Uint8Array | null>();
  const raster = (gid: number): Uint8Array => {
    const out = new Uint8Array(CELL_H), cs = font.contours(gid);
    if (!cs || cs.length === 0) return out;
    for (let y = 0; y < CELL_H; y++) {
      const py = (CELL_H - 1.5 - y) * u; let bits = 0;
      for (let x = 0; x < CELL_W; x++) {
        const px = (x + 0.5) * u; let wind = 0;
        for (const c of cs) {
          const n = c.length / 2;
          for (let i = 0; i < n; i++) {
            const x0 = c[2 * i]!, y0 = c[2 * i + 1]!, j = (i + 1) % n, x1 = c[2 * j]!, y1 = c[2 * j + 1]!;
            if (y0 <= py ? y1 > py : y1 <= py) {   // 这条边跨过采样点所在的水平线
              const cross = x0 + ((py - y0) / (y1 - y0)) * (x1 - x0);
              if (cross > px) wind += y1 > y0 ? 1 : -1;
            }
          }
        }
        if (wind !== 0) bits |= 1 << x;
      }
      out[y] = bits;
    }
    return out;
  };
  const adv = makeAdvance((cp) => { const gid = font.glyphId(cp); return gid === 0 ? 0 : Math.round(font.advance(gid) / u); });
  return {
    adv,
    has: (cp) => font.glyphId(cp) !== 0,
    rows(cp) {
      let r = cache.get(cp);
      if (r === undefined) { const gid = font.glyphId(cp); r = gid === 0 ? null : raster(gid); cache.set(cp, r); }
      return r;
    },
  };
}
