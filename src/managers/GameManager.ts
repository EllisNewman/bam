import { GameRoom } from './GameRoom';
import { RoomInfo } from '../types';
import { UserSessionManager } from './UserSessionManager';

export class GameManager {
    private games: Map<string, GameRoom> = new Map();

    constructor(private userSessionManager: UserSessionManager) {}

    // 创建游戏房间
    createGame(userId: string, roomName: string = '新房间', maxPlayers: number = 4): string {
        const gameId = this.generateGameId();
        const game = new GameRoom(gameId, roomName, maxPlayers);
        
        // 设置清理回调
        game.setCleanupCallback(() => {
            this.removeGame(gameId);
        });
        
        this.games.set(gameId, game);
        
        // 添加玩家
        const session = this.userSessionManager.getSession(userId);
        const playerName = session ? session.username : "未知玩家";
        game.addPlayer(userId, playerName);
        
        return gameId;
    }

    // 获取游戏房间
    getGame(gameId: string): GameRoom | undefined {
        return this.games.get(gameId);
    }

    // 移除游戏房间
    removeGame(gameId: string): void {
        this.games.delete(gameId);
    }

    // 生成游戏ID
    private generateGameId(): string {
        return Math.random().toString(36).substr(2, 9);
    }

    // 获取所有游戏房间
    getGames(): Map<string, GameRoom> {
        return this.games;
    }

    // 获取房间列表信息
    getRoomsList(): RoomInfo[] {
        const rooms: RoomInfo[] = [];
        
        this.games.forEach((game, gameId) => {
            const playerCount = game.gameCore.gameState.players.length;
            const status = playerCount >= game.maxPlayers ? 'full' : 
                          game.gameCore.gameState.isNotFinished ? 'playing' : 'waiting';
            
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