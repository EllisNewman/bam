import { Rule } from "./Rule";
import { GameState } from "../GameState";
import { Player } from "../Player";

export const NextTurnRule: Rule = {
    name: "NextTurnRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        //检查行为是否为next_turn
        if (action !== "next_turn") return false;
        const deck = gameState.deck;
        if (deck.length <= 0) return false;
        var totalFinished = 0;
        for(let index = 0; index < gameState.players.length; index++){
            if(gameState.players[index].isFinished) totalFinished++;
        }
        if(totalFinished >= gameState.players.length) return false;
        return true;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        //检查行为是否为next_turn
        if (action !== "next_turn") return;
        //移动至下一个玩家
        const playerCnt: number = gameState.players.length;
        if(gameState.currentPlayerIndex == playerCnt - 1){
            gameState.currentPlayerIndex = 0;
            gameState.round++;
        }else{
            gameState.currentPlayerIndex = gameState.currentPlayerIndex + 1;
        }
        if(gameState.getCurrentPlayer().isFinished) {
            this.apply(gameState, gameState.currentPlayerIndex, "next_turn", null);
        }
    }
}

/*export const TurnManageRule: Rule = {
    name: "TurnManageRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {

    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {

    }
}*/
