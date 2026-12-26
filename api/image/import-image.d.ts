import { type ImageType } from "./policy.ts";
import { encodePng } from "./codec.ts";
export declare class NotAnImageError extends Error {
    name: string;
    constructor();
}
export interface SlimResult {
    bytes: Uint8Array;
    type: ImageType;
    ext: string;
    from: number;
    to: number;
    /** 像素被缩过 / 重编码过（状态行「已压缩 A → B」用）。 */
    scaled: boolean;
    reencoded: boolean;
    /** GIF 直通且 > 2 MB（UI 二次确认）。 */
    fatGif: boolean;
}
export declare function slimImage(file: Blob, opts: {
    hd: boolean;
}): Promise<SlimResult>;
export interface Figure {
    bytes: Uint8Array;
    type: ImageType;
    ext: string;
    w: number;
    h: number;
}
/** 读进来：像素不动，只剥 metadata。躺着的照片（EXIF 方向）先摆正，不然剥掉方向就倒了。 */
export declare function readFigure(file: Blob): Promise<Figure>;
/** 不缩的：动图，带原稿的白板（重编码原稿就没了）。 */
export declare const keepsSize: (figure: Figure) => boolean;
/** 等比缩到短边 = short。PNG 还是 PNG（截图里的字不糊，透明的留着），别的存成 JPEG。 */
export declare function shrinkFigure(figure: Figure, short: number): Promise<Figure>;
export declare function faceOf(bytes: Uint8Array): Promise<Float64Array>;
/** 同一张压缩、缩小、模糊过还在 0.979 以上，不同的整页图最高 0.87（工单 pictures-1 量的）。只拿来提示。 */
export declare const LOOKS_SAME = 0.97;
export declare const likeness: (a: Float64Array, b: Float64Array) => number;
/** 封面 PNG：白底、≤256²、≤70 KB（gallery 包阶梯）；可带腰封（iTXt Description）。GIF 取首帧。 */
export declare function makeCoverPng(bytes: Uint8Array, blurb?: string | null): Promise<Uint8Array>;
export { encodePng };
