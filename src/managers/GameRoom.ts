import { Socket } from 'socket.io';
import { Player } from '../Player';
import { PlayerInfo, SocketEventData } from '../types';
import { GameCore } from '../game/GameCore';
import { GameActionHandler } from '../game/GameActionHandler';
import { defaultMode, GameMode } from '../scoring/GameMode';
import { BotStrategy, Difficulty } from '../bots/BotStrategy';
import { studentNameMap } from '../data/students';
import { NameBot } from '../bots/NameBot';
import { runBotTurn } from '../bots/BotTurn';
import { Tile } from '../Tile';
import { calculateScore } from '../rule/ScoreCalculationRule';
import { executeNameJudgment } from '../rule/PlayerTileActionRule';

const GRACE_MS = 60_000;

export class GameRoom {
    public gameCore: GameCore;
    public roomName: string;
    public maxPlayers: number;
    public createdAt: number;
    public status: 'waiting' | 'playing' | 'finished';
    private readonly offlineTimers = new Map<string, NodeJS.Timeout>();
    private readonly departed = new Set<string>();
    private bots = new Map<string, Difficulty>();
    private botSerial = 0;
    private botTimer?: NodeJS.Timeout;
    private hostId?: string;
    private players: Map<string, Player> = new Map(); // userId -> Player
    private userSockets: Map<string, Socket> = new Map(); // userId -> Socket
    private cleanupTimer: NodeJS.Timeout | null = null;
    private onCleanup?: () => void; // 清理回调

    constructor(
        public roomId: string,
        roomName = '新房间',
        maxPlayers = 4,
        private readonly mode: GameMode = defaultMode,
        private readonly strategy: BotStrategy = new NameBot()
    ) {
        this.roomName = roomName;
        this.maxPlayers = Number.isInteger(maxPlayers) && maxPlayers >= 1 && maxPlayers <= 4 ? maxPlayers : 4;
        this.createdAt = Date.now();
        this.gameCore = new GameCore(this.mode);
        this.status = 'waiting';
    }

    // 设置清理回调
    setCleanupCallback(callback: () => void) {
        this.onCleanup = callback;
    }

    // 添加玩家
    addPlayer(userId: string, playerName: string): boolean {
        if (this.players.has(userId)) return true;
        if (this.status !== 'waiting' || this.players.size >= this.maxPlayers) return false;

        const player = new Player(playerName, !this.bots.has(userId));
        if (!this.gameCore.addPlayer(player)) return false;
        this.hostId ??= userId;
        player.roomReadyStatus = userId === this.hostId || this.bots.has(userId);
        this.players.set(userId, player);
        return true;
    }

    configureBot(userId: string, data: SocketEventData['bot']) {
        const reject = (message: string) => this.sendMessageToPlayer(userId, message, 'error');
        if (this.status !== 'waiting' || this.hostId !== userId) return reject('仅房主可在等待阶段设置 Bot');
        const { operation, botId, difficulty } = data ?? {};
        if (operation === 'remove' && botId && this.bots.delete(botId)) {
            this.leave(botId);
            return;
        }
        if (!difficulty || ![1, 2, 3, 4, 5].includes(difficulty)) return reject('请选择 1～5 级难度');
        if (operation === 'add') {
            if (this.players.size >= this.maxPlayers) return reject('房间已满');
            const taken = new Set([...this.players.values()].map(player => player.name));
            const names = [...studentNameMap.keys()].map(name => name + '[BOT]').filter(name => !taken.has(name));
            if (!names.length) return reject('暂无可用的 Bot 名称');
            const name = names[Math.floor(Math.random() * names.length)];
            const id = 'bot-' + ++this.botSerial;
            this.bots.set(id, difficulty as Difficulty);
            if (!this.addPlayer(id, name)) {
                this.bots.delete(id);
                return reject('无法添加 Bot');
            }
        } else if (operation === 'update' && botId && this.bots.has(botId)) {
            this.bots.set(botId, difficulty as Difficulty);
        } else return reject('无效的 Bot 操作');
        this.broadcastRoomState();
        this.broadcastGameState();
    }

    private scheduleBot() {
        if (this.botTimer) clearTimeout(this.botTimer);
        this.botTimer = undefined;
        if (this.status !== 'playing' || this.isEmpty() || !this.bots.size) return;
        const state = this.gameCore.gameState;
        const player = state.getCurrentPlayer();
        const id = [...this.bots.keys()].find(key => this.players.get(key) === player);
        if (!id) return;
        const difficulty = this.bots.get(id)!;
        const thinkingMs = 1000 + Math.floor(Math.random() * 2001);
        this.botTimer = setTimeout(() => {
            this.botTimer = undefined;
            if (this.status !== 'playing' || this.isEmpty() || this.gameCore.gameState !== state ||
                state.getCurrentPlayer() !== player) return;
            runBotTurn(this.strategy, {
                difficulty,
                hand: player.hand.map(tile => tile.symbol),
                round: state.round,
                deckCount: state.deck.length,
                opponentsRemaining: state.players.filter(p => p !== player && !p.isFinished).length,
                evaluate: hand => calculateScore(executeNameJudgment(hand.map(c => new Tile(c))).matches, this.mode.scoring)
            }, move => this.handleAction(id, move.action, move.params));
        }, thinkingMs);
    }

    // 获取玩家
    getPlayer(userId: string): Player | undefined {
        return this.players.get(userId);
    }

    // 添加Socket连接
    addSocket(userId: string, socket: Socket) {
        this.cancelCleanup();
        this.cancelOffline(userId);
        if (!this.hostId) {
            this.hostId = userId;
            this.players.get(userId)!.roomReadyStatus = true;
        }
        this.userSockets.set(userId, socket);
        if (!this.botTimer) this.scheduleBot();
    }

    isConnected(userId: string, socket: Socket): boolean {
        return this.userSockets.get(userId) === socket;
    }

    canReturn(userId: string): boolean {
        return !this.departed.has(userId);
    }

    private cancelOffline(userId: string) {
        const timer = this.offlineTimers.get(userId);
        if (timer) clearTimeout(timer);
        this.offlineTimers.delete(userId);
    }

    markPlayerOffline(userId: string) {
        if (!this.userSockets.delete(userId)) return;
        this.offlineTimers.set(userId, setTimeout(() => {
            this.offlineTimers.delete(userId);
            if (!this.hasSocket(userId)) this.leave(userId);
        }, GRACE_MS));
        if (this.isEmpty()) this.scheduleCleanup();
        this.scheduleBot();
        this.broadcastGameState();
    }

    leave(userId: string) {
        const player = this.players.get(userId);
        if (!player || this.departed.has(userId)) return;
        this.cancelOffline(userId);
        this.userSockets.delete(userId);
        const wasPlaying = this.status === 'playing';
        const state = this.gameCore.gameState;
        const index = state.players.indexOf(player);
        if (this.status === 'waiting') {
            state.players.splice(index, 1);
            state.deck.push(...player.hand);
            this.players.delete(userId);
        } else {
            // 保留本局座位和成绩，避免改变其他玩家的回合索引。
            this.departed.add(userId);
            if (this.status === 'playing' && !player.isFinished) {
                GameActionHandler.handleSettleAction(this.gameCore, index);
                if (this.gameCore.isCurrentPlayer(index)) this.advanceTurn();
            }
        }
        if (this.hostId === userId) {
            this.hostId = [...this.players.keys()].find(id => this.hasSocket(id));
            if (this.hostId) this.players.get(this.hostId)!.roomReadyStatus = true;
        }
        this.broadcastMessage(player.name + '已退出');
        this.publishAction(wasPlaying, true);
        this.scheduleBot();
        if (this.isEmpty() && !this.cleanupTimer) this.scheduleCleanup();
    }

    restart(userId: string) {
        if (this.status !== 'finished' || userId !== this.hostId) {
            this.sendMessageToPlayer(userId, '仅房主可在结算后发起下一局', 'error');
            return;
        }
        const single = this.players.size === 1;
        const remaining = [...this.players].filter(([id]) => !this.departed.has(id));
        this.players.clear();
        this.departed.clear();
        this.gameCore = new GameCore(this.mode);
        this.status = 'waiting';
        for (const [id, player] of remaining) this.addPlayer(id, player.name);
        this.userSockets.forEach(socket => socket.emit('game-reset'));
        if (single) this.startGame(userId, true);
        else {
            this.broadcastRoomState();
            this.broadcastGameState();
        }
    }

    private advanceTurn() {
        if (this.gameCore.nextTurn().gameEnded) this.status = 'finished';
    }

    // 检查房间是否为空
    isEmpty(): boolean {
        return this.userSockets.size === 0;
    }

    // 调度延迟清理
    scheduleCleanup() {
        if (this.cleanupTimer) {
            clearTimeout(this.cleanupTimer);
        }
        
        this.cleanupTimer = setTimeout(() => {
            if (this.isEmpty()) {
                console.log(`房间 ${this.roomId} 因为空闲被清理`);
                // 通知GameManager清理房间
                if (this.onCleanup) {
                    this.onCleanup();
                }
            }
        }, GRACE_MS);
    }

    // 取消清理调度
    cancelCleanup() {
        if (this.cleanupTimer) {
            clearTimeout(this.cleanupTimer);
            this.cleanupTimer = null;
        }
    }

    // 处理玩家房间行为
    handlePlayerRoomStatusAction(userId: string, param: boolean): void {
        const player = this.players.get(userId);
        if (!player || this.status !== 'waiting' || userId === this.hostId) return;
        player.roomReadyStatus = param;
    }

    startGame(userId: string, single: boolean): void {
        if (this.status !== 'waiting' || userId !== this.hostId ||
            single !== (this.players.size === 1) ||
            !Array.from(this.players.entries()).every(([id, p]) => p.roomReadyStatus && (this.bots.has(id) || this.hasSocket(id)))) {
            this.sendMessageToPlayer(userId, '仅房主可在所有玩家在线且准备后开始对应模式', 'error');
            return;
        }
        this.status = 'playing';
        this.broadcastRoomState();
        this.broadcastGameState();
        this.broadcastMessage('游戏开始');
        this.scheduleBot();
    }

    // 处理玩家动作
    handleAction(userId: string, action: string, params: any): boolean {
        const player = this.players.get(userId);
        if (!player) return false;

        const playerIndex = this.gameCore.gameState.players.indexOf(player);
        if (playerIndex === -1) return false;

        if (this.status !== 'playing' || player.isFinished) {
            this.sendMessageToPlayer(userId, '当前无法进行游戏操作', 'error');
            return false;
        }
        const result = GameActionHandler.handleAction(this.gameCore, playerIndex, action, params);
        
        if (result.success) {
            if (result.message) {
                if (action === 'judgment') this.sendMessageToPlayer(userId, result.message);
                else this.broadcastMessage(result.message);
            }
            
            if (result.shouldEndTurn) {
                this.advanceTurn();
                this.scheduleBot();
            }
            this.publishAction(true);
        } else {
            if (result.message) {
                this.sendMessageToPlayer(userId, result.message, "error");
            }
        }

        return result.success;
    }

    private publishAction(wasPlaying: boolean, roomChanged = false) {
        const ended = wasPlaying && this.status === 'finished';
        if (ended || roomChanged) this.broadcastRoomState();
        this.broadcastGameState();
        if (ended) this.broadcastGameOver(this.gameCore.getGameResult());
    }

    // 获取玩家列表信息
    getPlayersInfo(requestingUserId: string): PlayerInfo[] {
        const winners = this.status === 'finished' ? this.gameCore.winnerIndices() : [];
        return Array.from(this.players.entries()).map(([userId, player]) => {
            const playerIndex = this.gameCore.gameState.players.indexOf(player);
            return {
                name: player.name,
                score: player.score,
                handCount: player.hand?.length || 0,
                isSettled: player.isFinished,
                discards: player.discards.slice(),
                isCurrentTurn: this.status === 'playing' && playerIndex === this.gameCore.gameState.currentPlayerIndex,
                isWinner: winners.includes(playerIndex),
                ...(this.status === 'finished' ? {
                    finalHand: player.hand.map(tile => tile.symbol),
                    matches: player.combination.map(({ name, startIndex, endIndex }) =>
                        ({ name, startIndex, endIndex }))
                } : {}),
                isSelf: userId === requestingUserId,
                isOnline: this.bots.has(userId) || this.userSockets.has(userId),
                botId: this.bots.has(userId) ? userId : undefined,
                difficulty: this.bots.get(userId),
                isReady: player.roomReadyStatus,
                isHost: userId === this.hostId
            };
        });
    }

    // 广播游戏状态
    broadcastGameState(joining = false) {
        this.userSockets.forEach((socket, userId) => {
            const player = this.players.get(userId);
            if (player) {
                const playerIndex = this.gameCore.gameState.players.indexOf(player);
                const players = this.getPlayersInfo(userId);
                if (joining) socket.emit('players-update', players);
                socket.emit('game-state-update', {
                    ...this.gameCore.getSerializableGameState(playerIndex),
                    phase: this.status
                });
                if (!joining) socket.emit('players-update', players);
            }
        });
    }

    //广播房间状态
    broadcastRoomState() {
        this.userSockets.forEach((socket, userId) => {
            const player = this.players.get(userId);
            if (player) {
                this.sendRoomInfo(userId);    
            }
        });
    }

    // 广播消息
    broadcastMessage(message: string, type: string = 'info') {
        this.userSockets.forEach(socket => {
            socket.emit('message', { text: message, type });
        });
    }

    // 发送消息给指定玩家
    sendMessageToPlayer(userId: string, message: string, type: string = 'info') {
        const socket = this.userSockets.get(userId);
        if (socket) {
            socket.emit('message', { text: message, type });
        }
    }

    // 广播游戏结束
    broadcastGameOver(result: any) {
        this.userSockets.forEach(socket => {
            socket.emit('game-over', result);
        });
    }

    // 检查用户是否在房间中
    hasUser(userId: string): boolean {
        return this.players.has(userId);
    }

    // 检查用户是否有Socket连接
    hasSocket(userId: string): boolean {
        return this.userSockets.has(userId);
    }

    // 发送房间信息
    sendRoomInfo(userId: string) {
        const socket = this.userSockets.get(userId);
        if (socket) {
            socket.emit('room-info', {
                name: this.roomName,
                id: this.roomId,
                players: this.getPlayerCount(),
                isHost: userId === this.hostId,
                status: this.status,
                playersCnt: this.getPlayerCount(),
                maxPlayers: this.maxPlayers
            });
        }
    }

    // 获取玩家数量
    getPlayerCount(): number {
        return this.players.size;
    }

    // 获取玩家列表
    getPlayers(): Map<string, Player> {
        return this.players;
    }
} 