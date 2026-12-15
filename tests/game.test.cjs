const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GameRoom } = require('../src/managers/GameRoom');
const { Tile } = require('../src/Tile');

const hand = text => Array.from(text, symbol => new Tile(symbol));

function setup(ids, mode) {
    const room = new GameRoom('test', '测试', ids.length, mode);
    const events = {};
    for (const id of ids) {
        events[id] = {};
        assert.ok(room.addPlayer(id, id));
        room.addSocket(id, { emit(key, data) { events[id][key] = data; } });
        room.handlePlayerRoomStatusAction(id, true);
    }
    return { room, events };
}

function start(ids, mode) {
    const game = setup(ids, mode);
    game.room.startGame(ids[0], ids.length === 1);
    assert.equal(game.room.status, 'playing');
    return game;
}

test('满房重复加入不改变座位或牌堆，非房主及未准备时无法开局', () => {
    const { room } = setup('ab');
    const state = room.gameCore.gameState;
    const count = state.deck.length;
    assert.ok(room.addPlayer('a', 'a'));
    assert.equal(room.addPlayer('c', 'c'), false);
    assert.equal(state.players.length, 2);
    assert.equal(state.deck.length, count);
    assert.equal(room.handleAction('a', 'settle'), false);
    room.startGame('b', false);
    room.handlePlayerRoomStatusAction('b', false);
    room.startGame('a', false);
    assert.equal(room.status, 'waiting');
    room.leave('a');
    assert.equal(room.getPlayersInfo('b')[0].isHost, true);
    assert.equal(state.deck.length, count + 11);
});

test('仅允许当前玩家使用约定动作和有效牌序', () => {
    const { room } = start('ab');
    const original = room.getPlayer('a').showHand();
    assert.equal(room.handleAction('b', 'settle'), false);
    for (const [action, params] of [['draw'], ['next_turn'], ['calculate_score'], ['play', {index: 0}],
        ['change', {index: 1.5}], ['swap', ['1a', '2']], ['swap', ['1','1']]]) {
        assert.equal(room.handleAction('a', action, params), false);
    }
    assert.equal(room.getPlayer('a').showHand(), original);
});

test('按牌序取最长姓名，判定只回本人，零匹配清除旧分数', () => {
    const { room, events } = start('ab');
    const a = room.getPlayer('a');
    a.hand = hand('ヒナタ');
    room.handleAction('a', 'judgment');
    assert.match(events.a.message.text, /ヒナタ.*50/);
    assert.doesNotMatch(events.b.message.text, /ヒナタ/);
    assert.equal(a.score, 0);
    assert.ok(room.handleAction('a', 'swap', ['1','3']));
    a.hand = hand('アアア');
    room.handleAction('a', 'settle');
    assert.equal(a.score, 0);
    assert.deepEqual(a.combination, []);
    assert.ok(room.gameCore.isCurrentPlayer(1));
});

test('变牌循环不结束回合', () => {
    const { room } = start('ab');
    for (const cycle of ['ツヅッツ', 'ハバパハ']) {
        const a = room.getPlayer('a');
        a.hand = hand(cycle[0]);
        for (const symbol of cycle.slice(1)) {
            assert.ok(room.handleAction('a', 'change', {index: 1}));
            assert.equal(a.hand[0].symbol, symbol);
        }
    }
});

test('摸完最后一张牌立即结算，计入最后一张牌，不能继续操作', () => {
    const { room } = start('a');
    const order = [];
    room.addSocket('a', { emit(event) { order.push(event); } });
    room.getPlayer('a').hand = hand('イア');
    room.gameCore.gameState.deck = hand('ル');
    room.handleAction('a', 'play', {index: 1});
    assert.equal(room.status, 'finished');
    assert.equal(room.getPlayer('a').score, 30);
    assert.deepEqual(order.slice(-3), ['game-state-update','players-update','game-over']);
    assert.equal(room.handleAction('a', 'settle'), false);
});

test('全员零分并列，非房主不能续局，房主续局重置准备状态', () => {
    const { room, events } = start('ab');
    for (const id of 'ab') {
        room.getPlayer(id).hand = hand('アア');
        room.handleAction(id, 'settle');
    }
    assert.deepEqual(events.a['game-over'].winners, ['a', 'b']);
    assert.ok(room.getPlayersInfo('b').every(p => p.isWinner));
    room.restart('b');
    assert.equal(room.status, 'finished');
    room.restart('a');
    assert.equal(room.status, 'waiting');
    assert.deepEqual(room.getPlayersInfo('a').map(p => p.isReady), [true,false]);
    assert.equal(room.getPlayer('b').hand.length, 11);
});

test('自定义模式按座位判胜，同名不误标，续局沿用自定义计分', () => {
    const mode = { scoring: {getBasicScore: () => 7, getBonusScore: () => 1}, winnerIndices: () => [1] };
    const {room, events} = start('ab', mode);
    for (const id of 'ab') {
        const player = room.getPlayer(id);
        player.name = '同名';
        player.hand = hand('アル');
        room.handleAction(id, 'judgment');
        assert.match(events[id].message.text, /得分：8/);
        room.handleAction(id, 'settle');
        assert.equal(player.score, 8);
    }
    assert.deepEqual(room.getPlayersInfo('a').map(p => p.isWinner), [false,true]);
    room.restart('a');
    assert.equal(room.gameCore.mode, mode);
});

test('非当前玩家退出立即结算并保留得分，回合轮转跳过该座位', () => {
    const {room} = start('abc');
    room.getPlayer('b').hand = hand('アル');
    room.leave('b');
    assert.equal(room.getPlayer('b').score, 30);
    assert.ok(room.gameCore.isCurrentPlayer(0));
    room.handleAction('a','settle');
    assert.ok(room.gameCore.isCurrentPlayer(2));
    room.handleAction('c','settle');
    assert.equal(room.getPlayer('b').score, 30);
    room.restart('a');
    assert.equal(room.getPlayerCount(), 2);
});

test('59.999 秒重连取消超时，再断线满 60 秒移交房主和回合', t => {
    t.mock.timers.enable({apis:['setTimeout']});
    const {room} = start('ab');
    const original = room.getPlayer('a');
    room.markPlayerOffline('a');
    t.mock.timers.tick(59999);
    room.addSocket('a',{emit(){}});
    t.mock.timers.tick(1);
    assert.equal(room.getPlayer('a'),original);
    assert.equal(original.isFinished,false);
    room.markPlayerOffline('a');
    t.mock.timers.tick(60000);
    assert.ok(original.isFinished);
    assert.ok(room.getPlayersInfo('b')[1].isHost);
    assert.ok(room.gameCore.isCurrentPlayer(1));
});

test('单人续局直接开局，全员离线清理可取消', t => {
    t.mock.timers.enable({apis:['setTimeout']});
    const {room} = start('a');
    room.handleAction('a','settle');
    room.restart('a');
    assert.equal(room.status,'playing');
    let cleared = 0;
    room.setCleanupCallback(() => cleared++);
    room.markPlayerOffline('a');
    t.mock.timers.tick(30000);
    room.addSocket('a',{emit(){}});
    t.mock.timers.tick(60000);
    assert.equal(cleared,0);
    room.markPlayerOffline('a');
    t.mock.timers.tick(60000);
    assert.equal(cleared,1);
});

test('公开记录按顺序保留变牌结果和重复牌，拒绝的出牌不入列，续局清空', () => {
    const { room, events } = start('ab');
    room.getPlayer('a').hand = hand('ハイ');
    room.getPlayer('b').hand = hand('バウ');
    assert.equal(room.handleAction('b', 'play', {index:1}), false);
    room.handleAction('a', 'change', {index:1});
    assert.deepEqual(events.a['game-state-update'].playedTiles, []);
    room.handleAction('a', 'play', {index:1});
    assert.match(events.b.message.text, /a.*「バ」/);
    const snapshot = events.b['game-state-update'];
    room.handleAction('b', 'play', {index:1});
    assert.deepEqual(snapshot.playedTiles, ['バ']);
    assert.deepEqual(events.a['game-state-update'].playedTiles, ['バ','バ']);
    assert.deepEqual(room.gameCore.getSerializableGameState(1).playedTiles, ['バ','バ']);
    room.handleAction('a', 'settle');
    room.handleAction('b', 'settle');
    room.restart('a');
    assert.deepEqual(events.a['game-state-update'].playedTiles, []);
});

test('牌堆估算按原始牌面扣除变牌与重复出牌，不泄漏洗牌顺序', () => {
    const { DeckSummary } = require('../src/game/DeckSummary');
    const summary = new DeckSummary(hand('ハハツアア'));
    const other = new DeckSummary(hand('アツアハハ'));
    const result = summary.forPlayer(hand('パッ'), ['バ'], 2);
    assert.deepEqual(result, {total: 5, candidates: [{symbol:'ア',max:2}]});
    assert.deepEqual(other.forPlayer(hand('ハヅ'), ['パ'], 2), result);
    assert.deepEqual(summary.forPlayer(hand('パッ'), ['バ'], 1).candidates, [{symbol:'ア',max:1}]);
    assert.deepEqual(summary.forPlayer([], [], 0).candidates, []);
});

test('牌堆候选不因对手与牌堆交换隐藏牌而改变，单人剩余数量准确', () => {
    const {room} = start('ab');
    const core = room.gameCore;
    const snapshot = () => core.getSerializableGameState(0).deckSummary;
    const before = snapshot();
    const deck = core.gameState.deck, hidden = room.getPlayer('b').hand;
    const i = deck.findIndex(t => t.symbol !== hidden[0].symbol);
    [hidden[0],deck[i]] = [deck[i],hidden[0]];
    assert.deepEqual(snapshot(),before);
    const solo = start('a').room;
    solo.handleAction('a','play',{index:1});
    const {deckCount,deckSummary} = solo.gameCore.getSerializableGameState();
    assert.equal(deckSummary.candidates.reduce((n,c)=>n+c.max,0),deckCount);
});

test('成功交换更新本人牌序，不给本人和其他玩家发消息，错误仍私发', () => {
    const {room, events} = start('ab');
    room.getPlayer('a').hand = hand('アイ');
    delete events.a.message;
    delete events.b.message;
    assert.ok(room.handleAction('a', 'swap', ['1','2']));
    assert.deepEqual(events.a['game-state-update'].currentPlayer.hand, [{symbol:'イ'}, {symbol:'ア'}]);
    assert.equal(events.a.message, undefined);
    assert.equal(events.b.message, undefined);
    assert.equal(room.handleAction('a','swap',['1','30']),false);
    assert.equal(events.a.message.type, 'error');
    assert.equal(events.b.message, undefined);
});

test('仅终局公开最终牌序与计分位置，重连保留，续局清除', () => {
    const { room, events } = start('ab');
    const visible = () => room.getPlayersInfo('b');
    room.getPlayer('a').hand = hand('アアルアルツ');
    room.handleAction('a', 'settle');
    for (const player of visible()) {
        assert.ok(!('finalHand' in player));
        assert.ok(!('matches' in player));
    }
    room.getPlayer('b').hand = hand('アア');
    room.handleAction('b', 'settle');
    const [a,b] = events.b['players-update'];
    assert.deepEqual(a.finalHand, [...'アアルアルツ']);
    assert.deepEqual(a.matches, [
        {name:'アル',startIndex:1,endIndex:2},
        {name:'アル',startIndex:3,endIndex:4}
    ]);
    assert.deepEqual(b.matches, []);
    assert.deepEqual(visible()[0].matches, a.matches);
    room.restart('a');
    assert.ok(visible().every(p => !p.finalHand && !p.matches));
});

test('主动退出保留结算手牌，牌堆耗尽时最后摸到的牌参与高亮', () => {
    const { room } = start('ab');
    room.getPlayer('b').hand = hand('ヒナタ');
    room.leave('b');
    room.getPlayer('a').hand = hand('イア');
    room.gameCore.gameState.deck = hand('ル');
    room.handleAction('a', 'play', {index:1});
    const [a,b] = room.getPlayersInfo('a');
    assert.deepEqual(a.finalHand, [...'アル']);
    assert.equal(a.matches[0].name, 'アル');
    assert.deepEqual(b.finalHand, [...'ヒナタ']);
    assert.equal(b.matches[0].endIndex, 2);
});

test('sort 移动单牌，保留中间牌的顺序，不发消息或结束回合', () => {
    const {room, events} = start('ab');
    const player = room.getPlayer('a');
    player.hand = hand('アイウエオ');
    const original = [...player.hand];
    const {deck, round} = room.gameCore.gameState;
    const count = deck.length;
    delete events.a.message;
    delete events.b.message;
    for (const [from,to,order] of [[5,2,'アオイウエ'],[2,5,'アイウエオ'],[1,5,'イウエオア'],[5,1,'アイウエオ']]) {
        assert.ok(room.handleAction('a','sort',{from,to}));
        assert.equal(player.hand.map(t=>t.symbol).join(''), order);
        assert.deepEqual(events.a['game-state-update'].currentPlayer.hand.map(t=>t.symbol), [...order]);
        assert.ok(room.gameCore.isCurrentPlayer(0));
        assert.equal(room.gameCore.gameState.round,round);
        assert.equal(deck.length,count);
        assert.equal(events.a.message,undefined);
        assert.equal(events.b.message,undefined);
    }
    assert.ok(original.every((tile,i)=>tile === player.hand[i]));
    assert.ok(room.handleAction('a','swap',['5','2']));
    assert.equal(player.hand.map(t=>t.symbol).join(''),'アオウエイ');
});

test('sort 拒绝越界、同位、非整数、非本人回合，不修改手牌', () => {
    const {room} = start('ab');
    const original = [...room.getPlayer('a').hand];
    for (const params of [undefined,{}, {from:0,to:1},{from:1,to:12},{from:1,to:1},
        {from:'5',to:2},{from:1,to:2.5}]) {
        assert.equal(room.handleAction('a','sort',params),false);
    }
    assert.equal(room.handleAction('b','sort',{from:5,to:2}),false);
    assert.deepEqual(room.getPlayer('a').hand,original);
});

test('座签只同步本人实际打出的字，保留重复、同名、断线与零分提前结算', () => {
    const { room, events } = start('ab');
    const a = room.getPlayer('a');
    const b = room.getPlayer('b');
    a.name = b.name = '同名';
    a.hand = hand('ハバワワワワワワワワワ');
    b.hand = hand('リリワワワワワワワワワ');
    assert.equal(room.handleAction('b','play',{index:1}), false);
    assert.ok(room.handleAction('a','change',{index:1}));
    assert.deepEqual(room.getPlayersInfo('b')[0].discards, []);
    for (const id of 'abab') assert.ok(room.handleAction(id,'play',{index:1}));
    assert.deepEqual(room.gameCore.gameState.playedTiles, ['バ','リ','バ','リ']);
    const info = events.b['players-update'];
    assert.deepEqual(info.map(p => p.discards), [['バ','バ'],['リ','リ']]);
    info[0].discards.pop();
    a.hand = hand('ワワワ');
    assert.ok(room.handleAction('a','settle',{}));
    room.markPlayerOffline('a');
    const after = room.getPlayersInfo('b')[0];
    assert.equal(after.isSettled, true);
    assert.equal(after.score, 0);
    assert.equal(after.isOnline, false);
    assert.equal(after.finalHand, undefined);
    assert.equal(after.matches, undefined);
    room.addSocket('a', { emit() {} });
    assert.deepEqual(room.getPlayersInfo('a')[0].discards, ['バ','バ']);
    assert.ok(room.handleAction('b','settle',{}));
    assert.deepEqual(room.getPlayersInfo('a')[1].discards, ['リ','リ']);
    room.restart('a');
    assert.ok(room.getPlayersInfo('a').every(p => !p.isSettled && !p.discards.length));
});

test('房间返回资格仅对保留座位的本人可见', () => {
    const { GameManager } = require('../src/managers/GameManager');
    const games = new GameManager({ getSession() {} });
    const id = games.createRoom('a','测试',2);
    const room = games.getRoom(id);
    room.addSocket('a', { emit() {} });
    room.addPlayer('b','乙');
    room.addSocket('b', { emit() {} });
    room.handlePlayerRoomStatusAction('b',true);
    assert.equal(games.getRoomsList('c')[0].status,'full');
    assert.equal(games.getRoomsList('c')[0].canRejoin,false);
    assert.equal(games.getRoomsList('b')[0].canRejoin,true);
    room.startGame('a',false);
    room.markPlayerOffline('b');
    assert.equal(games.getRoomsList('b')[0].canRejoin,true);
    room.leave('b');
    assert.equal(games.getRoomsList('b')[0].canRejoin,false);
    assert.equal(games.getRoomsList('a')[0].canRejoin,true);
});
