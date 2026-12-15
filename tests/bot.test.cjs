const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GameRoom } = require('../src/managers/GameRoom');
const { Tile } = require('../src/Tile');

function setup(t, strategy) {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const room = new GameRoom('test', '测试', 4, undefined, strategy);
    const join = id => {
        assert.ok(room.addPlayer(id, id));
        room.addSocket(id, { emit() {} });
        room.handlePlayerRoomStatusAction(id, true);
    };
    join('host');
    const add = difficulty => room.configureBot('host', { operation: 'add', difficulty });
    return { room, join, add, tick: () => t.mock.timers.tick(3000) };
}

test('仅等待中的房主可以管理 Bot，不能挤占真人座位或超过四人', t => {
    const { room, join, add } = setup(t);
    join('guest');
    room.configureBot('guest', { operation: 'add', difficulty: 1 });
    add(6);
    assert.equal(room.getPlayerCount(), 2);
    add(2);
    add(4);
    add(5);
    assert.equal(room.getPlayerCount(), 4);
    room.configureBot('host', { operation: 'remove', botId: 'guest' });
    assert.ok(room.hasUser('guest'));
    room.configureBot('host', { operation: 'remove', botId: 'bot-1' });
    room.configureBot('host', { operation: 'update', botId: 'bot-2', difficulty: 5 });
    room.startGame('host', false);
    assert.equal(room.status, 'playing');
    room.configureBot('host', { operation: 'remove', botId: 'bot-2' });
    assert.equal(room.getPlayersInfo('host')[2].difficulty, 5);
});

test('真人与三个 Bot 轮流操作直到终局，续局保留难度', t => {
    const { room, add, tick } = setup(t);
    [1,3,5].forEach(add);
    room.startGame('host', false);
    for (let i = 0; i < 120 && room.status === 'playing'; i++) {
        if (room.gameCore.isCurrentPlayer(0)) assert.ok(room.handleAction('host', 'play', {index:1}));
        else tick();
    }
    assert.equal(room.status, 'finished');
    assert.equal(room.gameCore.getGameResult().finalScores.length, 4);
    room.restart('host');
    assert.deepEqual(room.getPlayersInfo('host').slice(1).map(p => p.difficulty), [1,3,5]);
    room.startGame('host', false);
    assert.equal(room.status, 'playing');
});

test('自定义策略只拿到公开信息与自己的手牌副本，非法计划触发结算', t => {
    let view;
    const { room, tick, add } = setup(t, {plan(v) {
        view = v;
        v.hand[0] = 'X';
        return [{action:'play',params:{index:999}}];
    }});
    add(4);
    room.startGame('host',false);
    room.handleAction('host','play',{index:1});
    tick();
    assert.deepEqual(Object.keys(view).sort(), ['deckCount','difficulty','evaluate','hand','opponentsRemaining','round']);
    assert.notEqual(room.getPlayer('bot-1').hand[0].symbol,'X');
    assert.ok(room.getPlayer('bot-1').isFinished);
    assert.ok(room.gameCore.isCurrentPlayer(0));
});

test('真人全离线暂停 Bot，恢复后继续，多人中 Bot 完成回合后交给下一位真人', t => {
    const {room, add, join, tick} = setup(t);
    add(1);
    join('guest');
    room.startGame('host',false);
    room.handleAction('host','play',{index:1});
    room.markPlayerOffline('host');
    room.markPlayerOffline('guest');
    assert.ok(room.isEmpty());
    tick();
    assert.ok(room.gameCore.isCurrentPlayer(1));
    room.addSocket('guest',{emit(){}});
    tick();
    assert.ok(room.gameCore.isCurrentPlayer(2));
});

for (const [level, cards, score] of [[1,'アアア',0],[2,'アル',30],[3,'ルア',30],[4,'ルァ',30],[5,'ルァナヒ',60]]) {
    test('难度 ' + level + ' 通过玩家操作完成结算', t => {
        const { room, add, tick } = setup(t);
        add(level);
        // 回合切换时还会摸一张牌，固定这张牌以隔离随机牌局对策略样例的影响。
        room.gameCore.gameState.deck[0] = new Tile('ン');
        room.getPlayer('bot-1').hand = Array.from(cards, c => new Tile(c));
        room.startGame('host',false);
        room.handleAction('host','settle',{});
        tick();
        assert.equal(room.status,'finished');
        assert.ok(room.getPlayer('bot-1').score >= score);
    });
}

test('Bot 使用不重复的学生名和 [BOT] 后缀，续局不改名', t => {
    const { studentNameMap } = require('../src/data/students');
    const { room, add, tick } = setup(t, {plan: () => [{action: 'settle', params: {}}]});
    for (let i = 0; i < 3; i++) add(2);
    const names = () => room.getPlayersInfo('host').filter(p => p.botId).map(p => p.name);
    const before = names();
    assert.equal(new Set(before).size, 3);
    for (const name of before) {
        assert.ok(name.endsWith('[BOT]'));
        assert.ok(studentNameMap.has(name.slice(0, -5)));
    }
    room.startGame('host', false);
    room.handleAction('host', 'settle', {});
    for (let i = 0; i < 3; i++) tick();
    assert.equal(room.status, 'finished');
    room.restart('host');
    assert.deepEqual(names(), before);
});

for (const [sample, delay] of [[0, 1000], [0.5, 2000], [0.999999, 3000]]) {
    test('Bot 每回合等待 ' + delay + ' 毫秒再行动', t => {
        const { room, add } = setup(t);
        add(1);
        room.startGame('host', false);
        t.mock.method(Math, 'random', () => sample);
        room.handleAction('host', 'settle', {});
        t.mock.timers.tick(delay - 1);
        assert.equal(room.status, 'playing');
        t.mock.timers.tick(1);
        assert.equal(room.status, 'finished');
    });
}

test('电脑玩家的座签同时提供难度和已确认的出牌', t => {
    const { room, tick, add } = setup(t, { plan: () => [{ action:'play', params:{index:1} }] });
    add(4);
    room.startGame('host',false);
    const symbol = room.getPlayer('bot-1').hand[0].symbol;
    room.handleAction('host','play',{index:1});
    tick();
    const bot = room.getPlayersInfo('host')[1];
    assert.equal(bot.difficulty,4);
    assert.deepEqual(bot.discards,[symbol]);
});
