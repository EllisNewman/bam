import { UserSession } from '../types';

export class UserSessionManager {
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