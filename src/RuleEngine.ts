import { Rule } from "./Rule";
import { GameState } from "./GameState";
import { Player } from "./Player";

export class RuleEngine {
    private rules: Rule[] = [];

    register(rule: Rule) {
        this.rules.push(rule);
    }

    canApply(gameState: GameState, player: Player, action: string, params?: any): boolean {
        return this.rules.every(rule => rule.canApply(gameState, player, action, params));
    }

    apply(gameState: GameState, player: Player, action: string, params?: any): void {
        this.rules.forEach(rule => rule.apply(gameState, player, action, params));
    }
}
