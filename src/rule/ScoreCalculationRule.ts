import { Rule } from "./Rule";
import { GameState } from "../GameState";
import { ScoringRule } from "../scoring/ScoringRule";
import { DefaultScoringRule } from "../scoring/DefaultScoringRule";

export class ScoreCalculationRule implements Rule {
    name = 'score_calculation';
    scoringRule: ScoringRule = DefaultScoringRule;

    constructor(scoringRule: ScoringRule) {
        this.scoringRule = scoringRule;
    }
    
    canApply(gameState: GameState, playerIndex: number, action: string, params?: any): boolean {
        if(action !== 'calculate_score') return false;
        if(gameState.players[playerIndex].combination?.length == 0 && params?.type == "judgment"){
            console.log("你还没有进行判定。先执行判定以计算得分");
            return false;
        }
        return true;
    }

    apply(gameState: GameState, playerIndex: number, action: string, params?: any): void {
        if (action !== 'calculate_score') return;

        const player = gameState.players[playerIndex];
        let totalScore = 0;

        // 计算基础分数
        for (const combination of player.combination) {
            totalScore += this.scoringRule.getBasicScore(combination);
        }

        // 计算额外奖励分数
        totalScore += this.scoringRule.getBonusScore(player.combination);

        if(params.last){
            // 更新玩家分数
            if (!player.score) player.score = 0;
            player.score = totalScore;
            console.log(`${player.name}进行结算。得分：${player.score}`);
            player.isFinished = true;
        } else {
            console.log(`${player.name}目前的得分：${totalScore}`);            
        }
    }
} 