const test = require('node:test');
const assert = require('node:assert/strict');
const { studentsData } = require('../src/data/students');
const { executeNameJudgment, transformChar } = require('../src/rule/PlayerTileActionRule');
const { Tile } = require('../src/Tile');
const { ids, changes } = require('../public/art/catalog.mjs');
const { previewNames, segments, finalGroups, placeSeats } = require('../public/art/layout.mjs');

test('client catalog matches student IDs and kana changes', () => {
    assert.deepEqual(ids, Object.fromEntries(studentsData.map(s => [s.name, s.id])));
    for (let code = 0x30a0; code <= 0x30ff; code++) {
        const c = String.fromCharCode(code);
        assert.equal(changes[c] ?? c, transformChar(c));
    }
});

test('preview agrees with server, including collisions, repeated and adjacent names', () => {
    for (const { name } of studentsData) {
        for (const sequence of [name, name + name, 'ヒナタ' + name + 'アル', name + 'リオリオ']) {
            const hand = [...sequence].map(c => new Tile(c));
            const expected = executeNameJudgment(hand).matches.map(({ name, startIndex, endIndex }) =>
                ({ name, startIndex, endIndex }));
            assert.deepEqual(previewNames(hand), expected);
        }
    }
});

test('one portrait per name, even across a 6 + 5 row break', () => {
    const groups = previewNames([...'ホシノヒナアルカツミヨ'].map(symbol => ({ symbol })));
    assert.equal(segments(groups, 11).length, 3);
    const parts = segments(groups, 6);
    assert.deepEqual(parts.map(p => [p.row, p.column, p.span]), [[1,1,3],[1,4,2],[1,6,1],[2,1,1]]);
    assert.equal(parts.filter(p => !p.carry).length, 3);
    assert.ok(parts[2].split && parts[3].carry);
    assert.deepEqual(previewNames([]), []);
});

test('final hand only highlights authoritative ranges and preserves unmatched tiles', () => {
    const hand = [...'リオリオ'];
    assert.equal(finalGroups(hand, []).length, 4);
    const match = { name:'リオ', startIndex:2, endIndex:3 };
    const groups = finalGroups(hand, [{...match, startIndex:0, endIndex:-1}, match]);
    assert.deepEqual(groups.flatMap(g => g.tiles), hand);
    assert.deepEqual(groups.map(g => g.name), [undefined, undefined, 'リオ']);
});

test('relative seats preserve the original order and identity', () => {
    for (const positions of [['south'], ['south','north'], ['south','east','west'], ['south','east','north','west']]) {
        const players = positions.map((_, i) => ({isSelf:i === positions.length - 1}));
        const seats = placeSeats(players);
        assert.deepEqual(seats.map(p => p.side), [...positions.slice(1), 'south']);
        assert.equal(seats.at(-1).seat, players.length - 1);
    }
});

test('大厅按返回、空座、其他排序，搜索支持 ID 和房名且不改原数组', () => {
    const { browseRooms, enterable } = require('../public/art/lobby.mjs');
    const rooms = ['finished','playing','full','waiting','playing'].map((status,i) => ({
        id:'id'+i, name:'研习社'+i, status, players:i===2?4:1, maxPlayers:4, createdAt:i, canRejoin:i===4
    }));
    assert.deepEqual(browseRooms(rooms,'all','').map(r=>r.id), ['id4','id3','id2','id1','id0']);
    assert.deepEqual(browseRooms(rooms,'open','研习社'), [rooms[4],rooms[3]]);
    assert.deepEqual(browseRooms(rooms,'playing',' ID1 '), [rooms[1]]);
    assert.deepEqual(browseRooms(rooms,'full','研习社3'), []);
    assert.deepEqual(rooms.map(enterable), [false,false,false,true,true]);
    assert.equal(enterable(undefined),false);
    assert.equal(enterable({status:'waiting',players:4,maxPlayers:4}),false);
});
