import { Socket } from 'socket.io';
import { SocketEventData, UserSession } from '../types';
import { UserSessionManager } from '../managers/UserSessionManager';
import { GameManager } from '../managers/GameManager';

export class SocketHandlers {
    constructor(
        private userSessionManager: UserSessionManager,
        private gameManager: GameManager
    ) {}

    // 用户认证/注册
    handleAuthenticate(socket: Socket, data: SocketEventData['authenticate']) {
        let session: UserSession;
        
        if (data.userId) {
            // 尝试使用现有会话
            const existingSession = this.userSessionManager.getSession(data.userId);
            if (!existingSession) {
                // 会话不存在，创建新会话
                session = this.userSessionManager.createSession(data.username);
                console.log('会话已过期，创建新会话:', session.userId);
            } else {
                session = existingSession;
                console.log('恢复现有会话:', session.userId);
            }
        } else {
            // 创建新会话
            session = this.userSessionManager.createSession(data.username);
            console.log('创建新用户会话:', session.userId);
        }

        // 绑定socket到用户会话
        this.userSessionManager.bindSocket(session.userId, socket.id);

        // 发送认证结果
        socket.emit('authenticated', {
            userId: session.userId,
            username: session.username
        });
    }

    // 更新用户名
    handleUpdateUsername(socket: Socket, data: SocketEventData['updateUsername']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (userId) {
            const success = this.userSessionManager.updateUsername(userId, data.username);
            if (success) {
                socket.emit('username-updated', { username: data.username });
                
                // 更新游戏中的玩家名称
                Array.from(this.gameManager.getGames().values()).forEach(game => {
                    if (game.hasUser(userId)) {
                        const player = game.getPlayer(userId);
                        if (player) {
                            player.name = data.username;
                            game.broadcastGameState();
                        }
                    }
                });
            }
        }
    }

    // 获取房间列表
    handleGetRoomsList(socket: Socket) {
        const roomsList = this.gameManager.getRoomsList();
        socket.emit('rooms-list', roomsList);
    }

    // 创建房间
    handleCreateRoom(socket: Socket, data: SocketEventData['createRoom']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) {
            socket.emit('error', { message: '用户未认证' });
            return;
        }

        const { name, maxPlayers } = data;
        const gameId = this.gameManager.createGame(userId, name, maxPlayers);
        const game = this.gameManager.getGame(gameId);
        console.log('创建房间:', { gameId, name, maxPlayers, userId });
        
        if (game) {
            const session = this.userSessionManager.getSession(userId);
            game.addPlayer(userId, session?.username || '未知玩家');
            game.addSocket(userId, socket);
            socket.join(gameId);
            socket.emit('room-created', { gameId });
            game.sendRoomInfo(userId);
            game.broadcastGameState();
        }
    }

    // 加入房间
    handleJoinRoom(socket: Socket, data: SocketEventData['joinRoom']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) {
            socket.emit('join-failed', { reason: '用户未认证' });
            return;
        }

        const { gameId } = data;
        const game = this.gameManager.getGame(gameId);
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
                    game.broadcastMessage(`${this.userSessionManager.getSession(userId)?.username || '玩家'}重新连接`);
                }
            } else {
                // 作为新玩家加入
                const session = this.userSessionManager.getSession(userId);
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
    }

    // 游戏操作
    handleGameAction(socket: Socket, data: SocketEventData['gameAction']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) return;

        // 找到玩家所在的游戏
        const game = Array.from(this.gameManager.getGames().values())
            .find(g => g.hasUser(userId));
            
        if (game) {
            const success = game.handleAction(userId, data.action, data.params);
            if (success) {
                game.broadcastGameState();
            }
        }
    }

    // 心跳检测
    handlePing(socket: Socket) {
        socket.emit('pong');
    }

    // 断开连接
    handleDisconnect(socket: Socket) {
        console.log('Socket断开连接:', socket.id);
        
        const userId = this.userSessionManager.unbindSocket(socket.id);
        if (userId) {
            // 从所有游戏中处理玩家断开
            Array.from(this.gameManager.getGames().values()).forEach(game => {
                if (game.hasUser(userId)) {
                    // 标记玩家临时离线而不是移除
                    game.markPlayerOffline(userId);
                    const session = this.userSessionManager.getSession(userId);
                    game.broadcastMessage(`${session?.username || '玩家'}暂时离线`);
                    game.broadcastGameState();
                    
                    // 如果房间空了（没有在线socket），调度延迟清理
                    if (game.isEmpty()) {
                        game.scheduleCleanup();
                    }
                }
            });
        }
    }

    // 加入游戏
    handleJoinGame(socket: Socket, data: SocketEventData['joinGame']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) return;

        const { gameId } = data;
        const game = this.gameManager.getGame(gameId);
        if (game) {
            game.addPlayer(userId, this.userSessionManager.getSession(userId)?.username || '未知玩家');
            game.addSocket(userId, socket);
            socket.join(gameId);
            socket.emit('joined-game', { gameId });
            game.sendRoomInfo(userId);
        } else {
            socket.emit('join-failed', { reason: '游戏不存在' });
        }
    }
} 