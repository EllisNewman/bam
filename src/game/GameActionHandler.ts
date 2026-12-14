import { calculateScore } from '../rule/ScoreCalculationRule';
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
            
            if (action === 'swap' || action === 'sort') return { success: true, shouldBroadcast: true };

            if (action === 'judgment') {
                const names = player.combination.map(match => match.symbol).join('、');
                return {
                    success: true,
                    message: `判定：${names || '未匹配到姓名'}，当前得分：${calculateScore(player.combination, game.mode.scoring)}`
                };
            }

            // 根据操作类型决定是否结束回合
            const shouldEndTurn = action === 'play';
            const history = game.gameState.playedTiles;
            const message = shouldEndTurn
                ? `${player.name} 打出了「${history[history.length - 1]}」`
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
                message: action === 'sort' ? '无法移动到该位置' :
                    action === 'swap' ? '无法交换这两张牌' : `无法执行${action}操作`
            };
        }
    }

    // 统一的动作处理入口
    static handleAction(game: GameCore, playerIndex: number, action: string, params: any): ActionResult {
        if (!['play', 'change', 'swap', 'sort', 'judgment', 'settle'].includes(action)) {
            return { success: false, message: '无效操作' };
        }
        if (((action === 'play' || action === 'change') && !Number.isInteger(params?.index)) ||
            (action === 'swap' && (!Array.isArray(params) || params.length !== 2 ||
                !params.every(i => typeof i === 'string' && /^[1-9]\d*$/.test(i)) || params[0] === params[1]))) {
            return { success: false, message: '牌序参数无效' };
        }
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