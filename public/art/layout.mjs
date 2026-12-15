import { ids } from './catalog.mjs';

// Private visual hints only. Results always use the server's actual intervals.
const maxLetters = Math.max(...Object.keys(ids).map(name => name.length));
export function previewNames(cards) {
    const groups = [];
    for (let start = 0; start < cards.length;) {
        const limit = Math.min(start + maxLetters, cards.length);
        let end = limit;
        for (; end > start; end--) {
            const name = cards.slice(start, end).map(c => c.symbol).join('');
            if (Object.hasOwn(ids, name)) {
                groups.push({ name, startIndex: start, endIndex: end - 1 });
                break;
            }
        }
        start = Math.max(start + 1, end);
    }
    return groups;
}

export function segments(groups, columns) {
    return groups.flatMap(({ name, startIndex, endIndex }) => {
        const parts = [];
        for (let i = startIndex; i <= endIndex;) {
            const row = Math.floor(i / columns);
            const end = Math.min(endIndex, (row + 1) * columns - 1);
            parts.push({
                key: [name, startIndex, endIndex, row].join('/'),
                name, startIndex, endIndex,
                carry: i !== startIndex, split: end < endIndex,
                row: row + 1, column: i % columns + 1, span: end - i + 1
            });
            i = end + 1;
        }
        return parts;
    });
}

export function finalGroups(hand = [], matches = []) {
    const groups = [];
    for (let start = 0; start < hand.length;) {
        const match = matches.find(m => m.startIndex === start && Number.isInteger(m.endIndex)
            && m.endIndex >= start && m.endIndex < hand.length
            && hand.slice(start, m.endIndex + 1).join('') === m.name);
        const end = match ? match.endIndex + 1 : start + 1;
        groups.push({ start, name: match?.name, tiles: hand.slice(start, end) });
        start = end;
    }
    return groups;
}

export function placeSeats(players) {
    const me = players.findIndex(p => p.isSelf);
    if (me < 0) return [];
    const positions = [[], ['south'], ['south', 'north'], ['south', 'east', 'west'],
        ['south', 'east', 'north', 'west']][players.length];
    return players.map((player, seat) => ({
        ...player, seat, side: positions[(seat - me + players.length) % players.length]
    }));
}
