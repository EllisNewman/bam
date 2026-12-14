import { studentNameMap } from '../data/students';
import { executeNameJudgment, transformChar } from '../rule/PlayerTileActionRule';
import { Tile } from '../Tile';
import { BotAction, BotStrategy, BotView } from './BotStrategy';

const names = [...studentNameMap.keys()];

// 在副本上构造一个姓名，记录与客户端一致的、从 1 开始的操作。
function arrange(hand: string[], offset: number, name: string, changes: boolean) {
    const next = hand.slice();
    const actions: BotAction[] = [];
    for (const target of name) {
        let index = next.indexOf(target, offset);
        if (index < 0 && changes) {
            index = next.findIndex((c, i) => i >= offset &&
                (transformChar(c) === target || transformChar(transformChar(c)) === target));
        }
        if (index < 0) return;
        while (next[index] !== target) {
            next[index] = transformChar(next[index]);
            actions.push({ action: 'change', params: { index: index + 1 } });
        }
        if (index !== offset) {
            [next[index], next[offset]] = [next[offset], next[index]];
            actions.push({ action: 'swap', params: [String(index + 1), String(offset + 1)] });
        }
        offset++;
    }
    return { next, actions, offset };
}

export class NameBot implements BotStrategy {
    plan(view: BotView): BotAction[] {
        const actions: BotAction[] = [];
        let hand = [...view.hand];
        let score = view.evaluate(hand);
        let offset = 0;
        const level = view.difficulty;
        const limit = level === 5 ? 5 : level >= 3 ? 1 : 0;
        for (let step = 0; step < limit; step++) {
            let best: ReturnType<typeof arrange>;
            let bestScore = score;
            for (const name of names) {
                const candidate = arrange(hand, offset, name, level >= 4);
                if (!candidate) continue;
                const value = view.evaluate(candidate.next);
                if (value > bestScore || (value === bestScore && best && candidate.actions.length < best.actions.length)) {
                    best = candidate;
                    bestScore = value;
                }
            }
            if (!best) break;
            actions.push(...best.actions);
            hand = best.next;
            offset = best.offset;
            score = bestScore;
        }

        const free = new Set(hand.map((_, i) => i));
        if (level >= 2) {
            const { matches } = executeNameJudgment(hand.map(c => new Tile(c)));
            for (const match of matches) {
                for (let i = match.startIndex; i <= match.endIndex; i++) free.delete(i);
            }
        }
        if (!free.size || !view.opponentsRemaining || view.deckCount <= 1 || score >= 150) {
            actions.push({ action: 'settle', params: {} });
        } else {
            const choices = [...free];
            const index = choices[Math.floor(Math.random() * choices.length)] + 1;
            actions.push({ action: 'play', params: { index } });
        }
        return actions;
    }
}
