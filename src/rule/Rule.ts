import { GameState } from "../GameState";
import { Player } from "../Player";

export interface Rule {
    name: string;

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean;

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void;
}
