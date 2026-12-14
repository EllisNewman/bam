import { ScoringRule } from './ScoringRule';
import { DefaultScoringRule } from './DefaultScoringRule';

export interface GameMode {
    scoring: ScoringRule;
    // 使用座位索引区分同名玩家。
    winnerIndices(scores: readonly number[]): number[];
}

export const defaultMode: GameMode = {
    scoring: DefaultScoringRule,
    winnerIndices(scores) {
        const best = Math.max(...scores);
        return scores.flatMap((score, index) => score === best ? [index] : []);
    }
};
