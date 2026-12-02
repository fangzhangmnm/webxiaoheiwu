export interface Graph2Upgrade {
    /** 3.0 形状的 graph.json。 */
    json: Record<string, unknown>;
    /** 旧页名 → 路径（每一页都有）。 */
    paths: Map<string, string>;
    /** 读进来时改了名的页（from = 旧页名，to = 新路径）；没有 = 空。 */
    renamed: {
        from: string;
        to: string;
    }[];
}
export declare function upgradeGraph2(json: Record<string, unknown>): Graph2Upgrade;
