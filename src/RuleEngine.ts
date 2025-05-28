import { Rule } from "./rule/Rule";
import { GameState } from "./GameState";
import { Player } from "./Player";

export class RuleEngine {
    private rules: Rule[] = [];

    register(rule: Rule) {
        this.rules.push(rule);
    }

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        return this.rules.some(rule => rule.canApply(gameState, currentPlayerIndex, action, params));
    }

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        this.rules.forEach(rule => rule.apply(gameState, currentPlayerIndex, action, params));
    }
}
