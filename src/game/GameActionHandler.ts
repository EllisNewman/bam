import { ActionResult } from '../types';
import { GameCore } from './GameCore';

export class GameActionHandler {
    
    // 处理结算操作
    static handleSettleAction(game: GameCore, playerIndex: number): ActionResult {
        if (game.canApply(playerIndex, "judgment", {isLog: false})) {
            game.apply(playerIndex, "judgment", {isLog: false});
            if (game.canApply(playerIndex, "calculate_score", {type: "player_finish", isLog: false})) {
                game.apply(playerIndex, "calculate_score", {type: "player_finish", isLog: false});
                const player = game.getPlayer(playerIndex);
                return {
                    success: true,
                    message: `${player.name}进行结算，得分：${player.score}`,
                    shouldEndTurn: true,
                    shouldBroadcast: true
                };
            }
        }
        return {
            success: false,
            message: "无法进行结算"
        };
    }

    // 处理普通游戏动作
    static handleGameAction(game: GameCore, playerIndex: number, action: string, params: any): ActionResult {
        if (game.canApply(playerIndex, action, params)) {
            game.apply(playerIndex, action, params);
            const player = game.getPlayer(playerIndex);
            
            // 根据操作类型决定是否结束回合
            const shouldEndTurn = action === 'play';
            const message = shouldEndTurn 
                ? `${player.name}打出了牌` 
                : `${player.name}执行了${action}操作`;
            
            return {
                success: true,
                message,
                shouldEndTurn,
                shouldBroadcast: true
            };
        } else {
            return {
                success: false,
                message: `无法执行${action}操作`
            };
        }
    }

    // 统一的动作处理入口
    static handleAction(game: GameCore, playerIndex: number, action: string, params: any): ActionResult {
        // 检查是否是当前玩家的回合
        if (!game.isCurrentPlayer(playerIndex)) {
            return {
                success: false,
                message: "现在不是你的回合"
            };
        }

        try {
            if (action === 'settle') {
                return this.handleSettleAction(game, playerIndex);
            } else {
                return this.handleGameAction(game, playerIndex, action, params);
            }
        } catch (error) {
            console.error('处理游戏操作时出错:', error);
            return {
                success: false,
                message: "操作失败"
            };
        }
    }
} 