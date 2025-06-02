import { Request, Response } from 'express';
import path from 'path';

export class HttpHandlers {
    
    // 主页
    static getIndex(req: Request, res: Response) {
        res.sendFile(path.join(__dirname, '../../public/index.html'));
    }

    // 房间列表页面
    static getRoomsPage(req: Request, res: Response) {
        res.sendFile(path.join(__dirname, '../../public/rooms.html'));
    }

    // 游戏页面
    static getGamePage(req: Request, res: Response) {
        res.sendFile(path.join(__dirname, '../../public/game.html'));
    }

    // 健康检查
    static getHealth(req: Request, res: Response) {
        res.json({ status: 'ok', timestamp: new Date().toISOString() });
    }
} 