import { GameState } from '../GameState';
import { RuleEngine } from '../RuleEngine';
import { Player } from '../Player';
import { ActionResult, TurnResult, GameResult } from '../types';
import { GameInitializer } from './GameInitializer';

export class GameCore {
    public gameState: GameState;
    public ruleEngine: RuleEngine;

    constructor() {
        this.gameState = GameInitializer.initializeGameState();
        this.ruleEngine = GameInitializer.initializeRuleEngine();
    }

    // 添加玩家到游戏
    addPlayer(player: Player): boolean {
        if (this.gameState.players.length >= 4) return false; // 最多4人

        this.gameState.players.push(player);

        // 发牌给新玩家
        if (this.gameState.deck.length >= 11) {
            const tiles = this.gameState.deck.splice(0, 11);
            player.hand = tiles;
        }

        return true;
    }

    // 获取玩家
    getPlayer(playerIndex: number): Player {
        return this.gameState.players[playerIndex];
    }

    // 检查是否是当前玩家的回合
    isCurrentPlayer(playerIndex: number): boolean {
        return this.gameState.currentPlayerIndex === playerIndex;
    }

    // 检查是否可以应用规则
    canApply(playerIndex: number, action: string, params: any): boolean {
        return this.ruleEngine.canApply(this.gameState, playerIndex, action, params);
    }

    // 应用规则
    apply(playerIndex: number, action: string, params: any): void {
        this.ruleEngine.apply(this.gameState, playerIndex, action, params);
    }

    // 下一回合
    nextTurn(): TurnResult {
        if (this.ruleEngine.canApply(this.gameState, this.gameState.currentPlayerIndex, "next_turn", null)) {
            this.ruleEngine.apply(this.gameState, this.gameState.currentPlayerIndex, "next_turn", null);
            
            // 摸牌
            if (this.ruleEngine.canApply(this.gameState, this.gameState.currentPlayerIndex, "draw", null)) {
                this.ruleEngine.apply(this.gameState, this.gameState.currentPlayerIndex, "draw", null);
            }
            
            return {
                gameEnded: false,
                nextPlayerIndex: this.gameState.currentPlayerIndex
            };
        } else {
            // 游戏结束
            return this.endGame();
        }
    }

    // 结束游戏
    endGame(): TurnResult {
        // 计算所有玩家最终得分
        for (let index = 0; index < this.gameState.players.length; index++) {
            if (this.ruleEngine.canApply(this.gameState, index, "judgment", {isLog: false})) {
                this.ruleEngine.apply(this.gameState, index, "judgment", {isLog: false});
            }
            if (this.ruleEngine.canApply(this.gameState, index, "calculate_score", {type: "game_finish", isLog: false})) {
                this.ruleEngine.apply(this.gameState, index, "calculate_score", {type: "game_finish", isLog: false});
            }
        }

        return {
            gameEnded: true
        };
    }

    // 获取游戏结果
    getGameResult(): GameResult {
        // 找出获胜者
        let maxScore = 0;
        let winner = "";
        const finalScores = [];

        for (const player of this.gameState.players) {
            finalScores.push({ name: player.name, score: player.score });
            if (player.score > maxScore) {
                maxScore = player.score;
                winner = player.name;
            }
        }

        return { winner, score: maxScore, finalScores };
    }

    // 获取可序列化的游戏状态
    getSerializableGameState(forPlayerIndex: number = 0) {
        const currentPlayer = this.gameState.players[forPlayerIndex];
        return {
            currentPlayer: {
                name: currentPlayer?.name || '',
                hand: currentPlayer?.hand?.map(tile => ({ symbol: tile.toString() })) || [],
                score: currentPlayer?.score || 0
            },
            round: this.gameState.round,
            deckCount: this.gameState.deck.length,
            isFinished: !this.gameState.isNotFinished
        };
    }
} 