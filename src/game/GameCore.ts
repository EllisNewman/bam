import { DeckSummary } from './DeckSummary';
import { GameState } from '../GameState';
import { RuleEngine } from '../RuleEngine';
import { Player } from '../Player';
import { TurnResult, GameResult } from '../types';
import { GameInitializer } from './GameInitializer';

import { GameMode, defaultMode } from '../scoring/GameMode';

export class GameCore {
    public gameState: GameState;
    private readonly deckSummary: DeckSummary;
    public ruleEngine: RuleEngine;

    constructor(public readonly mode: GameMode = defaultMode) {
        this.gameState = GameInitializer.initializeGameState();
        this.deckSummary = new DeckSummary(this.gameState.deck);
        this.ruleEngine = GameInitializer.initializeRuleEngine(mode.scoring);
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
                if (this.gameState.deck.length === 0) return this.endGame();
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
        this.gameState.isNotFinished = false;
        // 计算所有玩家最终得分
        for (let index = 0; index < this.gameState.players.length; index++) {
            if (this.gameState.players[index].isFinished) continue;
            if (this.ruleEngine.canApply(this.gameState, index, "judgment", {isLog: false})) {
                this.ruleEngine.apply(this.gameState, index, "judgment", {isLog: false});
            }
            if (this.ruleEngine.canApply(this.gameState, index, "calculate_score", {type: "game_finish", isLog: false})) {
                this.ruleEngine.apply(this.gameState, index, "calculate_score", {type: "game_finish", isLog: false});
            }
            this.gameState.players[index].isFinished = true;
        }

        return {
            gameEnded: true
        };
    }

    winnerIndices(): number[] {
        return this.mode.winnerIndices(this.gameState.players.map(p => p.score));
    }

    getGameResult(): GameResult {
        const finalScores = this.gameState.players.map(({ name, score }) => ({ name, score }));
        const indices = this.winnerIndices();
        const winners = indices.map(i => finalScores[i].name);
        return { winner: winners[0] ?? '', winners, score: finalScores[indices[0]]?.score ?? 0, finalScores };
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
            deckSummary: this.deckSummary.forPlayer(
                currentPlayer?.hand ?? [], this.gameState.playedTiles, this.gameState.deck.length
            ),
            playedTiles: [...this.gameState.playedTiles],
            isFinished: !this.gameState.isNotFinished
        };
    }
} 