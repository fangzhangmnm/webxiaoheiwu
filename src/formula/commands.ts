// 公式里的命令各要几个参数。created 2026-12-24 by Claude Code（会话 wxhw-kb1）
//   哪张表里都没有的 = 不认得：连着紧挨着写的 {…} 当一个字留着。
//   和 vendor/katex 对得上由 test/formula-edit.test.mjs 守：KaTeX 认得的每一条命令都拿来问一遍，换 KaTeX 版本漏了哪条会红。

const words = (s: string): string[] => s.trim().split(/\s+/);
const set = (s: string): ReadonlySet<string> => new Set(words(s));

/** 分子在上、分母在下，两层都能进去改。 */
export const FRACTIONS = set("frac dfrac tfrac cfrac binom dbinom tbinom");

/** 里面还是普通公式，能进去改的一层。 */
export const COVERS = set(`
  acute bar breve check ddot dot grave hat mathring tilde vec widecheck widehat widetilde
  overline underline underbar overbrace underbrace overgroup undergroup overlinesegment underlinesegment
  overleftarrow overrightarrow overleftrightarrow underleftarrow underrightarrow underleftrightarrow
  overleftharpoon overrightharpoon Overrightarrow utilde boxed`);

/** 整个当一个字：字体、文字、颜色、别的。值 = 几个参数。 */
export const ARGS: ReadonlyMap<string, number> = new Map<string, number>([
  ...words(`
    mathbb mathbf mathcal mathfrak mathit mathnormal mathrm mathscr mathsf mathtt Bbb bm bold boldsymbol frak pmb emph
    text textbf textcircled textit textmd textnormal textrm textsf texttt textup hbox mbox fbox
    mathbin mathclose mathinner mathop mathopen mathord mathpunct mathrel operatorname operatornamewithlimits
    phantom hphantom vphantom smash llap rlap clap mathllap mathrlap mathclap vcenter
    cancel bcancel xcancel sout angl phase tag substack url mod pod pmod hspace
    bra ket braket Bra Ket Braket set Set includegraphics c r u v H
    color blue blueA blueB blueC blueD blueE gray grayA grayB grayC grayD grayE grayF grayG grayH grayI green greenA greenB greenC greenD greenE
    goldA goldB goldC goldD goldE kaBlue kaGreen maroonA maroonB maroonC maroonD maroonE mintA mintB mintC orange pink
    purple purpleA purpleB purpleC purpleD purpleE red redA redB redC redD redE tealA tealB tealC tealD tealE
    xLeftarrow xLeftrightarrow xRightarrow xhookleftarrow xhookrightarrow xleftarrow xleftequilibrium xleftharpoondown xleftharpoonup
    xleftrightarrow xleftrightharpoons xlongequal xmapsto xrightarrow xrightequilibrium xrightharpoondown xrightharpoonup
    xrightleftarrows xrightleftharpoons xtofrom xtwoheadleftarrow xtwoheadrightarrow`).map((n) => [n, 1] as const),
  ...words("TextOrMath colorbox textcolor href htmlClass htmlId htmlStyle htmlData overset underset stackrel raisebox rule").map((n) => [n, 2] as const),
  ["fcolorbox", 3], ["mathchoice", 4], ["genfrac", 6],
]);

/** 后面要跟一个括号之类的定界符：\bigl( 。 */
export const SIZED = set("big Big bigg Bigg bigl Bigl biggl Biggl bigr Bigr biggr Biggr bigm Bigm biggm Biggm middle");

/** 后面直接跟一个长度，不带花括号：\kern1em 。 */
export const LENGTHS = set("kern mkern hskip mskip");

/** 会改变后面怎么读的（定义新命令、改括号、按字符读），看不准就不接手，整条公式退回原文编辑。 */
export const UNSUPPORTED = set(`
  def gdef edef xdef let futurelet global long newcommand renewcommand providecommand char verb above
  begingroup endgroup bgroup egroup expandafter noexpand message errmessage show tmspace hline hdashline
  end right`);

/** 不能给它挂上下标的：换行、把一层劈成上下两半的、从这里往后改字体和大小的。挂上去会读成别的意思，要先垫一个 {}。 */
const NOT_BASE = set(`
  newline over atop choose brace brack nobreak allowbreak displaystyle textstyle scriptstyle scriptscriptstyle
  bf it rm sf tt cal color tiny sixptsize scriptsize footnotesize small normalsize large Large LARGE huge Huge`);
export function canCarryScripts(text: string): boolean {
  if (text.startsWith("\\\\")) return false;
  if (/^[²³¹⁰-ₜ]/.test(text)) return false;   // ² ₙ 这类字本身就是标，KaTeX 会和后面的 ^ 撞
  const word = /^\\([a-zA-Z]+)/.exec(text);
  return !word || !NOT_BASE.has(word[1]!);
}

/** 管着后面所有字的，或者把一层劈开的：不能单独包进一层里。 */
export function startsMode(text: string): boolean {
  const word = /^\\([a-zA-Z]+)/.exec(text)?.[1];
  return text.startsWith("\\\\") || (!!word && (NOT_BASE.has(word) || word === "middle"));
}

/** 不要参数的：\alpha、\sum、\to、\quad。\log{n} 的 {n} 不归它。 */
export const SYMBOLS = set(`
  AA Alpha And Bbbk Beta Box Bumpeq Cap Chi Colonapprox Coloneq Coloneqq Colonsim Complex Cup DOTSB DOTSI DOTSX Dagger Darr Delta Diamond Doteq
  Downarrow Epsilon Eqcolon Eqqcolon Eta Finv Game Gamma Harr Huge Im Iota Join KaTeX Kappa LARGE LaTeX Lambda Large Larr Leftarrow Leftrightarrow
  Lleftarrow Longleftarrow Longleftrightarrow Longrightarrow Lrarr Lsh Mu N Nu Omega Omicron P Phi Pi Pr Psi R Rarr Re Reals Rho Rightarrow Rrightarrow
  Rsh S Sigma Subset Supset Tau TeX Theta Uarr Uparrow Updownarrow Upsilon Vdash Vert Vvdash Xi Z Zeta aa alef alefsym aleph allowbreak alpha amalg
  angle angln approx approxcolon approxcoloncolon approxeq arccos arcctg arcsin arctan arctg arg argmax argmin ast asymp atop backepsilon backprime
  backsim backsimeq backslash barwedge because beta beth between bf bigcap bigcirc bigcup bigodot bigoplus bigotimes bigsqcup bigstar bigtriangledown
  bigtriangleup biguplus bigvee bigwedge blacklozenge blacksquare blacktriangle blacktriangledown blacktriangleleft blacktriangleright bmod bot bowtie
  boxdot boxminus boxplus boxtimes brace brack bull bullet bumpeq cal cap cdot cdotp cdots centerdot ch checkmark chi choose circ circeq circlearrowleft
  circlearrowright circledR circledS circledast circledcirc circleddash clubs clubsuit cnums colon colonapprox coloncolon coloncolonapprox
  coloncolonequals coloncolonminus coloncolonsim coloneq coloneqq colonequals colonminus colonsim complement cong coprod copyright cos cosec cosh cot
  cotg coth csc ctg cth cup curlyeqprec curlyeqsucc curlyvee curlywedge curvearrowleft curvearrowright dArr dag dagger daleth darr dashleftarrow
  dashrightarrow dashv dblcolon ddag ddagger ddots deg degree delta det diagdown diagup diamond diamonds diamondsuit digamma dim displaystyle div
  divideontimes doteq doteqdot dotplus dots dotsb dotsc dotsi dotsm dotso dotsx doublebarwedge doublecap doublecup downarrow downdownarrows
  downharpoonleft downharpoonright ell empty emptyset enskip enspace epsilon eqcirc eqcolon eqqcolon eqsim eqslantgtr eqslantless equalscolon
  equalscoloncolon equiv eta eth exist exists exp fallingdotseq flat footnotesize forall frown gamma gcd ge geq geqq geqslant gets gg ggg gggtr gimel
  gnapprox gneq gneqq gnsim gt gtrapprox gtrdot gtreqless gtreqqless gtrless gtrsim gvertneqq hArr harr hbar hearts heartsuit hom hookleftarrow
  hookrightarrow hslash huge iff iiint iint image imageof imath impliedby implies in inf infin infty injlim int intercal intop iota isin it jmath kappa
  ker lArr lBrace lVert lambda land lang langle large larr lbrace lbrack lceil ldotp ldots le leadsto leftarrow leftarrowtail leftharpoondown
  leftharpoonup leftleftarrows leftrightarrow leftrightarrows leftrightharpoons leftrightsquigarrow leftthreetimes leq leqq leqslant lessapprox lessdot
  lesseqgtr lesseqqgtr lessgtr lesssim lfloor lg lgroup lhd lim liminf limsup ll llbracket llcorner lll llless lmoustache ln lnapprox lneq lneqq lnot
  lnsim log longleftarrow longleftrightarrow longmapsto longrightarrow looparrowleft looparrowright lor lozenge lparen lq lrArr lrarr lrcorner lt ltimes
  lvert lvertneqq maltese mapsto mathellipsis mathsterling mathstrut max measuredangle medspace mho mid min minuscolon minuscoloncolon minuso models mp
  mu multimap nLeftarrow nLeftrightarrow nRightarrow nVDash nVdash nabla natnums natural ncong ne nearrow neg negmedspace negthickspace negthinspace neq
  newline nexists ngeq ngeqq ngeqslant ngtr ni nleftarrow nleftrightarrow nleq nleqq nleqslant nless nmid nobreak nobreakspace nonumber normalsize notag
  notin notni nparallel nprec npreceq nrightarrow nshortmid nshortparallel nsim nsubseteq nsubseteqq nsucc nsucceq nsupseteq nsupseteqq ntriangleleft
  ntrianglelefteq ntriangleright ntrianglerighteq nu nvDash nvdash nwarrow odot oiiint oiint oint omega omicron ominus oplus ordinarycolon origof oslash
  otimes over owns parallel partial perp phi pi pitchfork plim plusmn pm pounds prec precapprox preccurlyeq preceq precnapprox precneqq precnsim precsim
  prime prod projlim propto psi qquad quad rArr rBrace rVert rang rangle rarr ratio rbrace rbrack rceil real reals relax restriction rfloor rgroup rhd
  rho rightarrow rightarrowtail rightharpoondown rightharpoonup rightleftarrows rightleftharpoons rightrightarrows rightsquigarrow rightthreetimes
  risingdotseq rm rmoustache rparen rq rrbracket rtimes rvert scriptscriptstyle scriptsize scriptstyle sdot searrow sec sect setminus sf sh sharp
  shortmid shortparallel sigma sim simcolon simcoloncolon simeq sin sinh sixptsize small smallfrown smallint smallsetminus smallsmile smile space spades
  spadesuit sphericalangle sqcap sqcup sqsubset sqsubseteq sqsupset sqsupseteq square star sub sube subset subseteq subseteqq subsetneq subsetneqq succ
  succapprox succcurlyeq succeq succnapprox succneqq succnsim succsim sum sup supe supset supseteq supseteqq supsetneq supsetneqq surd swarrow tan tanh
  tau textcopyright textregistered textstyle tg th therefore theta thetasym thickapprox thicksim thickspace thinspace times tiny to top triangle
  triangledown triangleleft trianglelefteq triangleq triangleright trianglerighteq tt twoheadleftarrow twoheadrightarrow uArr uarr ulcorner unlhd unrhd
  uparrow updownarrow upharpoonleft upharpoonright uplus upsilon upuparrows urcorner vDash varDelta varGamma varLambda varOmega varPhi varPi varPsi
  varSigma varTheta varUpsilon varXi varepsilon varinjlim varkappa varliminf varlimsup varnothing varphi varpi varprojlim varpropto varrho varsigma
  varsubsetneq varsubsetneqq varsupsetneq varsupsetneqq vartheta vartriangle vartriangleleft vartriangleright varvdots vcentcolon vdash vdots vee veebar
  vert wedge weierp wp wr xi yen zeta`);

export const known = (name: string): boolean => [FRACTIONS, COVERS, ARGS, SIZED, LENGTHS, UNSUPPORTED, SYMBOLS].some((t) => t.has(name)) || ["sqrt", "not", "left", "begin", "limits", "nolimits"].includes(name);
