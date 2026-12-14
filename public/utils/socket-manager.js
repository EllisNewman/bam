// Socket管理器 - Vue兼容版本
class SocketManager {
    constructor() {
        this.userId = null;
        this.username = null;
        this.socket = null;
        this.isAuthenticated = false;
        this.authPromise = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        
        // 事件回调
        this.onUsernameUpdated = null;
        this.onConnectionChange = null;
        this.onDetailedConnectionChange = null;
        
        // 从localStorage恢复会话信息
        this.loadFromStorage();
    }

    // 从localStorage加载会话信息
    loadFromStorage() {
        try {
            const savedUserId = localStorage.getItem('bam_userId');
            const savedUsername = localStorage.getItem('bam_username');
            
            if (savedUserId) {
                this.userId = savedUserId;
                this.username = savedUsername || '';
            }
        } catch (error) {
            console.error('加载会话数据失败:', error);
        }
    }

    // 保存会话信息到localStorage
    saveToStorage() {
        try {
            if (this.userId) {
                localStorage.setItem('bam_userId', this.userId);
                localStorage.setItem('bam_username', this.username || '');
            }
        } catch (error) {
            console.error('保存会话数据失败:', error);
        }
    }

    // 清除会话信息
    clearStorage() {
        try {
            localStorage.removeItem('bam_userId');
            localStorage.removeItem('bam_username');
        } catch (error) {
            console.error('清除会话数据失败:', error);
        }
    }

    // 初始化Socket连接并认证
    async initializeSocket() {
        if (this.authPromise) {
            return this.authPromise;
        }

        this.authPromise = new Promise((resolve, reject) => {
            // 通知开始连接
            this.notifyDetailedConnectionChange('connecting');
            
            // 创建Socket连接
            this.socket = io();
            
            this.socket.on('connect', () => {
                console.log('Socket连接成功');
                this.reconnectAttempts = 0;
                this.notifyConnectionChange(true);
                // 注意：此时还在等待认证，状态仍为 connecting
                
                // 发送认证请求
                this.socket.emit('authenticate', {
                    userId: this.userId,
                    username: this.username
                });
            });

            this.socket.on('authenticated', (data) => {
                console.log('认证成功:', data);
                this.userId = data.userId;
                this.username = data.username;
                this.isAuthenticated = true;
                this.saveToStorage();
                // 认证成功后才算真正连接完成
                this.notifyDetailedConnectionChange('connected');
                resolve(this.socket);
            });

            this.socket.on('username-updated', (data) => {
                console.log('用户名更新成功:', data);
                this.username = data.username;
                this.saveToStorage();
                // 触发用户名更新事件
                if (this.onUsernameUpdated) {
                    this.onUsernameUpdated(data.username);
                }
            });

            this.socket.on('connect_error', (error) => {
                console.error('Socket连接失败:', error);
                this.notifyConnectionChange(false);
                this.notifyDetailedConnectionChange('disconnected');
                this.handleReconnection(reject);
            });

            this.socket.on('session-replaced', () => {
                this.sessionReplaced = true;
                this.notifyDetailedConnectionChange('disconnected');
            });

            this.socket.on('disconnect', (reason) => {
                console.log('Socket连接断开:', reason);
                this.isAuthenticated = false;
                this.notifyConnectionChange(false);
                this.notifyDetailedConnectionChange('disconnected');
                
                // 如果是服务器主动断开，尝试重连
                if (reason === 'io server disconnect' && !this.sessionReplaced) {
                    this.notifyDetailedConnectionChange('connecting');
                    this.socket.connect();
                }
            });

            // 30秒超时
            setTimeout(() => {
                if (!this.isAuthenticated) {
                    this.notifyDetailedConnectionChange('disconnected');
                    reject(new Error('认证超时'));
                }
            }, 30000);
        });

        return this.authPromise;
    }

    // 处理重连逻辑
    handleReconnection(reject) {
        this.reconnectAttempts++;
        
        if (this.reconnectAttempts <= this.maxReconnectAttempts) {
            const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000);
            console.log(`${delay}ms后进行第${this.reconnectAttempts}次重连尝试...`);
            
            setTimeout(() => {
                if (this.socket) {
                    this.notifyDetailedConnectionChange('connecting');
                    this.socket.connect();
                }
            }, delay);
        } else {
            this.notifyDetailedConnectionChange('disconnected');
            reject(new Error('连接失败，已达到最大重试次数'));
        }
    }

    // 通知连接状态变化
    notifyConnectionChange(isConnected) {
        if (this.onConnectionChange) {
            this.onConnectionChange(isConnected);
        }
    }
    
    // 通知详细连接状态变化
    notifyDetailedConnectionChange(status) {
        if (this.onDetailedConnectionChange) {
            this.onDetailedConnectionChange(status);
        }
    }

    // 获取Socket实例
    async getSocket() {
        if (this.socket && this.isAuthenticated) {
            return this.socket;
        }
        return await this.initializeSocket();
    }

    // 更新用户名
    async updateUsername(newUsername) {
        if (!newUsername || newUsername.trim().length === 0) {
            throw new Error('用户名不能为空');
        }

        if (newUsername.length > 20) {
            throw new Error('用户名不能超过20个字符');
        }

        const socket = await this.getSocket();
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('更新用户名超时'));
            }, 10000);

            // 监听一次性用户名更新成功事件
            const onSuccess = (data) => {
                clearTimeout(timeout);
                resolve(data);
            };

            this.socket.once('username-updated', onSuccess);
            this.socket.emit('update-username', { username: newUsername.trim() });
        });
    }

    // 获取用户信息
    getUserInfo() {
        return {
            userId: this.userId,
            username: this.username,
            isAuthenticated: this.isAuthenticated
        };
    }

    // 获取连接状态
    getConnectionStatus() {
        return {
            isConnected: this.socket?.connected || false,
            isAuthenticated: this.isAuthenticated,
            reconnectAttempts: this.reconnectAttempts
        };
    }

    // 注销（清除本地会话）
    logout() {
        this.userId = null;
        this.username = null;
        this.isAuthenticated = false;
        this.clearStorage();
        
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
        
        this.authPromise = null;
        this.reconnectAttempts = 0;
    }

    // 重置连接（用于页面切换时保持连接）
    resetAuthPromise() {
        this.authPromise = null;
    }
}

// 导出SocketManager类
export { SocketManager }; 