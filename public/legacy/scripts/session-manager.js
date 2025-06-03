// 用户会话管理器
class SessionManager {
    constructor() {
        this.userId = null;
        this.username = null;
        this.socket = null;
        this.isAuthenticated = false;
        this.authPromise = null;
        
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
            // 创建Socket连接
            this.socket = io();
            
            this.socket.on('connect', () => {
                console.log('Socket连接成功');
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
                resolve(this.socket);
            });

            this.socket.on('username-updated', (data) => {
                console.log('用户名更新成功:', data);
                this.username = data.username;
                this.saveToStorage();
                // 触发用户名更新事件
                this.onUsernameUpdated?.(data.username);
            });

            this.socket.on('connect_error', (error) => {
                console.error('Socket连接失败:', error);
                reject(error);
            });

            this.socket.on('disconnect', () => {
                console.log('Socket连接断开');
                this.isAuthenticated = false;
            });

            // 30秒超时
            setTimeout(() => {
                if (!this.isAuthenticated) {
                    reject(new Error('认证超时'));
                }
            }, 30000);
        });

        return this.authPromise;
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
        socket.emit('update-username', { username: newUsername.trim() });
    }

    // 获取用户信息
    getUserInfo() {
        return {
            userId: this.userId,
            username: this.username,
            isAuthenticated: this.isAuthenticated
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
    }

    // 设置用户名更新回调
    onUsernameUpdated = null;
}

// 创建全局会话管理器实例
window.sessionManager = new SessionManager(); 