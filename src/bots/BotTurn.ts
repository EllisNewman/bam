import { BotAction, BotStrategy, BotView } from './BotStrategy';

// 同步执行一次有限的回合计划，失败时走正常结算入口，避免阻塞后续玩家。
export function runBotTurn(strategy: BotStrategy, view: BotView, submit: (move: BotAction) => boolean) {
    try {
        const plan = strategy.plan(view);
        for (const move of plan.slice(0, 40)) {
            if (!submit(move)) break;
            if (move.action === 'play' || move.action === 'settle') return;
        }
    } catch (error) {
        console.error('Bot 决策异常', error);
    }
    submit({ action: 'settle', params: {} });
}
