// 图片进门漏斗（单一入口：文件选择 / 多选 / 拖放 / 粘贴 / 替换图片都走这里；ADR-0013）。created 2026-09-10 by Claude Fable 5.1。
//   slimImage：字节 → 嗅探类型 → GIF 直通 | 解码 → 政策 → 只剥 metadata | 缩 + 白底 + JPEG q85（压大保原）。
//   makeCoverPng：任一图片页字节 → 封面 PNG（gallery 包 makeThumbAdaptive：≤256²、≤70 KB、白底），写进 Thumbnails/thumbnail.png 由 session 做。
import { areaResampleRgba, flattenWhiteInPlace, makeThumbAdaptive, withPngText, PNG_BLURB_KEYWORD, type RgbaImage } from "@internal/gallery";
import { sniffImageSize, sniffImageType, planImageImport, isFatGif, fitShort, IMPORT_JPEG_QUALITY, EXT_FOR_TYPE, type ImageType } from "./policy.ts";
import { readBoard } from "../whiteboard/board-file.ts";
import { stripMetadata, readJpegOrientation } from "./metadata.ts";
import { decodeToRgba, encodeJpeg, encodePng, probeSize } from "./codec.ts";

export class NotAnImageError extends Error { override name = "NotAnImageError"; constructor() { super("not a supported image (jpeg/png/webp/gif)"); } }

export interface SlimResult {
  bytes: Uint8Array; type: ImageType; ext: string;
  from: number; to: number;
  /** 像素被缩过 / 重编码过（状态行「已压缩 A → B」用）。 */
  scaled: boolean; reencoded: boolean;
  /** GIF 直通且 > 2 MB（UI 二次确认）。 */
  fatGif: boolean;
}
export async function slimImage(file: Blob, opts: { hd: boolean }): Promise<SlimResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes); if (!type) throw new NotAnImageError();
  if (type === "gif" || readBoard(bytes)) return { bytes, type, ext: EXT_FOR_TYPE[type], from: bytes.length, to: bytes.length, scaled: false, reencoded: false, fatGif: type === "gif" && isFatGif(bytes.length) };   // 带原稿的白板：重编码原稿就没了
  const orientation = type === "jpeg" ? readJpegOrientation(bytes) : null;
  const img = await decodeToRgba(new Blob([bytes as unknown as BlobPart]));
  const plan = planImageImport({ type, w: img.w, h: img.h, orientation, hd: opts.hd });
  const stripped = stripMetadata(bytes, type);
  if (plan.kind !== "reencode") return { bytes: stripped, type, ext: EXT_FOR_TYPE[type], from: bytes.length, to: stripped.length, scaled: false, reencoded: false, fatGif: false };
  const scaled = plan.fw !== img.w || plan.fh !== img.h;
  const px = scaled ? areaResampleRgba(img.data, img.w, img.h, plan.fw, plan.fh) : new Uint8ClampedArray(img.data);
  flattenWhiteInPlace(px);
  const jpeg = await encodeJpeg(px, plan.fw, plan.fh, IMPORT_JPEG_QUALITY);
  if (plan.keepOriginalIfBigger && jpeg.length >= stripped.length) return { bytes: stripped, type, ext: EXT_FOR_TYPE[type], from: bytes.length, to: stripped.length, scaled: false, reencoded: false, fatGif: false };
  return { bytes: jpeg, type: "jpeg", ext: "jpg", from: bytes.length, to: jpeg.length, scaled, reencoded: true, fatGif: false };
}

// ── 正文里的贴图（v4.0.25，2026-12-26 Claude Code，会话 wxhw-kb5）：多大由人定，这里先读再缩 ──
export interface Figure { bytes: Uint8Array; type: ImageType; ext: string; w: number; h: number }
const asBlob = (bytes: Uint8Array): Blob => new Blob([bytes as unknown as BlobPart]);
/** 读进来：像素不动，只剥 metadata。躺着的照片（EXIF 方向）先摆正，不然剥掉方向就倒了。 */
export async function readFigure(file: Blob): Promise<Figure> {
  const raw = new Uint8Array(await file.arrayBuffer()), type = sniffImageType(raw);
  if (!type) throw new NotAnImageError();
  const turned = type === "jpeg" ? readJpegOrientation(raw) : null;
  if (turned != null && turned !== 1) { const { data, w, h } = await decodeToRgba(asBlob(raw)); return { bytes: await encodeJpeg(data, w, h, IMPORT_JPEG_QUALITY), type, ext: "jpg", w, h }; }
  const bytes = type === "gif" ? raw : stripMetadata(raw, type);
  return { bytes, type, ext: EXT_FOR_TYPE[type], ...(sniffImageSize(bytes) ?? await probeSize(asBlob(bytes))) };
}
/** 不缩的：动图，带原稿的白板（重编码原稿就没了）。 */
export const keepsSize = (figure: Figure): boolean => figure.type === "gif" || !!readBoard(figure.bytes);
/** 等比缩到短边 = short。PNG 还是 PNG（截图里的字不糊，透明的留着），别的存成 JPEG。 */
export async function shrinkFigure(figure: Figure, short: number): Promise<Figure> {
  const { w, h } = fitShort(figure, short);
  if (keepsSize(figure) || (w === figure.w && h === figure.h)) return figure;
  const from = await decodeToRgba(asBlob(figure.bytes)), px = areaResampleRgba(from.data, from.w, from.h, w, h);
  if (figure.type === "png") return { ...figure, bytes: await encodePng(px, w, h, 0), w, h };
  flattenWhiteInPlace(px);
  return { bytes: await encodeJpeg(px, w, h, IMPORT_JPEG_QUALITY), type: "jpeg", ext: "jpg", w, h };
}
/** 两张图像不像用的小图：64×64 灰度，减掉平均、长度归一；点乘 = 相关系数。 */
const FACE = 64;
export async function faceOf(bytes: Uint8Array): Promise<Float64Array> {
  const { data, w, h } = await decodeToRgba(asBlob(bytes)), px = areaResampleRgba(data, w, h, FACE, FACE), out = new Float64Array(FACE * FACE);
  flattenWhiteInPlace(px);
  for (let i = 0; i < out.length; i++) out[i] = 0.299 * px[i * 4]! + 0.587 * px[i * 4 + 1]! + 0.114 * px[i * 4 + 2]!;
  const mean = out.reduce((a, x) => a + x, 0) / out.length; let norm = 0;
  for (let i = 0; i < out.length; i++) { out[i]! -= mean; norm += out[i]! ** 2; }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < out.length; i++) out[i]! /= norm;
  return out;
}
/** 同一张压缩、缩小、模糊过还在 0.979 以上，不同的整页图最高 0.87（工单 pictures-1 量的）。只拿来提示。 */
export const LOOKS_SAME = 0.97;
export const likeness = (a: Float64Array, b: Float64Array): number => a.reduce((sum, x, i) => sum + x * b[i]!, 0);

/** 封面 PNG：白底、≤256²、≤70 KB（gallery 包阶梯）；可带腰封（iTXt Description）。GIF 取首帧。 */
export async function makeCoverPng(bytes: Uint8Array, blurb: string | null = null): Promise<Uint8Array> {
  const img: RgbaImage = await decodeToRgba(new Blob([bytes as unknown as BlobPart]));
  // 编码器同步接口：先把 UPNG 惰性加载好再进阶梯
  const { default: UPNG } = await import("../../vendor/upng/upng.esm.js");
  const enc = (rgba: Uint8ClampedArray, w: number, h: number, colors: number) => new Uint8Array(UPNG.encode([new Uint8Array(rgba).buffer], w, h, colors));
  const r = makeThumbAdaptive(img, { encodePng: enc, keepAlpha: false });
  return blurb ? withPngText(r.png, PNG_BLURB_KEYWORD, blurb) : r.png;
}
export { encodePng };
