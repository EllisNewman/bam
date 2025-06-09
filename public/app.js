// Vue应用主文件
import { SocketManager } from './utils/socket-manager.js';
import { createAuthStore } from './stores/auth.js';
import { createGameStore } from './stores/game.js';
import Home from './components/Home.js';
import Rooms from './components/Rooms.js';
import Game from './components/Game.js';

// 简单路由管理
class SimpleRouter {
    constructor() {
        this.currentPath = '/';
        this.routes = {
            '/': 'Home',
            '/rooms': 'Rooms',
            '/game': 'Game'
        };
        
        // 监听浏览器前进后退
        window.addEventListener('popstate', () => {
            this.updateCurrentPath();
        });
        
        this.updateCurrentPath();
    }
    
    updateCurrentPath() {
        this.currentPath = window.location.pathname;
    }
    
    getCurrentView() {
        return this.routes[this.currentPath] || 'Home';
    }
    
    push(path) {
        window.history.pushState(null, '', path);
        this.currentPath = path;
    }
}

// 创建Vue应用
const { createApp } = Vue;

const app = createApp({
    data() {
        return {
            isLoading: true,
            currentView: 'Home',
            router: new SimpleRouter(),
            gameRoomId: null  // 存储游戏房间ID
        };
    },
    async mounted() {
        try {
            // 初始化Socket管理器
            await this.initializeSocketManager();
            
            // 根据当前URL设置视图
            this.currentView = this.router.getCurrentView();
            
            // 如果URL包含roomId参数，设置游戏房间ID
            const urlParams = new URLSearchParams(window.location.search);
            const roomId = urlParams.get('roomId');
            if (roomId) {
                this.gameRoomId = roomId;
            }
            
            // 监听浏览器前进后退
            window.addEventListener('popstate', () => {
                this.currentView = this.router.getCurrentView();
                // 更新房间ID
                const urlParams = new URLSearchParams(window.location.search);
                this.gameRoomId = urlParams.get('roomId');
            });
            
            this.isLoading = false;
        } catch (error) {
            console.error('应用初始化失败:', error);
            this.isLoading = false;
            // 即使初始化失败也显示应用，允许单人游戏等功能
        }
    },
    methods: {
        async initializeSocketManager() {
            // 创建Socket管理器实例
            this.socketManager = new SocketManager();
            
            // 设置用户名更新回调
            this.socketManager.onUsernameUpdated = (newUsername) => {
                this.authStore.updateUsername(newUsername);
            };
            
            // 设置连接状态变化回调（保持向后兼容）
            this.socketManager.onConnectionChange = (isConnected) => {
                this.authStore.updateConnectionStatus(isConnected);
                this.gameStore.updateConnectionStatus(isConnected);
            };
            
            // 设置详细连接状态回调
            this.socketManager.onDetailedConnectionChange = (status) => {
                this.authStore.setConnectionStatus(status);
            };
            
            try {
                // 尝试初始化Socket连接
                await this.socketManager.initializeSocket();
                
                // 更新认证状态
                const userInfo = this.socketManager.getUserInfo();
                this.authStore.updateUserInfo(userInfo);
                
                console.log('Socket管理器初始化成功');
            } catch (error) {
                console.error('Socket连接初始化失败:', error);
                // 连接失败时设置断开状态（这个现在由 SocketManager 自动处理）
                // 不抛出错误，允许离线使用
            }
        }
    },
    created() {
        // 创建响应式状态和游戏存储
        this.authStore = Vue.ref(createAuthStore()).value;
        this.gameStore = Vue.ref(createGameStore()).value;
    }
});

// 注册组件
app.component('Home', Home);
app.component('Rooms', Rooms);
app.component('Game', Game);

// 挂载应用
app.mount('#app');

console.log('Vue应用已启动'); 