/** 根元素上的：靠继承管住整页（writingsuggestions / spellcheck / translate 都按祖先继承）。 */
export declare const ROOT_ATTRS: Readonly<Record<string, string>>;
/** 每个能打字的元素上再写一遍（不靠继承：元素被搬进小窗、插件只看元素自己时也成立）。 */
export declare const EDITABLE_ATTRS: Readonly<Record<string, string>>;
export declare function isTextEditable(el: Element): el is HTMLElement;
export declare function shieldEditable(el: Element): void;
/** 一个 document 整个管上：根元素 + 已有的 + 以后加进来的（含 type / contenteditable 被改的）。重复调用无害。 */
export declare function shieldDocument(doc: Document): void;
