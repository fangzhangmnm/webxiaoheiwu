import { type KeyEdit } from "../markdown/indent.ts";
import type { Language } from "./languages.ts";
/** 代码的正文从稿子的第几个字起：找外面那一层时不越过它。 */
type Top = number;
/** 关键词、符号：写的就是键上那个。选中的换掉。 */
export declare const type: (source: string, from: number, to: number, text: string) => KeyEdit;
/** 开块：写开头的符号，换行，深一级。 */
export declare function openBlock(source: string, from: number, to: number, lang: Language): KeyEdit;
/** 收块：换行，退一级，写收尾的符号。 */
export declare const closeBlock: (source: string, from: number, to: number, top: Top, lang: Language) => KeyEdit;
/** 换一支（else 之类）：换行，退一级，写那个词；后面不用写条件的接着开块。 */
export declare function branch(source: string, from: number, to: number, top: Top, lang: Language, { text, opens }: Language["branches"][number]): KeyEdit;
/** 光标左边正在打的那个词从哪起；没在打（前面不是字母、是数字开头、光标在词中间）= null。 */
export declare function typing(source: string, at: number): number | null;
/** 以正在打的那几个字母开头的词，最多 limit 个：代码里出现过的在前，离光标近的先（光标前面的先于后面的）；然后是语言的关键词。大小写一样的先于不一样的。
 *  code = 这种语言的代码，at = 光标在里面的位置。每个都是整个词，落的时候换掉 typing 那一段。 */
export declare function complete(code: string, at: number, lang: Language, limit: number): string[];
export {};
