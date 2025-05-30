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
        // 从牌堆顶端拿出1张牌进行分发
        // const tiles = gameState.deck.splice(0, 1);
        // console.log(`获得一张新牌：${tiles.toString()}`);
        // gameState.players[currentPlayerIndex].hand = gameState.players[currentPlayerIndex].hand.concat(tiles);
    }
}

/*export const TurnManageRule: Rule = {
    name: "TurnManageRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {

    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {

    }
}*/
