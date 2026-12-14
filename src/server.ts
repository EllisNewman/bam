import { server } from './app';

// 启动服务器
const PORT = process.env.PORT || 3000;

server.listen(Number(PORT), process.env.HOST, () => {
    console.log(`游戏服务器运行在端口 ${PORT}`);
    console.log(`访问 http://localhost:${PORT} 开始游戏`);
}); 