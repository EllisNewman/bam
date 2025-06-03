// 用户认证状态管理
export function createAuthStore() {
    return {
        // 状态数据
        userId: null,
        username: '',
        isAuthenticated: false,
        connectionStatus: 'disconnected', // 'connecting', 'connected', 'disconnected'
        
        // 更新用户信息
        updateUserInfo(userInfo) {
            this.userId = userInfo.userId;
            this.username = userInfo.username || '';
            this.isAuthenticated = userInfo.isAuthenticated || false;
        },
        
        // 更新用户名
        updateUsername(newUsername) {
            this.username = newUsername;
        },
        
        // 更新连接状态 - 保持向后兼容
        updateConnectionStatus(isConnected) {
            this.connectionStatus = isConnected ? 'connected' : 'disconnected';
        },
        
        // 设置详细连接状态
        setConnectionStatus(status) {
            this.connectionStatus = status; // 'connecting', 'connected', 'disconnected'
        },
        
        // 获取连接状态布尔值 - 保持向后兼容
        get isConnected() {
            return this.connectionStatus === 'connected';
        },
        
        // 获取连接状态文本
        getConnectionStatusText() {
            switch (this.connectionStatus) {
                case 'connecting':
                    return '连接中...';
                case 'connected':
                    return '已连接';
                case 'disconnected':
                    return '连接断开';
                default:
                    return '未知状态';
            }
        },
        
        // 清除用户信息
        clearUserInfo() {
            this.userId = null;
            this.username = '';
            this.isAuthenticated = false;
            this.connectionStatus = 'disconnected';
        },
        
        // 获取用户显示名称
        getDisplayName() {
            return this.username || '游客';
        }
    };
} 