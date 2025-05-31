import { Rule } from "./Rule";
import { GameState } from "../GameState";
import { ScoringRule } from "../scoring/ScoringRule";

export class ScoreCalculationRule implements Rule {
    name = 'score_calculation';
    private scoringRule: ScoringRule;

    constructor(scoringRule: ScoringRule) {
        this.scoringRule = scoringRule;
    }

    setScoringRule(newRule: ScoringRule) {
        this.scoringRule = newRule;
    }

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        return action === 'calculate_score' && 
               gameState.combinationState?.completedCombinations?.length > 0;
    }

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        if (action !== 'calculate_score') return;

        const player = gameState.players[currentPlayerIndex];
        let totalScore = 0;

        // 计算基础分数
        for (const combination of gameState.combinationState.completedCombinations) {
            totalScore += this.scoringRule.getBasicScore(combination);
        }

        // 计算额外奖励分数
        totalScore += this.scoringRule.getBonusScore(
            gameState.combinationState.completedCombinations
        );

        // 更新玩家分数
        if (!player.score) player.score = 0;
        player.score += totalScore;
    }
} 