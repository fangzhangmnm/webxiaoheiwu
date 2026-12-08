// 内置字体：全量、gzip 压着放在 vendor/fonts/（出处与许可证见该目录 README）。created 2026-09-30 by Claude Fable 5.1；2026-10-01 加第二款。
//   sans   = 思源黑体 / Noto Sans SC Regular（兜底；user 2026-09-30「先做黑体…编辑器也统一用这个」「还是全量兜底吧，别的语言也兜底，就用全量但是压缩」）。
//            一份字节三处用：编辑器（FontFace，CSS `--font-editor` 第一位）、长图（canvas 认同一个 family）、PDF（ttf.ts 取子集嵌进去）。开机就装，不挡启动。
//   pinyin = 萌神手写体（汉字头上带拼音的注音字体；user 2026-10-01「萌神拼音也vendor进去吧，导出的时候还蛮需要的」）。**只给导出用**（长图 / PDF），
//            编辑器不用它；12 MB，选了才取、才装。
//   pixel  = TinyChinese（user 自己画的 5×7 像素字体，格子 6×8，一直在更新；2026-12-07 user「小黑屋把原来的像素字体换成新的5x7像素字体…不应该留旧的」，
//            取代 2026-10-01 进仓的 Mono8px）。编辑器和导出都能选；0.13 MB，选了才取。换新版 = node tools/pull-pixel-font.mjs。
//            同时装一款缺字方框字体（XHW Pixel Tofu，0.6 KB）：排在它后面，没画的汉字显示方框、照样占一格，不换成别的字体。
//   不留字节：装进文档那一路用完就放手；PDF 要字节时再取一次（SW / HTTP 缓存里有）。
import { gunzipSync } from "../vendor/fflate/fflate.esm.js";

//   pixel3w = TinyChinese 3w（同一套字，西文字母数字标点换成 3 宽字形、占 4 个字像素；2026-12-08 user「两个app都加两种模式，分别用3宽和5宽」）。
//            pixel = 1602 那种字符屏（一格一个字），pixel3w = 12864 那种整面点阵屏。两款共用缺字方框。
export type FontId = "sans" | "pinyin" | "pixel" | "pixel3w";
/** 是不是像素字体（两款都算）。 */
export const isPixelFont = (id: FontId): boolean => id === "pixel" || id === "pixel3w";
/** CSS / canvas 里用的 family 名。按角色起名，不带品牌。 */
export const FONT_FAMILY: Record<FontId, string> = { sans: "XHW Sans", pinyin: "XHW Pinyin", pixel: "XHW Pixel", pixel3w: "XHW Pixel 3w" };
export const FONT_IDS: readonly FontId[] = ["sans", "pinyin", "pixel", "pixel3w"];
export const SANS_FAMILY = FONT_FAMILY.sans;
/** 缺字方框字体的 family（只跟着像素字体装；CSS 和 canvas 的字体栈里排在像素字体后面）。 */
export const PIXEL_TOFU_FAMILY = "XHW Pixel Tofu";
async function loadTofuBytes(): Promise<Uint8Array | null> {
  try { const r = await fetch("./vendor/fonts/pixel-tofu.woff2"); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } catch { return null; }
}

async function gunzip(b: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== "undefined") {
    try { return new Uint8Array(await new Response(new Blob([b as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()); }
    catch { /* 流式解不了就同步解 */ }
  }
  return gunzipSync(b);
}
/** 取字体字节（TTF）。拿不到（文件不在 / 离线且没缓存）→ null。每次调用都重新取——调用方自己决定留不留。 */
export async function loadFontBytes(id: FontId): Promise<Uint8Array | null> {
  try {
    const r = id === "pinyin" ? await fetch("./vendor/fonts/pinyin.ttf.gz") : id === "pixel" ? await fetch("./vendor/fonts/pixel.ttf.gz") : id === "pixel3w" ? await fetch("./vendor/fonts/pixel-3w.ttf.gz") : await fetch("./vendor/fonts/sans.ttf.gz");   // 相对路径写成字面量（红线守卫认这个）
    if (!r.ok) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    return b[0] === 0x1f && b[1] === 0x8b ? await gunzip(b) : b;   // 有的主机会替 .gz 加 Content-Encoding 先解掉：看魔数，别解两次
  } catch { return null; }
}
const installed = new Map<FontId, Promise<boolean>>();
/** 把字体装进文档。每款只做一次；装好 → true，拿不到 / 浏览器不支持 → false（装失败的下次调用会重试）。 */
export function installFont(id: FontId): Promise<boolean> {
  let p = installed.get(id);
  if (!p) {
    p = (async () => {
      if (typeof FontFace === "undefined" || typeof document === "undefined") return false;
      const bytes = await loadFontBytes(id); if (!bytes) return false;
      try {
        const face = new FontFace(FONT_FAMILY[id], bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
        await face.load(); document.fonts.add(face);
        if (isPixelFont(id)) {   // 缺字方框跟着装；它没到，像素字体本身照样能用（没画的字落到黑体）
          const tb = await loadTofuBytes();
          if (tb) { const tofu = new FontFace(PIXEL_TOFU_FAMILY, tb.buffer.slice(tb.byteOffset, tb.byteOffset + tb.byteLength) as ArrayBuffer); await tofu.load(); document.fonts.add(tofu); }
        }
        return true;
      } catch (e) { console.warn("[fonts] built-in font failed to load", id, e); return false; }
    })();
    installed.set(id, p);
    void p.then((ok) => { if (!ok) installed.delete(id); });
  }
  return p;
}
/** 把已经装进主页面的字体再装一份进另一个文档（小窗，v2.3.60）。FontFace 属于创建它的那个窗口，要用那个窗口自己的 FontFace 构造；
 *  不装的话小窗里落到系统字体，稿纸行高和横线都对不上。字节重新取一次（走 HTTP / SW 缓存）。 */
export async function installFontsInto(doc: Document): Promise<void> {
  const W = doc.defaultView as (Window & { FontFace?: typeof FontFace }) | null;
  if (!W?.FontFace) return;
  for (const [id, p] of installed) {
    if (!(await p)) continue;
    const bytes = await loadFontBytes(id); if (!bytes) continue;
    try {
      const face = new W.FontFace(FONT_FAMILY[id], bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
      await face.load(); doc.fonts.add(face);
      if (isPixelFont(id)) {
        const tb = await loadTofuBytes();
        if (tb) { const tofu = new W.FontFace(PIXEL_TOFU_FAMILY, tb.buffer.slice(tb.byteOffset, tb.byteOffset + tb.byteLength) as ArrayBuffer); await tofu.load(); doc.fonts.add(tofu); }
      }
    } catch (e) { console.warn("[fonts] font into mini window failed", id, e); }
  }
}
export const loadSansBytes = (): Promise<Uint8Array | null> => loadFontBytes("sans");
export const installSansFont = (): Promise<boolean> => installFont("sans");
