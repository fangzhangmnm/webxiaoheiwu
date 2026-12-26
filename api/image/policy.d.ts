export declare const IMPORT_EDGE_MAX = 2048;
export declare const IMPORT_EDGE_MAX_HD = 4096;
export declare const IMPORT_JPEG_QUALITY = 85;
export declare const GIF_FAT_BYTES: number;
export type ImageType = "jpeg" | "png" | "webp" | "gif";
export declare const EXT_FOR_TYPE: Record<ImageType, string>;
/** 魔数嗅探；不认识 → null（不是图片，拒收）。 */
export declare function sniffImageType(b: Uint8Array): ImageType | null;
export type ImportPlan = {
    kind: "passthrough";
} | {
    kind: "strip";
} | {
    kind: "reencode";
    fw: number;
    fh: number;
    keepOriginalIfBigger: boolean;
};
/** w/h = 解码后（已按 EXIF 方向摆正）的尺寸；orientation = JPEG 的 EXIF Orientation（无 → null）。 */
export declare function planImageImport(o: {
    type: ImageType;
    w: number;
    h: number;
    orientation: number | null;
    hd: boolean;
}): ImportPlan;
export declare const isFatGif: (bytes: number) => boolean;
/** 进门页名：有名保名（去路径字符），扩展名以**实际字节类型**为准（改名 IMG.jpeg → 仍 .jpeg 保留；无扩展名 / 扩展名不符 → 补真实的）；无名（粘贴位图）→ `<date>-<hex4>.<ext>`。撞名由 graph 层 hex4。 */
export declare function importPageName(originalName: string | null, ext: string, fallbackStem: string): string;
/** 不解码，只从文件头读图片的宽高（PNG / JPEG / GIF / WebP）。读不出 → null。估长图高度用（导出面板要当场给数，等不了异步解码）。created 2026-10-01 by Claude Fable 5.1 */
export declare function sniffImageSize(b: Uint8Array): {
    w: number;
    h: number;
} | null;
/** 短边到这么大不问，原样进；再大才问要不要缩。竖图 1080×1350、1080×1920，横屏截图 1920×1080 都过。 */
export declare const FIGURE_SHORT = 1080;
/** 等比缩到短边 = short 之后的宽高。不放大。 */
export declare function fitShort({ w, h }: {
    w: number;
    h: number;
}, short: number): {
    w: number;
    h: number;
};
