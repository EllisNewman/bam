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
                Array.from(this.gameManager.getRooms().values()).forEach(room => {
                    if (room.hasUser(userId)) {
                        const player = room.getPlayer(userId);
                        if (player) {
                            player.name = data.username;
                            room.broadcastGameState();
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
        const roomId = this.gameManager.createRoom(userId, name, maxPlayers);
        const room = this.gameManager.getRoom(roomId);
        console.log('创建房间:', { roomId, name, maxPlayers, userId });
        
        if (room) {
            const session = this.userSessionManager.getSession(userId);
            room.addPlayer(userId, session?.username || '未知玩家');
            room.addSocket(userId, socket);
            socket.join(roomId);
            socket.emit('room-created', { roomId });
            room.sendRoomInfo(userId);
            room.broadcastGameState();
        }
    }

    // 加入房间
    handleJoinRoom(socket: Socket, data: SocketEventData['roomAction']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) {
            socket.emit('join-failed', { reason: '用户未认证' });
            return;
        }

        const { roomId } = data;
        const room = this.gameManager.getRoom(roomId);
        console.log(`用户${userId}加入房间:${roomId}`);
        
        if (room) {
            room.cancelCleanup();
            
            // 检查用户是否已经在房间中
            if (room.hasUser(userId)) {
                // 重新连接
                const reconnected = room.reconnectPlayer(userId, socket);
                if (reconnected) {
                    room.addSocket(userId, socket);
                    socket.join(roomId);
                    socket.emit('room-joined', { roomId });
                    room.broadcastRoomState();
                    room.broadcastGameState();
                    room.broadcastMessage(`${this.userSessionManager.getSession(userId)?.username || '玩家'}重新连接`);
                }
            } else {
                // 作为新玩家加入
                const session = this.userSessionManager.getSession(userId);
                const success = room.addPlayer(userId, session?.username || '未知玩家');
                if (success) {
                    room.addSocket(userId, socket);
                    socket.join(roomId);
                    socket.emit('room-joined', { roomId });
                    room.broadcastRoomState();
                    room.broadcastGameState();
                    room.broadcastMessage(`${session?.username || '新玩家'}加入游戏`);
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
        const room = Array.from(this.gameManager.getRooms().values())
            .find(g => g.hasUser(userId));
            
        if (room) {
            const success = room.handleAction(userId, data.action, data.params);
            if (success) {
                room.broadcastGameState();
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
            Array.from(this.gameManager.getRooms().values()).forEach(room => {
                if (room.hasUser(userId)) {
                    // 标记玩家临时离线而不是移除
                    room.markPlayerOffline(userId);
                    const session = this.userSessionManager.getSession(userId);
                    room.broadcastMessage(`${session?.username || '玩家'}暂时离线`);
                    room.broadcastGameState();
                    
                    // 如果房间空了（没有在线socket），调度延迟清理
                    if (room.isEmpty()) {
                        room.scheduleCleanup();
                    }
                }
            });
        }
    }

    // 加入游戏
    handleJoinGame(socket: Socket, data: SocketEventData['roomAction']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) return;

        const { roomId } = data;
        const room = this.gameManager.getRoom(roomId);
        if (room) {
            room.addPlayer(userId, this.userSessionManager.getSession(userId)?.username || '未知玩家');
            room.addSocket(userId, socket);
            socket.join(roomId);
            socket.emit('joined-room', { roomId: roomId, players: room.getPlayersInfo(roomId) });
            room.broadcastRoomState();
        } else {
            socket.emit('join-failed', { reason: '游戏不存在' });
        }
    }

    // 玩家准备状态变更
    handlePlayerReadyStatus(socket: Socket, data: SocketEventData['playerReady']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) return;
        const session = this.userSessionManager.getSession(userId);

        const { ready } = data;
        // 找到玩家所在的游戏房间
        const room = Array.from(this.gameManager.getRooms().values())
            .find(g => g.hasUser(userId));

        if (room) {
            room.handlePlayerRoomStatusAction(userId, ready);
            room.broadcastRoomState();
            room.broadcastMessage(`${session?.username || '玩家'}已准备`);
        }
    }

    // 开始游戏
    handleGameStart(socket: Socket, data: SocketEventData['roomAction']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) return;

        const { roomId } = data;
        const room = this.gameManager.getRoom(roomId);
        if (room) {
            room.broadcastRoomState();
            room.broadcastMessage(`已开始`);
        }

    }
} 