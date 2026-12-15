import { GameRoom } from './GameRoom';
import { RoomInfo } from '../types';
import { UserSessionManager } from './UserSessionManager';

export class GameManager {
    private rooms: Map<string, GameRoom> = new Map();

    constructor(private userSessionManager: UserSessionManager) {}

    // 创建游戏房间
    createRoom(userId: string, roomName: string = '新房间', maxPlayers: number = 4): string {
        const roomId = this.generateRoomId();
        const room = new GameRoom(roomId, roomName, maxPlayers);
        
        // 设置清理回调
        room.setCleanupCallback(() => {
            this.removeRoom(roomId);
        });
        
        this.rooms.set(roomId, room);
        
        // 添加玩家
        const session = this.userSessionManager.getSession(userId);
        const playerName = session ? session.username : "未知玩家";
        room.addPlayer(userId, playerName);
        
        return roomId;
    }

    // 获取游戏房间
    getRoom(roomId: string): GameRoom | undefined {
        return this.rooms.get(roomId);
    }

    // 移除游戏房间
    removeRoom(roomId: string): void {
        this.rooms.delete(roomId);
    }

    // 生成游戏ID
    private generateRoomId(): string {
        return Math.random().toString(36).substr(2, 9);
    }

    // 获取所有游戏房间
    getRooms(): Map<string, GameRoom> {
        return this.rooms;
    }

    // 获取房间列表信息
    getRoomsList(viewerId?: string): RoomInfo[] {
        const rooms: RoomInfo[] = [];
        
        this.rooms.forEach((room, roomId) => {
            const status = room.status === 'waiting' && room.getPlayerCount() >= room.maxPlayers
                ? 'full' : room.status;
            
            rooms.push({
                id: roomId,
                canRejoin: !!viewerId && room.hasUser(viewerId) && room.canReturn(viewerId),
                name: room.roomName,
                players: room.getPlayerCount(),
                playersCnt: room.getPlayerCount(),
                maxPlayers: room.maxPlayers,
                status: status,
                createdAt: room.createdAt
            });
        });
        
        return rooms.sort((a, b) => b.createdAt - a.createdAt);
    }
} 