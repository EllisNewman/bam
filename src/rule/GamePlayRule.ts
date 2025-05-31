import { Rule } from "./Rule";
import { GameState } from "../GameState";
import { Player } from "../Player";

export const ScoreCheckRule: Rule = {
    name: "ScoreCheckRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        //检查行为是否为score_check
        if (action !== "score_check") return false;
        const player = gameState.players[currentPlayerIndex];
        return player.hand.length != 0;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        //检查行为是否为score_check
        if (action !== "score_check") return;
        //检查玩家手牌是否为空
        const player = gameState.players[currentPlayerIndex];
        
    }
}

/*export const TurnManageRule: Rule = {
    name: "TurnManageRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {

    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {

    }
}*/
