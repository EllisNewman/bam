import { transformChar } from '../rule/PlayerTileActionRule';
import { Tile } from '../Tile';

// 仅在发牌前读取完整牌组。固定顺序，避免通过键顺序泄露洗牌结果。
export class DeckSummary {
    private readonly counts = new Map<string, number>();
    private readonly base = new Map<string, string>();
    private readonly total: number;

    constructor(deck: readonly Tile[]) {
        this.total = deck.length;
        for (const symbol of deck.map(tile => tile.symbol).sort()) {
            this.counts.set(symbol, (this.counts.get(symbol) ?? 0) + 1);
            let form = symbol;
            while (!this.base.has(form)) {
                this.base.set(form, symbol);
                form = transformChar(form);
            }
        }
    }

    // 未见张数包含其他玩家的手牌。各候选上限不能相加作为实际牌堆数。
    forPlayer(hand: readonly Tile[], discards: readonly string[], deckCount: number) {
        const unseen = new Map(this.counts);
        for (const symbol of [...discards, ...hand.map(tile => tile.symbol)]) {
            const base = this.base.get(symbol);
            if (base) unseen.set(base, Math.max(0, unseen.get(base)! - 1));
        }
        return {
            total: this.total,
            candidates: [...unseen].map(([symbol, count]) => ({
                symbol, max: Math.min(count, deckCount)
            })).filter(item => item.max > 0)
        };
    }
}
