import { Rule } from "./Rule";
import { GameState } from "../GameState";
import { Player } from "../Player";

export const NextTurnRule: Rule = {
    name: "NextTurnRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        //检查行为是否为play
        if (action !== "next_turn") return false;
        const deck = gameState.deck;
        return deck.length > 0;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        //检查行为是否为next_turn
        if (action !== "next_turn") return;
        //移动至下一个玩家
        const playerCnt: number = gameState.players.length;
        gameState.currentPlayerIndex = gameState.currentPlayerIndex == playerCnt - 1 ? 0 : gameState.currentPlayerIndex + 1;
    }
}

/*export const TurnManageRule: Rule = {
    name: "TurnManageRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {

    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {

    }
}*/
