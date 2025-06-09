// 用户会话接口
export interface UserSession {
    userId: string;
    username: string;
    currentSocketId?: string;
    lastActive: number;
    createdAt: number;
}

// 游戏动作结果
export interface ActionResult {
    success: boolean;
    message?: string;
    shouldEndTurn?: boolean;
    shouldBroadcast?: boolean;
}

// 回合结果
export interface TurnResult {
    gameEnded: boolean;
    nextPlayerIndex?: number;
}

// 游戏结果
export interface GameResult {
    winner: string;
    score: number;
    finalScores: Array<{ name: string; score: number }>;
}

// 房间信息
export interface RoomInfo {
    id: string;
    name: string;
    players: Map<string, object>;
    playersCnt: number;
    maxPlayers: number;
    status: 'waiting' | 'playing' | 'full';
    createdAt: number;
}

// 玩家信息
export interface PlayerInfo {
    name: string;
    score: number;
    handCount: number;
    isCurrentTurn: boolean;
    isSelf: boolean;
    isOnline: boolean;
    roomReadyStatus: boolean;
}

// Socket事件数据类型
export interface SocketEventData {
    authenticate: { userId?: string; username?: string };
    updateUsername: { username: string };
    createRoom: { name: string; maxPlayers: number };
    roomAction: { roomId: string; params: any };
    gameAction: { action: string; params: any };
    playerReady: { ready: boolean };
}
