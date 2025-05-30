import { Rule } from "./Rule";
import { GameState } from "../GameState";
import { Player } from "../Player";

export const PlayTileRule: Rule = {
    name: "PlayTileRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        const player = gameState.players[currentPlayerIndex];
        //检查行为是否为play
        if (action !== "play") return false;
        //检查牌是否在手牌中
        const tileIndex = params?.index - 1;
        if (!tileIndex || tileIndex < 0 || tileIndex >= player.hand.length || player.hand[tileIndex] === undefined) return false;
        return true;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        const player = gameState.players[currentPlayerIndex];
        //检查行为是否为play
        if (action !== "play") return;
        //检查牌是否在手牌中
        const tileIndex = params?.index - 1;
        const tile = player.hand[tileIndex];
        if (tile) {
            //从手牌中移除
            player.hand.splice(tileIndex, 1);
            console.log(`${player.name}打出了 ${tile.toString()}`);
        }
    }
};

export const SwapTileRule: Rule = {
    name: "SwapTileRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: string[]): boolean {
        const player = gameState.players[currentPlayerIndex];
        //检查行为是否为swap
        if (action !== "swap") return false;
        //检查牌是否在手牌中
        if (!params || params.length !== 2) return false;
        const tileIndex1 = parseInt(params[0]) - 1;
        const tileIndex2 = parseInt(params[1]) - 1;
        if (isNaN(tileIndex1) || tileIndex1 < 0 || tileIndex1 >= player.hand.length || player.hand[tileIndex1] === undefined) return false;
        if (isNaN(tileIndex2) || tileIndex2 < 0 || tileIndex2 >= player.hand.length || player.hand[tileIndex2] === undefined) return false;
        return true;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: string[]): void {
        const player = gameState.players[currentPlayerIndex];
        //检查行为是否为swap
        if (action !== "swap") return;
        //检查牌是否在手牌中
        if (!params || params.length !== 2) return;
        const tileIndex1 = parseInt(params[0]) - 1;
        const tileIndex2 = parseInt(params[1]) - 1;
        const tile1 = player.hand[tileIndex1];
        const tile2 = player.hand[tileIndex2];
        if (tile1 && tile2) {
            //交换两张牌的顺序
            player.hand[tileIndex1] = tile2;
            player.hand[tileIndex2] = tile1;
            console.log(`${player.name}交换了 ${tile1.toString()} 和 ${tile2.toString()}`);
        }
    }
};

export const DrawTileRule: Rule = {
    name: "DrawTileRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        const player = gameState.players[currentPlayerIndex];
        if (action !== "draw") return false;
        if (gameState.deck.length === 0) return false;
        if (player.hand.length >= player.MAX_HAND) return false;
        return true;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        const player = gameState.players[currentPlayerIndex];
        if (action !== "draw") return;
        if (gameState.deck.length === 0) return;
        const tile = gameState.deck.splice(0, 1);
        if (tile) {
            //添加至末尾
            player.hand = player.hand.concat(tile);
            console.log(`${player.name}获得一张新牌：${tile.toString()}`);
        }
    }
};
