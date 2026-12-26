/** 配图：在某张 Markdown 页的文件夹里，而且有正文用着它。别处的图片页（顶层的、纯文本页下面的）照旧是单独的一页。 */
export declare function figuresIn(contents: ReadonlyMap<string, Uint8Array>): Set<string>;
