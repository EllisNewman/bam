import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import path from 'path';

import { UserSessionManager } from './managers/UserSessionManager';
import { GameManager } from './managers/GameManager';
import { SocketHandlers } from './handlers/socketHandlers';
import { HttpHandlers } from './handlers/httpHandlers';

// 创建Express应用
const app = express();
const server = createServer(app);

// 创建Socket.io服务器
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// 静态文件服务
app.use(express.static(path.join(__dirname, '../public')));

// 创建管理器实例
const userSessionManager = new UserSessionManager();
const gameManager = new GameManager(userSessionManager);
const socketHandlers = new SocketHandlers(userSessionManager, gameManager);

// API路由（保持原有的API接口）
app.get('/health', HttpHandlers.getHealth);

// SPA路由配置 - 所有页面路由都返回index.html
// 这样Vue Router可以接管客户端路由
app.get('/', HttpHandlers.getIndex);
app.get('/rooms', HttpHandlers.getIndex);    // Vue将处理 /rooms 路由
app.get('/game', HttpHandlers.getIndex);     // Vue将处理 /game 路由

// 兼容性路由（重定向到SPA路由）
app.get('/rooms.html', (req, res) => {
    res.redirect('/rooms');
});
app.get('/game.html', (req, res) => {
    const roomId = req.query.roomId;
    if (roomId) {
        res.redirect(`/game?roomId=${roomId}`);
    } else {
        res.redirect('/game');
    }
});

// 捕获所有其他路由，返回SPA主页面（Vue Router将处理）
app.get('*', HttpHandlers.getIndex);

// Socket.io连接处理
io.on('connection', (socket: Socket) => {
    console.log('新Socket连接:', socket.id);

    // 绑定所有Socket事件处理器
    socket.on('authenticate', (data) => socketHandlers.handleAuthenticate(socket, data));
    socket.on('update-username', (data) => socketHandlers.handleUpdateUsername(socket, data));
    socket.on('get-rooms-list', () => socketHandlers.handleGetRoomsList(socket));
    socket.on('create-room', (data) => socketHandlers.handleCreateRoom(socket, data));
    socket.on('join-room', (data) => socketHandlers.handleJoinRoom(socket, data));
    socket.on('game-action', (data) => socketHandlers.handleGameAction(socket, data));
    socket.on('ping', () => socketHandlers.handlePing(socket));
    socket.on('disconnect', () => socketHandlers.handleDisconnect(socket));
    socket.on('join-game', (data) => socketHandlers.handleJoinRoom(socket, data, true));
    socket.on('configure-bot', data => socketHandlers.handleBot(socket, data));
    socket.on('player-ready', (data) => socketHandlers.handlePlayerReadyStatus(socket, data));
    socket.on('leave-room', () => socketHandlers.handleLeave(socket));
    socket.on('restart-game', () => socketHandlers.handleRestart(socket));
    socket.on('start-game', () => socketHandlers.handleGameStart(socket, false));
    socket.on('start-single-player', () => socketHandlers.handleGameStart(socket, true));
});

// 定期清理过期会话
setInterval(() => {
    userSessionManager.cleanupSessions();
}, 60 * 60 * 1000); // 每小时清理一次

export { app, server }; 