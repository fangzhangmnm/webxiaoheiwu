// 生成物，勿手改：node tools/pull-pixel-font.mjs 写的（像素字体换版时跟着变）。
/** 现在随 app 发的像素字体是哪一版（vendor/fonts/pixel.json 同一个数）。 */
export const PIXEL_FONT_VERSION = "0.1.7";
/** 缺字方框字体盖住的码位区间（闭区间）。像素字体里没有、但落在这里面的字 = 一个方框，照样占一格。 */
export const PIXEL_TOFU_RANGES: readonly (readonly [number, number])[] = [[0x2E80, 0x2FDF], [0x3000, 0x303F], [0x3400, 0x4DBF], [0x4E00, 0x9FFF], [0xF900, 0xFAFF], [0xFF00, 0xFFEF]];
