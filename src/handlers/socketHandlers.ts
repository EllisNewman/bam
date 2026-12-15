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
        if (this.userSessionManager.getUserBySocket(socket.id)) return;
        if (data == null) data = {};
        if (typeof data !== 'object' || (data.username != null && typeof data.username !== 'string')) {
            socket.emit('error', { message: '认证参数无效' });
            return;
        }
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

        if (session.currentSocketId) {
            const old = socket.nsp.sockets.get(session.currentSocketId);
            if (old && old !== socket) {
                old.emit('session-replaced');
                old.disconnect();
            }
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
            if (typeof data?.username !== 'string' || !data.username.trim() || data.username.length > 20) {
                socket.emit('error', { message: '用户名无效' });
                return;
            }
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
        const roomsList = this.gameManager.getRoomsList(this.userSessionManager.getUserBySocket(socket.id));
        socket.emit('rooms-list', roomsList);
    }

    // 创建房间
    handleCreateRoom(socket: Socket, data: SocketEventData['createRoom']) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) {
            socket.emit('error', { message: '用户未认证' });
            return;
        }

        if (typeof data?.name !== 'string' || !data.name.trim() ||
            (data.maxPlayers !== undefined && ![1, 2, 3, 4].includes(data.maxPlayers))) {
            socket.emit('error', { message: '房间参数无效' });
            return;
        }
        const { name, maxPlayers } = data;
        const roomId = this.gameManager.createRoom(userId, name, maxPlayers);
        const room = this.gameManager.getRoom(roomId);
        console.log('创建房间:', { roomId, name, maxPlayers, userId });
        
        if (room) {
            this.connectRoom(socket, userId, roomId);
            socket.emit('room-created', { roomId });
            room.sendRoomInfo(userId);
            room.broadcastGameState();
        }
    }

    private connectRoom(socket: Socket, userId: string, roomId: string) {
        const room = this.gameManager.getRoom(roomId);
        if (!room) {
            socket.emit('join-failed', { reason: '房间不存在' });
            return;
        }
        const name = this.userSessionManager.getSession(userId)?.username || '未知玩家';
        if (!room.canReturn(userId) || (!room.hasUser(userId) && !room.addPlayer(userId, name))) {
            socket.emit('join-failed', { reason: '房间已满或已开局' });
            return;
        }

        for (const previous of this.gameManager.getRooms().values()) {
            if (previous !== room && previous.hasUser(userId)) {
                socket.leave(previous.roomId);
                previous.leave(userId);
            }
        }
        socket.data.roomId = roomId;
        room.addSocket(userId, socket);
        socket.join(roomId);
        return room;
    }

    handleJoinRoom(socket: Socket, data: SocketEventData['roomAction'], game = false) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        if (!userId) {
            socket.emit('join-failed', { reason: '用户未认证' });
            return;
        }
        const roomId = data?.roomId;
        const existing = this.gameManager.getRoom(roomId);
        const connected = existing?.isConnected(userId, socket);
        const returning = existing?.hasUser(userId);
        const room = this.connectRoom(socket, userId, roomId);
        if (!room) return;
        if (game) socket.emit('joined-game', { roomId, players: room.getPlayersInfo(userId) });
        else socket.emit('room-joined', { roomId });
        room.broadcastRoomState();
        room.broadcastGameState(true);
        if (!connected) {
            room.broadcastMessage(room.getPlayer(userId)?.name + (returning ? '重新连接' : '加入游戏'));
        }
    }

    private activePlayer(socket: Socket) {
        const userId = this.userSessionManager.getUserBySocket(socket.id);
        const room = this.gameManager.getRoom(socket.data.roomId);
        if (userId && room?.isConnected(userId, socket)) return { userId, room };
        socket.emit('message', { text: '请先加入房间', type: 'error' });
    }

    // 游戏操作
    handleGameAction(socket: Socket, data: SocketEventData['gameAction']) {
        const active = this.activePlayer(socket);
        if (active) active.room.handleAction(active.userId, data?.action, data?.params);
    }

    // 心跳检测
    handlePing(socket: Socket) {
        socket.emit('pong');
    }

    handleLeave(socket: Socket) {
        const active = this.activePlayer(socket);
        if (!active) return;
        active.room.leave(active.userId);
        socket.leave(active.room.roomId);
        delete socket.data.roomId;
    }

    handleRestart(socket: Socket) {
        const active = this.activePlayer(socket);
        if (active) active.room.restart(active.userId);
    }

    handleDisconnect(socket: Socket) {
        const userId = this.userSessionManager.unbindSocket(socket.id);
        const room = this.gameManager.getRoom(socket.data.roomId);
        if (userId && room?.isConnected(userId, socket)) {
            room.markPlayerOffline(userId);
            room.broadcastMessage(room.getPlayer(userId)?.name + '暂时离线');
        }
    }

    handleBot(socket: Socket, data: SocketEventData['bot']) {
        const active = this.activePlayer(socket);
        if (active) active.room.configureBot(active.userId, data);
    }

    handlePlayerReadyStatus(socket: Socket, data: SocketEventData['playerReady']) {
        const active = this.activePlayer(socket);
        if (!active || typeof data?.ready !== 'boolean') return;
        const { room, userId } = active;
        room.handlePlayerRoomStatusAction(userId, data.ready);
        room.broadcastGameState();
    }

    handleGameStart(socket: Socket, single: boolean) {
        const active = this.activePlayer(socket);
        if (active) active.room.startGame(active.userId, single);
    }
}
