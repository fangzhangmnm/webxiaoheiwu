// 一条公式的原文 → 哪一段是哪一层。纯函数，不碰 DOM，不改原文。created 2026-12-24 by Claude Code（会话 wxhw-kb1）
//   工单 ai-docs/workorders/keyboard.md 第 1 刀。原文是唯一真相，这棵树每次从原文现读，只记位置、不抄字。
//
//   一层（Row）= 左右排开的若干项（Item）；一项里面能进去改的地方 = Slot，里面又是一层。
//     · 上下标自己是一项，跟在底字后面：J_m^a = [J] [_m^a]。{}_c = 自己占一列的标（own），f^{ab}{}_c = [f] [^{ab}] [{}_c]。
//     · 认得但不进去的（\mathbf{A}、\text{…}、根指数、整个 \begin…\end）和不认得的命令，连着它的参数当一项，原样留着。
//   读不准的写法（括号没配上、注释、\def、两个上标）返回 null：不接手，用原文改。
//   没管的：KaTeX 不认得的命令照样读得出来，画不画得了由显示那边决定。
import { ARGS, COVERS, FRACTIONS, LENGTHS, SIZED, SYMBOLS, UNSUPPORTED } from "./commands.ts";

export interface Range { readonly from: number; readonly to: number }
/** 这一层两头是什么：none = 整条公式、\left…\right 之间；brace = {…}；bare = 只有一个字、没写花括号（x^2）。 */
export type Wrap = "none" | "brace" | "bare";
/** from..to 是里面的内容，不含两头的括号。每一层的 from 都不一样，拿它当这一层的名字。 */
export interface Row extends Range { readonly wrap: Wrap; readonly items: readonly Item[] }
export type SlotName = "sub" | "sup" | "num" | "den" | "body";
/** from..to 连括号，上下标还连着 ^ 或 _。 */
export interface Slot extends Range { readonly name: SlotName; readonly row: Row }
export interface Item extends Range {
  /** group = 光秃秃的 {…}；cover = \hat、\overline 这类盖在上面的。 */
  readonly kind: "atom" | "scripts" | "fraction" | "root" | "fence" | "cover" | "group";
  /** 按原文的先后。 */
  readonly slots: readonly Slot[];
  /** 只有 scripts 有：前面自带 {}，不挂在左边那一项上。 */
  readonly own?: boolean;
  /** 只有 scripts 有：撇号那几个字。 */
  readonly primes?: Range;
}

class Unreadable extends Error {}
const TOKEN = /(?:\\[a-zA-Z]+|\\[^]|[^\\])[̀-ͯ]*/uy;
const SCRIPT = /^[\^_']/;
const DEEP = 60;

class Reader {
  private i = 0;
  private depth = 0;
  private readonly s: string;
  constructor(s: string) { this.s = s; }

  /** 下一个记号（跳过空白），不往前走。到头 = ""。 */
  private peek(): string {
    while (/\s/.test(this.s[this.i] ?? "")) this.i++;
    if (this.i >= this.s.length) return "";
    TOKEN.lastIndex = this.i;
    const m = TOKEN.exec(this.s);
    if (!m || /^[%$#&]/.test(m[0])) throw new Unreadable();   // 孤零零的反斜杠；注释、定界符、参数号、对齐记号
    return m[0];
  }
  private next(): string { const t = this.peek(); this.i += t.length; return t; }
  private expect(t: string): void { if (this.next() !== t) throw new Unreadable(); }

  /** 读到 end 为止的一层，end 不吃掉。 */
  row(end: string, wrap: Wrap): Row {
    if (++this.depth > DEEP) throw new Unreadable();
    const from = this.i, items: Item[] = [];
    for (let t = this.peek(); t !== end; t = this.peek()) {
      if (t === "" || t === "}") throw new Unreadable();
      items.push(this.item());
    }
    this.depth--;
    return { from, to: this.i, wrap, items };
  }

  private item(): Item {
    const t = this.peek(), from = this.i;
    if (SCRIPT.test(t)) return this.scripts(from, false);
    if (t === "{") {
      const slot = this.slot("body");
      if (!slot.row.items.length) {
        const after = this.i;
        if (SCRIPT.test(this.peek())) return this.scripts(from, true);
        this.i = after;
      }
      return { kind: "group", from, to: this.i, slots: [slot] };
    }
    this.next();
    const word = /^\\([a-zA-Z]+)/.exec(t)?.[1];
    const slots: Slot[] = [];
    let kind: Item["kind"] = "atom";
    if (t.startsWith("\\\\")) { if (this.s[this.i] === "[") this.raw("[", "]"); }
    else if (/^\\[()[\]]/.test(t)) throw new Unreadable();
    else if (!word) { /* 普通的一个字 */ }
    else if (UNSUPPORTED.has(word)) throw new Unreadable();
    else if (word === "begin") this.environment();
    else if (word === "left") {
      kind = "fence";
      this.delimiter();
      const row = this.row("\\right", "none");
      slots.push({ name: "body", from: row.from, to: row.to, row });
      this.expect("\\right");
      this.delimiter();
    } else if (SIZED.has(word)) this.delimiter();
    else if (LENGTHS.has(word)) {
      const m = /^\s*[-+]?\s*(?:\d+(?:\.\d*)?|\.\d+)\s*[a-z]{2}/.exec(this.s.slice(this.i));
      if (!m) throw new Unreadable();
      this.i += m[0].length;
    } else if (FRACTIONS.has(word)) {
      kind = "fraction";
      this.option();
      slots.push(this.slot("num"), this.slot("den"));
    } else if (word === "sqrt") {
      kind = "root";
      this.option();   // 根指数不进去改：里面写不了 ]，KaTeX 碰到 [{…}…{…}] 还会剥错花括号
      slots.push(this.slot("body"));
    } else if (COVERS.has(word)) { kind = "cover"; slots.push(this.slot("body")); }
    else if (word === "not") { if (/^(?:\\|[^\\{}^_'\]])/.test(this.peek()) && this.peek() !== "\\right") this.next(); }
    else if (ARGS.has(word)) {
      if (this.s[this.i] === "*") this.i++;
      this.option();
      for (let n = ARGS.get(word)!; n > 0; n--) this.argument();
    } else if (!SYMBOLS.has(word)) {
      // 不认得的命令：紧挨着写的 {…} 多半是它的参数，一起留着。空的 {} 不算（\foo{}_c 的 {} 是给下标占位的）。
      for (;;) {
        const glued = /^(?:\[[^[\]{}\\]*\])?\{(?!\s*\})/.exec(this.s.slice(this.i));
        if (!glued) break;
        this.i += glued[0].length - 1;
        this.raw("{", "}");
      }
    }
    if (word) for (let end = this.i; ; end = this.i) {
      if (!/^\\(?:no)?limits$/.test(this.peek())) { this.i = end; break; }   // \sum\limits 是一个字
      this.next();
    }
    return { kind, from, to: this.i, slots };
  }

  private scripts(from: number, own: boolean): Item {
    const slots: Slot[] = [];
    let primes: Range | undefined, end = this.i;
    const has = (name: SlotName): boolean => slots.some((s) => s.name === name);
    for (let t = this.peek(); SCRIPT.test(t); end = this.i, t = this.peek()) {
      const at = this.i;
      if (t === "_" ? has("sub") : has("sup") || primes) throw new Unreadable();
      if (t.startsWith("'")) {
        while (this.s[this.i] === "'") this.i++;
        const to = this.i, then = this.peek();
        primes = { from: at, to };
        if (/^['^]/.test(then) && this.i > to) throw new Unreadable();   // KaTeX：f' ^2 是两个上标，f'^2 才是一个
        if (then !== "^") { this.i = to; continue; }
      }
      const mark = this.i, name = this.next() === "_" ? "sub" : "sup";
      slots.push({ ...this.slot(name), from: mark });
    }
    this.i = end;
    return { kind: "scripts", from, to: end, slots, own, ...(primes ? { primes } : {}) };
  }

  /** 能进去改的一个参数：{…} 或者光一个字。 */
  private slot(name: SlotName): Slot {
    const t = this.peek(), from = this.i;
    if (t === "{") {
      this.i++;
      const row = this.row("}", "brace");
      this.i++;
      return { name, from, to: this.i, row };
    }
    if (t === "" || t === "}" || SCRIPT.test(t)) throw new Unreadable();
    const item = this.item();
    return { name, from, to: this.i, row: { from, to: this.i, wrap: "bare", items: [item] } };
  }

  /** 不进去的一个参数。 */
  private argument(): void {
    const t = this.peek();
    if (t === "{") return this.raw("{", "}");
    const word = /^\\([a-zA-Z]+)/.exec(t)?.[1];
    if (t === "" || t === "}" || SCRIPT.test(t) || (word && (ARGS.has(word) || COVERS.has(word) || FRACTIONS.has(word) || SIZED.has(word) || UNSUPPORTED.has(word) || word === "sqrt" || word === "left" || word === "begin"))) throw new Unreadable();
    this.next();
  }
  private option(): void {
    const at = this.i;
    if (this.peek() === "[") this.raw("[", "]"); else this.i = at;
  }
  private delimiter(): void {
    const t = this.next();
    if (t === "" || /^[{}^_']/.test(t)) throw new Unreadable();
  }
  /** 从 open 跳到配对的 close 后面，中间不看。 */
  private raw(open: string, close: string): void {
    this.expect(open);
    for (let braces = 0; ;) {
      if (this.i >= this.s.length) throw new Unreadable();
      TOKEN.lastIndex = this.i;
      const t = TOKEN.exec(this.s)?.[0];
      if (!t || t.startsWith("%")) throw new Unreadable();
      this.i += t.length;
      if (!braces && t.startsWith(close)) return;
      if (t.startsWith("{")) braces++;
      else if (t.startsWith("}") && --braces < 0) throw new Unreadable();
    }
  }
  private environment(): void {
    for (let depth = 1; ;) {
      if (this.i >= this.s.length) throw new Unreadable();
      TOKEN.lastIndex = this.i;
      const t = TOKEN.exec(this.s)?.[0];
      if (!t || t.startsWith("%")) throw new Unreadable();
      this.i += t.length;
      if (t === "\\begin") depth++;
      if (t === "\\end" && !--depth) return this.raw("{", "}");
    }
  }
}

/** 读不准 = null。 */
export function parse(tex: string): Row | null {
  try { return new Reader(tex).row("", "none"); }
  catch (e) { if (e instanceof Unreadable) return null; throw e; }
}
