export type Difficulty = 1 | 2 | 3 | 4 | 5;

export type BotAction =
    | { action: 'change' | 'play'; params: { index: number } }
    | { action: 'sort'; params: { from: number; to: number } }
    | { action: 'swap'; params: [string, string] }
    | { action: 'settle' | 'judgment'; params: {} };

export interface BotView {
    readonly hand: readonly string[];
    readonly round: number;
    readonly deckCount: number;
    readonly opponentsRemaining: number;
    readonly difficulty: Difficulty;
    // 只对传入的模拟手牌评分，不访问房间或牌堆。
    evaluate(hand: readonly string[]): number;
}

export interface BotStrategy {
    plan(view: BotView): readonly BotAction[];
}
