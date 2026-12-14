import { Tile } from '../Tile';
import { Rule } from "./Rule";
import { GameState } from "../GameState";
import { ScoringRule } from "../scoring/ScoringRule";
import { DefaultScoringRule } from "../scoring/DefaultScoringRule";

export function calculateScore(matches: Tile[], rule: ScoringRule = DefaultScoringRule): number {
    return matches.reduce((sum, match) => sum + rule.getBasicScore(match), 0)
        + rule.getBonusScore(matches);
}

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
        const totalScore = calculateScore(player.combination, this.scoringRule);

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