import { Socket } from 'socket.io';
import { Player } from '../Player';
import { PlayerInfo } from '../types';
import { GameCore } from '../game/GameCore';
import { GameActionHandler } from '../game/GameActionHandler';

export class GameRoom {
    public gameCore: GameCore;
    public roomName: string;
    public maxPlayers: number;
    public createdAt: number;
    public status: string;
    private players: Map<string, Player> = new Map(); // userId -> Player
    private userSockets: Map<string, Socket> = new Map(); // userId -> Socket
    private cleanupTimer: NodeJS.Timeout | null = null;
    private onCleanup?: () => void; // 清理回调

    constructor(public roomId: string, roomName: string = '新房间', maxPlayers: number = 4) {
        this.roomName = roomName;
        this.maxPlayers = maxPlayers;
        this.createdAt = Date.now();
        this.gameCore = new GameCore();
        this.status = 'waiting';
    }

    // 设置清理回调
    setCleanupCallback(callback: () => void) {
        this.onCleanup = callback;
    }

    // 添加玩家
    addPlayer(userId: string, playerName: string): boolean {
        if (this.players.size >= this.maxPlayers) return false;

        const player = new Player(playerName, true);
        this.players.set(userId, player);
        
        // 添加到游戏核心
        return this.gameCore.addPlayer(player);
    }

    // 获取玩家
    getPlayer(userId: string): Player | undefined {
        return this.players.get(userId);
    }

    // 添加Socket连接
    addSocket(userId: string, socket: Socket) {
        this.userSockets.set(userId, socket);
    }

    // 移除玩家
    removePlayer(userId: string) {
        const player = this.players.get(userId);
        if (player) {
            // 从游戏状态中移除玩家
            const playerIndex = this.gameCore.gameState.players.indexOf(player);
            if (playerIndex > -1) {
                this.gameCore.gameState.players.splice(playerIndex, 1);
            }
            
            this.players.delete(userId);
            this.userSockets.delete(userId);
        }
    }

    // 标记玩家临时离线
    markPlayerOffline(userId: string) {
        const player = this.players.get(userId);
        if (player) {
            this.userSockets.delete(userId);
            console.log(`玩家 ${player.name} 临时离线`);
        }
    }

    // 重新连接玩家
    reconnectPlayer(userId: string, socket: Socket): boolean {
        const player = this.players.get(userId);
        if (player) {
            this.userSockets.set(userId, socket);
            console.log(`玩家 ${player.name} 重新连接`);
            return true;
        }
        return false;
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
        }, 10000); // 10秒延迟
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
        if (!player) return;

        player.roomReadyStatus = param;
    }

    // 处理玩家动作
    handleAction(userId: string, action: string, params: any): boolean {
        const player = this.players.get(userId);
        if (!player) return false;

        const playerIndex = this.gameCore.gameState.players.indexOf(player);
        if (playerIndex === -1) return false;

        const result = GameActionHandler.handleAction(this.gameCore, playerIndex, action, params);
        
        if (result.success) {
            if (result.message) {
                this.broadcastMessage(result.message);
            }
            
            if (result.shouldEndTurn) {
                const turnResult = this.gameCore.nextTurn();
                if (turnResult.gameEnded) {
                    this.handleGameEnd();
                }
            }
        } else {
            if (result.message) {
                this.sendMessageToPlayer(userId, result.message, "error");
            }
        }

        return result.success;
    }

    // 处理游戏结束
    private handleGameEnd() {
        const gameResult = this.gameCore.getGameResult();
        this.broadcastGameOver(gameResult);
    }

    // 获取玩家列表信息
    getPlayersInfo(requestingUserId: string): PlayerInfo[] {
        return Array.from(this.players.entries()).map(([userId, player]) => {
            const playerIndex = this.gameCore.gameState.players.indexOf(player);
            return {
                name: player.name,
                score: player.score,
                handCount: player.hand?.length || 0,
                isCurrentTurn: playerIndex === this.gameCore.gameState.currentPlayerIndex,
                isSelf: userId === requestingUserId,
                isOnline: this.userSockets.has(userId),
                roomReadyStatus: player.roomReadyStatus
            };
        });
    }

    // 广播游戏状态
    broadcastGameState() {
        this.userSockets.forEach((socket, userId) => {
            const player = this.players.get(userId);
            if (player) {
                const playerIndex = this.gameCore.gameState.players.indexOf(player);
                socket.emit('game-state-update', this.gameCore.getSerializableGameState(playerIndex));
                socket.emit('players-update', this.getPlayersInfo(userId));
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
                players: this.players,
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