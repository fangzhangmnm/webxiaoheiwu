import type { Language } from "./languages.ts";
/** 光标左边正在打的那个词从哪起；没在打（前面不是字母、是数字开头、光标在词中间）= null。 */
export declare function typing(source: string, at: number): number | null;
/** 以正在打的那几个字母开头的词，最多 limit 个：代码里出现过的在前，离光标近的先（光标前面的先于后面的）；然后是语言的关键词。大小写一样的先于不一样的。
 *  code = 这种语言的代码，at = 光标在里面的位置。每个都是整个词，落的时候换掉 typing 那一段。 */
export declare function complete(code: string, at: number, lang: Language, limit: number): string[];
