import { Tile } from "../Tile";

export interface ScoringRule {
    /**
     * 计算单个组合的基础分数
     * @param combination 牌组合信息
     * @returns 基础分数
     */
    getBasicScore(combination: Tile): number;

    /**
     * 计算多个组合的额外奖励分数
     * @param combinations 多个牌组合信息
     * @returns 奖励分数
     */
    getBonusScore(combinations: Tile[]): number;
} 