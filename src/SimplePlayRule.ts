import { Rule } from "./Rule";
import { GameState } from "./GameState";
import { Player } from "./Player";

export const SimplePlayRule: Rule = {
    name: "SimplePlayRule",

    canApply(gameState: GameState, player: Player, action: string, params?: any): boolean {
        if (action !== "play") return true;
        const tileStr = params?.tile;
        if (!tileStr) return false;
        return player.hand.some(t => t.toString() === tileStr);
    },

    apply(gameState: GameState, player: Player, action: string, params?: any): void {
        if (action !== "play") return;
        const tileStr = params?.tile;
        const idx = player.hand.findIndex(t => t.toString() === tileStr);
        if (idx >= 0) {
            player.hand.splice(idx, 1);
            console.log(`${player.name} 出了 ${tileStr}`);
        }
    }
};
