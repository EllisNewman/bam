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
        return true;
    }

    apply(gameState: GameState, playerIndex: number, action: string, params?: any): void {
        if (action !== 'calculate_score') return;
        const isLog = params?.isLog;

        const player = gameState.players[playerIndex];
        let totalScore = 0;

        // 计算基础分数
        for (const combination of player.combination) {
            totalScore += this.scoringRule.getBasicScore(combination);
        }

        // 计算额外奖励分数
        totalScore += this.scoringRule.getBonusScore(player.combination);

        if(params?.type == "judgment"){
            // 判定操作，只展示当前得分
            if(isLog) console.log(`${player.name}目前的得分：${totalScore}`);  
        } else if(params?.type == "player_finish"){   
            // 结算操作，计算最终分数，结束回合并结束自己对局
            player.score = totalScore;
            if(isLog) console.log(`${player.name}进行结算。得分：${player.score}`);
            player.isFinished = true;       
        } else if(params?.type == "game_finish"){
            // 游戏结束操作，展示所有玩家结算的最终分数
            player.score = totalScore;
            if(isLog) console.log(`${player.name}的最终得分：${totalScore}`); 
        }
    }
} 