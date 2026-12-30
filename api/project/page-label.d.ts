/** 列表里显示的页名：开着「收起页名开头的日期」且页名里有立项日期、去掉之后还有名字 → 只显示其余；否则原样。只管显示。 */
export declare function listName(name: string, hide: boolean): string;
/** 同一条规则，吃的是已经去掉扩展名的名字（章节名框用，v3.1.2）。 */
export declare function foldDatePrefix(shown: string, hide: boolean): string;
/** 目录里改名：框里是收起日期之后的那一段，人改的也是那一段，原来的日期和分隔接回去；人自己打了日期就照打的算。 */
export declare function unfoldTyped(name: string, typed: string, hide: boolean): string;
/** 页时间戳的短显示：今年 → M/D HH:mm；别的年 → YYYY/M/D。0 = 不知道 → 空。 */
export declare function fmtTime(ms: number): string;
