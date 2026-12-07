// 全 app 关掉浏览器 / 插件拿走正文的那些「辅助」：AI 改写和文字预测、云端拼写检查、整页翻译、写作插件、表单记忆。
// 起因：user 2026-12-07「wxhw 全app关，这是非常无法容忍的隐私问题」「别的地方类似的洞也全量补一下」（v3.1.9 只在三个编辑框上关了 Edge 的 Compose）。
// 做法：根元素（index.html 里写死一份，JS 起来前就有效）+ 每个能打字的元素都写上；之后新加进来的（面板、检索框、小窗）由 MutationObserver 补。
// 小窗：pip.ts 的 mirrorRoot 把主窗口 <html> 的属性抄过去，另外 pip.ts 开窗后对小窗的 document 也调一次 shieldDocument。
// 管不到的（浏览器自己的界面，网页没有开关）：Edge 选中文字时的 Copilot 迷你菜单、右键菜单里的「帮我写」这类人主动点的；口令框的密码管理器是本 app 有意用的（v2.3.x「记住密码」），不动。
// created 2026-12-07 by Claude Opus 5.5

/** 根元素上的：靠继承管住整页（writingsuggestions / spellcheck / translate 都按祖先继承）。 */
export const ROOT_ATTRS: Readonly<Record<string, string>> = {
  writingsuggestions: "false",   // Edge / Chromium：文字预测 + inline Compose（AI 改写浮钮）
  spellcheck: "false",           // Edge「Microsoft Editor」增强拼写 / Chrome 增强拼写检查会把字发到云端
  translate: "no",               // 整页翻译会把页面上的字（页名、目录、前文）发到翻译服务
  "data-gramm": "false",         // Grammarly
  "data-gramm_editor": "false",
  "data-enable-grammarly": "false",
  "data-lt-active": "false",     // LanguageTool
};

/** 每个能打字的元素上再写一遍（不靠继承：元素被搬进小窗、插件只看元素自己时也成立）。 */
export const EDITABLE_ATTRS: Readonly<Record<string, string>> = {
  ...ROOT_ATTRS,
  autocorrect: "off",
  autocapitalize: "off",
};

/** 不是打字的 input 不管。 */
const NON_TEXT_INPUT = new Set(["checkbox", "radio", "range", "file", "color", "button", "submit", "reset", "image", "hidden"]);

export function isTextEditable(el: Element): el is HTMLElement {
  const tag = el.tagName;
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") return !NON_TEXT_INPUT.has(((el as HTMLInputElement).getAttribute("type") ?? "text").toLowerCase());
  return el.hasAttribute("contenteditable") && el.getAttribute("contenteditable") !== "false";
}

export function shieldEditable(el: Element): void {
  for (const [k, v] of Object.entries(EDITABLE_ATTRS)) if (el.getAttribute(k) !== v) el.setAttribute(k, v);
  // 表单记忆（浏览器把输入框里打过的字存下来，Edge 还会随账号同步）：只补没写的；写了的（口令面板的 username / current-password / new-password）是有意的，不覆盖
  if ((el.tagName === "INPUT" || el.tagName === "TEXTAREA") && !el.hasAttribute("autocomplete")) el.setAttribute("autocomplete", "off");
}

const SELECTOR = "textarea, input, [contenteditable]";

function shieldTree(node: Node): void {
  if (node.nodeType !== 1) return;   // 只管元素（不用 instanceof：小窗里的元素属于另一个 window 的 Element）
  const el = node as Element;
  if (el.matches(SELECTOR) && isTextEditable(el)) shieldEditable(el);
  for (const c of Array.from(el.querySelectorAll(SELECTOR))) if (isTextEditable(c)) shieldEditable(c);
}

const watched = new WeakSet<Document>();

/** 一个 document 整个管上：根元素 + 已有的 + 以后加进来的（含 type / contenteditable 被改的）。重复调用无害。 */
export function shieldDocument(doc: Document): void {
  const root = doc.documentElement;
  for (const [k, v] of Object.entries(ROOT_ATTRS)) if (root.getAttribute(k) !== v) root.setAttribute(k, v);
  if (doc.head && !doc.head.querySelector('meta[name="google"][content="notranslate"]')) {
    const m = doc.createElement("meta"); m.name = "google"; m.content = "notranslate"; doc.head.append(m);
  }
  shieldTree(root);
  if (watched.has(doc)) return;
  watched.add(doc);
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "childList") r.addedNodes.forEach(shieldTree);
      else if (r.target.nodeType === 1 && isTextEditable(r.target as Element)) shieldEditable(r.target as Element);
    }
  });
  mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["type", "contenteditable"] });
}
