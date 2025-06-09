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

// 用户会话管理
interface UserSession {
    userId: string;
    username: string;
    currentSocketId?: string;
    lastActive: number;
    createdAt: number;
}

class UserSessionManager {
    private sessions: Map<string, UserSession> = new Map();
    private socketToUser: Map<string, string> = new Map();

    // 生成唯一用户ID
    generateUserId(): string {
        return 'user_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now().toString(36);
    }

    // 创建新用户会话
    createSession(username: string = ''): UserSession {
        const userId = this.generateUserId();
        const session: UserSession = {
            userId,
            username: username || `游客${userId.slice(-4)}`,
            lastActive: Date.now(),
            createdAt: Date.now()
        };
        this.sessions.set(userId, session);
        return session;
    }

    // 获取用户会话
    getSession(userId: string): UserSession | undefined {
        return this.sessions.get(userId);
    }

    // 更新会话的socket连接
    bindSocket(userId: string, socketId: string): boolean {
        const session = this.sessions.get(userId);
        if (session) {
            // 如果之前有socket连接，先解绑
            if (session.currentSocketId) {
                this.socketToUser.delete(session.currentSocketId);
            }
            session.currentSocketId = socketId;
            session.lastActive = Date.now();
            this.socketToUser.set(socketId, userId);
            return true;
        }
        return false;
    }

    // 解绑socket连接
    unbindSocket(socketId: string): string | undefined {
        const userId = this.socketToUser.get(socketId);
        if (userId) {
            const session = this.sessions.get(userId);
            if (session && session.currentSocketId === socketId) {
                session.currentSocketId = undefined;
                session.lastActive = Date.now();
            }
            this.socketToUser.delete(socketId);
            return userId;
        }
        return undefined;
    }

    // 通过socket获取用户ID
    getUserBySocket(socketId: string): string | undefined {
        return this.socketToUser.get(socketId);
    }

    // 更新用户名
    updateUsername(userId: string, username: string): boolean {
        const session = this.sessions.get(userId);
        if (session) {
            session.username = username;
            session.lastActive = Date.now();
            return true;
        }
        return false;
    }

    // 清理过期会话（超过24小时未活动）
    cleanupSessions() {
        const now = Date.now();
        const EXPIRY_TIME = 24 * 60 * 60 * 1000; // 24小时

        for (const [userId, session] of this.sessions.entries()) {
            if (now - session.lastActive > EXPIRY_TIME) {
                if (session.currentSocketId) {
                    this.socketToUser.delete(session.currentSocketId);
                }
                this.sessions.delete(userId);
            }
        }
    }
}

// 游戏管理器
class GameManager {
    private games: Map<string, GameInstance> = new Map();

    createGame(userId: string, roomName: string = '新房间', maxPlayers: number = 4): string {
        const gameId = this.generateGameId();
        const game = new GameInstance(gameId, roomName, maxPlayers);
        this.games.set(gameId, game);
        
        // 添加玩家
        const session = userSessionManager.getSession(userId);
        const playerName = session ? session.username : "未知玩家";
        game.addPlayer(userId, playerName);
        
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
    private players: Map<string, Player> = new Map(); // 现在使用userId作为key
    private userSockets: Map<string, Socket> = new Map(); // userId -> Socket
    private cleanupTimer: NodeJS.Timeout | null = null;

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

    addPlayer(userId: string, playerName: string): boolean {
        if (this.players.size >= this.maxPlayers) return false; // 最多4人

        const player = new Player(playerName, true);
        this.players.set(userId, player);
        this.gameState.players.push(player);

        // 发牌给新玩家
        if (this.gameState.deck.length >= 11) {
            const tiles = this.gameState.deck.splice(0, 11);
            player.hand = tiles;
        }

        return true;
    }

    addSocket(userId: string, socket: Socket) {
        this.userSockets.set(userId, socket);
    }

    removePlayer(userId: string) {
        const player = this.players.get(userId);
        if (player) {
            // 从游戏状态中移除玩家
            const playerIndex = this.gameState.players.indexOf(player);
            if (playerIndex > -1) {
                this.gameState.players.splice(playerIndex, 1);
            }
            
            this.players.delete(userId);
            this.userSockets.delete(userId);
        }
    }

    // 标记玩家临时离线（而不是完全移除）
    markPlayerOffline(userId: string) {
        const player = this.players.get(userId);
        if (player) {
            // 只移除socket连接，保留玩家数据
            this.userSockets.delete(userId);
            console.log(`玩家 ${player.name} 临时离线`);
        }
    }

    // 检查房间是否为空（没有在线socket）
    isEmpty(): boolean {
        return this.userSockets.size === 0;
    }

    // 重新连接玩家
    reconnectPlayer(userId: string, socket: Socket): boolean {
        const player = this.players.get(userId);
        if (player) {
            // 重新绑定socket
            this.userSockets.set(userId, socket);
            console.log(`玩家 ${player.name} 重新连接`);
            return true;
        }
        return false;
    }

    // 调度延迟清理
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

    // 取消清理调度
    cancelCleanup() {
        if (this.cleanupTimer) {
            clearTimeout(this.cleanupTimer);
            this.cleanupTimer = null;
        }
    }

    handleAction(userId: string, action: string, params: any): boolean {
        const player = this.players.get(userId);
        if (!player) return false;

        const playerIndex = this.gameState.players.indexOf(player);
        if (playerIndex === -1) return false;

        // 检查是否是当前玩家的回合
        if (this.gameState.currentPlayerIndex !== playerIndex) {
            this.sendMessageToPlayer(userId, "现在不是你的回合", "error");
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
                this.sendMessageToPlayer(userId, `无法执行${action}操作`, "error");
                return false;
            }
        } catch (error) {
            console.error('处理游戏操作时出错:', error);
            this.sendMessageToPlayer(userId, "操作失败", "error");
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
    getPlayersInfo(requestingUserId: string) {
        return Array.from(this.players.entries()).map(([userId, player], index) => {
            const playerIndex = this.gameState.players.indexOf(player);
            return {
                name: player.name,
                score: player.score,
                handCount: player.hand?.length || 0,
                isCurrentTurn: playerIndex === this.gameState.currentPlayerIndex,
                isSelf: userId === requestingUserId,
                isOnline: this.userSockets.has(userId)
            };
        });
    }

    broadcastGameState() {
        this.userSockets.forEach((socket, userId) => {
            const player = this.players.get(userId);
            if (player) {
                const playerIndex = this.gameState.players.indexOf(player);
                socket.emit('game-state-update', this.getSerializableGameState(playerIndex));
                socket.emit('players-update', this.getPlayersInfo(userId));
            }
        });
    }

    broadcastMessage(message: string, type: string = 'info') {
        this.userSockets.forEach(socket => {
            socket.emit('message', { text: message, type });
        });
    }

    sendMessageToPlayer(userId: string, message: string, type: string = 'info') {
        const socket = this.userSockets.get(userId);
        if (socket) {
            socket.emit('message', { text: message, type });
        }
    }

    broadcastGameOver(result: any) {
        this.userSockets.forEach(socket => {
            socket.emit('game-over', result);
        });
    }

    hasUser(userId: string): boolean {
        return this.players.has(userId);
    }

    hasSocket(userId: string): boolean {
        return this.userSockets.has(userId);
    }

    // 发送房间信息
    sendRoomInfo(userId: string) {
        const socket = this.userSockets.get(userId);
        if (socket) {
            socket.emit('room-info', {
                name: this.roomName,
                id: this.gameId,
                players: this.players,
                currentPlayersCnt: this.players.size,
                maxPlayers: this.maxPlayers
            });
        }
    }
}

// 创建管理器实例
const gameManager = new GameManager();
const userSessionManager = new UserSessionManager();

// 定期清理过期会话
setInterval(() => {
    userSessionManager.cleanupSessions();
}, 60 * 60 * 1000); // 每小时清理一次

// Socket.io连接处理
io.on('connection', (socket: Socket) => {
    console.log('新Socket连接:', socket.id);

    // 用户认证/注册
    socket.on('authenticate', (data: { userId?: string; username?: string }) => {
        let session: UserSession;
        
        if (data.userId) {
            // 尝试使用现有会话
            const existingSession = userSessionManager.getSession(data.userId);
            if (!existingSession) {
                // 会话不存在，创建新会话
                session = userSessionManager.createSession(data.username);
                console.log('会话已过期，创建新会话:', session.userId);
            } else {
                session = existingSession;
                console.log('恢复现有会话:', session.userId);
            }
        } else {
            // 创建新会话
            session = userSessionManager.createSession(data.username);
            console.log('创建新用户会话:', session.userId);
        }

        // 绑定socket到用户会话
        userSessionManager.bindSocket(session.userId, socket.id);

        // 发送认证结果
        socket.emit('authenticated', {
            userId: session.userId,
            username: session.username
        });
    });

    // 更新用户名
    socket.on('update-username', (data: { username: string }) => {
        const userId = userSessionManager.getUserBySocket(socket.id);
        if (userId) {
            const success = userSessionManager.updateUsername(userId, data.username);
            if (success) {
                socket.emit('username-updated', { username: data.username });
                
                // 更新游戏中的玩家名称
                Array.from(gameManager.getGames().values()).forEach(game => {
                    if (game.hasUser(userId)) {
                        const player = game['players'].get(userId);
                        if (player) {
                            player.name = data.username;
                            game.broadcastGameState();
                        }
                    }
                });
            }
        }
    });

    // 获取房间列表
    socket.on('get-rooms-list', () => {
        const roomsList = gameManager.getRoomsList();
        socket.emit('rooms-list', roomsList);
    });

    // 创建房间
    socket.on('create-room', (data: { name: string; maxPlayers: number }) => {
        const userId = userSessionManager.getUserBySocket(socket.id);
        if (!userId) {
            socket.emit('error', { message: '用户未认证' });
            return;
        }

        const { name, maxPlayers } = data;
        const gameId = gameManager.createGame(userId, name, maxPlayers);
        const game = gameManager.getGame(gameId);
        console.log('创建房间:', { gameId, name, maxPlayers, userId });
        
        if (game) {
            game.addSocket(userId, socket);
            socket.join(gameId);
            socket.emit('room-created', { gameId });
            game.sendRoomInfo(userId);
            game.broadcastGameState();
        }
    });

    // 加入房间
    socket.on('join-room', (data: { gameId: string }) => {
        const userId = userSessionManager.getUserBySocket(socket.id);
        if (!userId) {
            socket.emit('join-failed', { reason: '用户未认证' });
            return;
        }

        const { gameId } = data;
        const game = gameManager.getGame(gameId);
        console.log(`用户${userId}加入房间:${gameId}`);
        
        if (game) {
            game.cancelCleanup();
            
            // 检查用户是否已经在房间中
            if (game.hasUser(userId)) {
                // 重新连接
                const reconnected = game.reconnectPlayer(userId, socket);
                if (reconnected) {
                    game.addSocket(userId, socket);
                    socket.join(gameId);
                    socket.emit('room-joined', { gameId });
                    game.sendRoomInfo(userId);
                    game.broadcastGameState();
                    game.broadcastMessage(`${userSessionManager.getSession(userId)?.username || '玩家'}重新连接`);
                }
            } else {
                // 作为新玩家加入
                const session = userSessionManager.getSession(userId);
                const success = game.addPlayer(userId, session?.username || '未知玩家');
                if (success) {
                    game.addSocket(userId, socket);
                    socket.join(gameId);
                    socket.emit('room-joined', { gameId });
                    game.sendRoomInfo(userId);
                    game.broadcastGameState();
                    game.broadcastMessage(`${session?.username || '新玩家'}加入游戏`);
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
        const userId = userSessionManager.getUserBySocket(socket.id);
        if (!userId) return;

        // 找到玩家所在的游戏
        const game = Array.from(gameManager.getGames().values())
            .find(g => g.hasUser(userId));
            
        if (game) {
            const success = game.handleAction(userId, data.action, data.params);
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
        console.log('Socket断开连接:', socket.id);
        
        const userId = userSessionManager.unbindSocket(socket.id);
        if (userId) {
            // 从所有游戏中处理玩家断开
            Array.from(gameManager.getGames().values()).forEach(game => {
                if (game.hasUser(userId)) {
                    // 标记玩家临时离线而不是移除
                    game.markPlayerOffline(userId);
                    const session = userSessionManager.getSession(userId);
                    game.broadcastMessage(`${session?.username || '玩家'}暂时离线`);
                    game.broadcastGameState();
                    
                    // 如果房间空了（没有在线socket），调度延迟清理
                    if (game.isEmpty()) {
                        game.scheduleCleanup();
                    }
                }
            });
        }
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