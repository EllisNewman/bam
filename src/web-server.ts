import express, { Request, Response } from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import path from 'path';
import { Player } from './Player';
import { GameState } from './GameState';
import { RuleEngine } from './RuleEngine';
import { KatakanaDeck } from './KatakanaDeck';
import * as PlayerTileRules from './rule/PlayerTileActionRule';
import * as TurnManageRule from './rule/TurnManageRule';
import { ScoreCalculationRule } from './rule/ScoreCalculationRule';
import { DefaultScoringRule } from './scoring/DefaultScoringRule';
import { studentsData, studentNameMap, Student } from './data/students';

// Express应用和Socket.io设置
const app = express();
const server = createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// 静态文件服务
app.use(express.static(path.join(__dirname, '../public')));

// 游戏管理器
class GameManager {
    private games: Map<string, GameInstance> = new Map();

    createGame(playerId: string, roomName: string = '新房间', maxPlayers: number = 4): string {
        const gameId = this.generateGameId();
        const game = new GameInstance(gameId, roomName, maxPlayers);
        this.games.set(gameId, game);
        
        // 添加玩家
        game.addPlayer(playerId, "玩家1");
        
        return gameId;
    }

    getGame(gameId: string): GameInstance | undefined {
        return this.games.get(gameId);
    }

    removeGame(gameId: string): void {
        this.games.delete(gameId);
    }

    private generateGameId(): string {
        return Math.random().toString(36).substr(2, 9);
    }

    getGames(): Map<string, GameInstance> {
        return this.games;
    }

    // 获取房间列表信息
    getRoomsList(): any[] {
        const rooms: any[] = [];
        
        this.games.forEach((game, gameId) => {
            const playerCount = game.gameState.players.length;
            const status = playerCount >= game.maxPlayers ? 'full' : 
                          game.gameState.isNotFinished ? 'playing' : 'waiting';
            
            rooms.push({
                id: gameId,
                name: game.roomName,
                players: playerCount,
                maxPlayers: game.maxPlayers,
                status: status,
                createdAt: game.createdAt
            });
        });
        
        return rooms.sort((a, b) => b.createdAt - a.createdAt);
    }
}

// 游戏实例
class GameInstance {
    public gameState: GameState;
    public ruleEngine: RuleEngine;
    public roomName: string;
    public maxPlayers: number;
    public createdAt: number;
    private players: Map<string, Player> = new Map();
    private sockets: Map<string, Socket> = new Map();
    private cleanupTimer: NodeJS.Timeout | null = null; // 添加清理定时器

    constructor(public gameId: string, roomName: string = '新房间', maxPlayers: number = 4) {
        this.roomName = roomName;
        this.maxPlayers = maxPlayers;
        this.createdAt = Date.now();
        
        // 初始化属性
        this.gameState = new GameState([], []);
        this.ruleEngine = new RuleEngine();
        this.initializeGame();
    }

    private initializeGame() {
        // 创建牌堆
        const deckFactory = new KatakanaDeck({
            "ミ": 3, "リ": 3, "カ": 3, "ナ": 3, "キ": 3, "コ": 3,
            "イ": 3, "ア": 3, "シ": 3, "ス": 3, "サ": 3, "タ": 1,
            "ホ": 1, "メ": 1, "ラ": 1, "ム": 1, "ワ": 1, "テ": 1,
            "ケ": 1, "ソ": 1, "ニ": 1, "ヌ": 0, "ヘ": 0, "ヲ": 0,
        });

        const deck = deckFactory.createDeck();
        this.gameState = new GameState([], deck);

        // 初始化规则引擎
        this.ruleEngine = new RuleEngine();
        this.ruleEngine.register(PlayerTileRules.PlayTileRule);
        this.ruleEngine.register(PlayerTileRules.SwapTileRule);
        this.ruleEngine.register(TurnManageRule.NextTurnRule);
        this.ruleEngine.register(PlayerTileRules.DrawTileRule);
        this.ruleEngine.register(PlayerTileRules.ChangeTileRule);
        this.ruleEngine.register(PlayerTileRules.JudgmentRule);
        this.ruleEngine.register(new ScoreCalculationRule(DefaultScoringRule));
    }

    addPlayer(socketId: string, playerName: string): boolean {
        if (this.players.size >= this.maxPlayers) return false; // 最多4人

        const player = new Player(playerName, true);
        this.players.set(socketId, player);
        this.gameState.players.push(player);

        // 发牌给新玩家
        if (this.gameState.deck.length >= 11) {
            const tiles = this.gameState.deck.splice(0, 11);
            player.hand = tiles;
        }

        return true;
    }

    addSocket(socketId: string, socket: Socket) {
        this.sockets.set(socketId, socket);
    }

    removePlayer(socketId: string) {
        const player = this.players.get(socketId);
        if (player) {
            // 从游戏状态中移除玩家
            const playerIndex = this.gameState.players.indexOf(player);
            if (playerIndex > -1) {
                this.gameState.players.splice(playerIndex, 1);
            }
            
            this.players.delete(socketId);
            this.sockets.delete(socketId);
        }
    }

    // 添加方法：标记玩家临时离线（而不是完全移除）
    markPlayerOffline(socketId: string) {
        const player = this.players.get(socketId);
        if (player) {
            // 只移除socket连接，保留玩家数据
            this.sockets.delete(socketId);
            console.log(`玩家 ${player.name} 临时离线`);
        }
    }

    // 添加方法：检查房间是否为空（没有在线socket）
    isEmpty(): boolean {
        return this.sockets.size === 0;
    }

    // 添加方法：重新连接玩家
    reconnectPlayer(socketId: string, socket: Socket): boolean {
        // 检查是否存在同名的离线玩家
        for (const [oldSocketId, player] of this.players.entries()) {
            if (!this.sockets.has(oldSocketId)) {
                // 找到离线玩家，重新绑定socket
                this.players.delete(oldSocketId);
                this.players.set(socketId, player);
                this.sockets.set(socketId, socket);
                console.log(`玩家 ${player.name} 重新连接`);
                return true;
            }
        }
        return false;
    }

    // 添加方法：调度延迟清理
    scheduleCleanup() {
        // 清除之前的定时器
        if (this.cleanupTimer) {
            clearTimeout(this.cleanupTimer);
        }
        
        // 设置延迟清理（10秒后如果房间仍然为空则清理）
        this.cleanupTimer = setTimeout(() => {
            if (this.isEmpty()) {
                console.log(`房间 ${this.gameId} 因为空闲被清理`);
                gameManager.removeGame(this.gameId);
            }
        }, 10000); // 10秒延迟
    }

    // 添加方法：取消清理调度
    cancelCleanup() {
        if (this.cleanupTimer) {
            clearTimeout(this.cleanupTimer);
            this.cleanupTimer = null;
        }
    }

    handleAction(socketId: string, action: string, params: any): boolean {
        const player = this.players.get(socketId);
        if (!player) return false;

        const playerIndex = this.gameState.players.indexOf(player);
        if (playerIndex === -1) return false;

        // 检查是否是当前玩家的回合
        if (this.gameState.currentPlayerIndex !== playerIndex) {
            this.sendMessageToPlayer(socketId, "现在不是你的回合", "error");
            return false;
        }

        try {
            // 处理结算操作
            if (action === 'settle') {
                if (this.ruleEngine.canApply(this.gameState, playerIndex, "judgment", {isLog: false})) {
                    this.ruleEngine.apply(this.gameState, playerIndex, "judgment", {isLog: false});
                    if (this.ruleEngine.canApply(this.gameState, playerIndex, "calculate_score", {type: "player_finish", isLog: false})) {
                        this.ruleEngine.apply(this.gameState, playerIndex, "calculate_score", {type: "player_finish", isLog: false});
                        this.broadcastMessage(`${player.name}进行结算，得分：${player.score}`);
                        this.nextTurn();
                        return true;
                    }
                }
                return false;
            }

            // 处理其他操作
            if (this.ruleEngine.canApply(this.gameState, playerIndex, action, params)) {
                this.ruleEngine.apply(this.gameState, playerIndex, action, params);
                
                // 根据操作类型决定是否结束回合
                if (action === 'play') {
                    this.broadcastMessage(`${player.name}打出了牌`);
                    this.nextTurn();
                } else {
                    this.broadcastMessage(`${player.name}执行了${action}操作`);
                }
                
                return true;
            } else {
                this.sendMessageToPlayer(socketId, `无法执行${action}操作`, "error");
                return false;
            }
        } catch (error) {
            console.error('处理游戏操作时出错:', error);
            this.sendMessageToPlayer(socketId, "操作失败", "error");
            return false;
        }
    }

    private nextTurn() {
        if (this.ruleEngine.canApply(this.gameState, this.gameState.currentPlayerIndex, "next_turn", null)) {
            this.ruleEngine.apply(this.gameState, this.gameState.currentPlayerIndex, "next_turn", null);
            
            // 摸牌
            if (this.ruleEngine.canApply(this.gameState, this.gameState.currentPlayerIndex, "draw", null)) {
                this.ruleEngine.apply(this.gameState, this.gameState.currentPlayerIndex, "draw", null);
            }
        } else {
            // 游戏结束
            this.endGame();
        }
    }

    private endGame() {
        // 计算所有玩家最终得分
        for (let index = 0; index < this.gameState.players.length; index++) {
            if (this.ruleEngine.canApply(this.gameState, index, "judgment", {isLog: false})) {
                this.ruleEngine.apply(this.gameState, index, "judgment", {isLog: false});
            }
            if (this.ruleEngine.canApply(this.gameState, index, "calculate_score", {type: "game_finish", isLog: false})) {
                this.ruleEngine.apply(this.gameState, index, "calculate_score", {type: "game_finish", isLog: false});
            }
        }

        // 找出获胜者
        let maxScore = 0;
        let winner = "";
        for (const player of this.gameState.players) {
            if (player.score > maxScore) {
                maxScore = player.score;
                winner = player.name;
            }
        }

        // 广播游戏结束
        this.broadcastGameOver({ winner, score: maxScore });
    }

    getSerializableGameState(forPlayerIndex: number = 0) {
        const currentPlayer = this.gameState.players[forPlayerIndex];
        return {
            currentPlayer: {
                name: currentPlayer?.name || '',
                hand: currentPlayer?.hand?.map(tile => ({ symbol: tile.toString() })) || [],
                score: currentPlayer?.score || 0
            },
            round: this.gameState.round,
            deckCount: this.gameState.deck.length,
            isFinished: !this.gameState.isNotFinished
        };
    }

    // 获取玩家列表信息
    getPlayersInfo(requestingSocketId: string) {
        return Array.from(this.players.entries()).map(([socketId, player], index) => {
            const playerIndex = this.gameState.players.indexOf(player);
            return {
                name: player.name,
                score: player.score,
                handCount: player.hand?.length || 0,
                isCurrentTurn: playerIndex === this.gameState.currentPlayerIndex,
                isSelf: socketId === requestingSocketId,
                isOnline: this.sockets.has(socketId)
            };
        });
    }

    broadcastGameState() {
        this.sockets.forEach((socket, socketId) => {
            const player = this.players.get(socketId);
            if (player) {
                const playerIndex = this.gameState.players.indexOf(player);
                socket.emit('game-state-update', this.getSerializableGameState(playerIndex));
                socket.emit('players-update', this.getPlayersInfo(socketId));
            }
        });
    }

    broadcastMessage(message: string, type: string = 'info') {
        this.sockets.forEach(socket => {
            socket.emit('message', { text: message, type });
        });
    }

    sendMessageToPlayer(socketId: string, message: string, type: string = 'info') {
        const socket = this.sockets.get(socketId);
        if (socket) {
            socket.emit('message', { text: message, type });
        }
    }

    broadcastGameOver(result: any) {
        this.sockets.forEach(socket => {
            socket.emit('game-over', result);
        });
    }

    hasSocket(socketId: string): boolean {
        return this.sockets.has(socketId);
    }

    // 发送房间信息
    sendRoomInfo(socketId: string) {
        const socket = this.sockets.get(socketId);
        if (socket) {
            socket.emit('room-info', {
                name: this.roomName,
                id: this.gameId,
                players: this.players.size,
                maxPlayers: this.maxPlayers
            });
        }
    }
}

// 游戏管理器实例
const gameManager = new GameManager();

// Socket.io连接处理
io.on('connection', (socket: Socket) => {
    console.log('玩家连接:', socket.id);

    // 获取房间列表
    socket.on('get-rooms-list', () => {
        const roomsList = gameManager.getRoomsList();
        socket.emit('rooms-list', roomsList);
    });

    // 创建房间
    socket.on('create-room', (data: { name: string; maxPlayers: number }) => {
        const { name, maxPlayers } = data;
        const gameId = gameManager.createGame(socket.id, name, maxPlayers);
        const game = gameManager.getGame(gameId);
        console.log('创建房间:', { gameId, name, maxPlayers });
        
        if (game) {
            game.addSocket(socket.id, socket);
            socket.join(gameId);
            socket.emit('room-created', { gameId });
            game.sendRoomInfo(socket.id);
            game.broadcastGameState();
        }
    });

    // 加入房间
    socket.on('join-game', (data: { gameId: string }) => {
        const { gameId } = data;
        const game = gameManager.getGame(gameId);
        console.log(`加入房间:${gameId}`);
        
        if (game) {
            // 取消任何pending的清理操作
            game.cancelCleanup();
            
            // 尝试重新连接现有玩家
            const reconnected = game.reconnectPlayer(socket.id, socket);
            
            if (reconnected) {
                // 重连成功
                socket.join(gameId);
                socket.emit('joined-game', { gameId });
                game.sendRoomInfo(socket.id);
                game.broadcastGameState();
                game.broadcastMessage(`玩家重新连接`);
            } else {
                // 作为新玩家加入
                const success = game.addPlayer(socket.id, `玩家${game.gameState.players.length + 1}`);
                if (success) {
                    game.addSocket(socket.id, socket);
                    socket.join(gameId);
                    socket.emit('joined-game', { gameId });
                    game.sendRoomInfo(socket.id);
                    game.broadcastGameState();
                    game.broadcastMessage(`新玩家加入游戏`);
                } else {
                    socket.emit('join-failed', { reason: '游戏房间已满' });
                }
            }
        } else {
            socket.emit('join-failed', { reason: '房间不存在' });
        }
    });

    // 游戏操作
    socket.on('game-action', (data: { action: string; params: any }) => {
        // 找到玩家所在的游戏
        const game = Array.from(gameManager.getGames().values())
            .find(g => g.hasSocket(socket.id));
            
        if (game) {
            const success = game.handleAction(socket.id, data.action, data.params);
            if (success) {
                game.broadcastGameState();
            }
        }
    });

    // 心跳检测
    socket.on('ping', () => {
        socket.emit('pong');
    });

    // 断开连接
    socket.on('disconnect', () => {
        console.log('玩家断开连接:', socket.id);
        
        // 从所有游戏中处理玩家断开
        Array.from(gameManager.getGames().values()).forEach(game => {
            if (game.hasSocket(socket.id)) {
                // 标记玩家临时离线而不是移除
                game.markPlayerOffline(socket.id);
                game.broadcastMessage('有玩家暂时离线');
                game.broadcastGameState();
                
                // 如果房间空了（没有在线socket），调度延迟清理
                if (game.isEmpty()) {
                    game.scheduleCleanup();
                }
            }
        });
    });
});

// 路由
app.get('/', (req: Request, res: Response) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/rooms.html', (req: Request, res: Response) => {
    res.sendFile(path.join(__dirname, '../public/rooms.html'));
});

app.get('/game.html', (req: Request, res: Response) => {
    res.sendFile(path.join(__dirname, '../public/game.html'));
});

app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 启动服务器
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`游戏服务器运行在端口 ${PORT}`);
    console.log(`访问 http://localhost:${PORT} 开始游戏`);
});

export { app, server }; 