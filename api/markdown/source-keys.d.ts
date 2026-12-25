/** seat = 正文框里现在是哪一份 Markdown 原文（换一份就换一个字符串）；不是在照原文写 Markdown = null。正文框头一次拿到焦点之前叫一次。 */
export declare function createSourceKeys(editor: HTMLTextAreaElement, seat: () => string | null): void;
