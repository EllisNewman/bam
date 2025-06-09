// 房间列表组件
export default {
    name: 'Rooms',
    template: `
        <div class="rooms-container">
            <!-- 页面头部 -->
            <div class="rooms-header">
                <button class="back-button" @click="goBack">← 返回主页</button>
                <h1>游戏房间</h1>
                <div class="user-info">
                    <span class="username">{{ username }}</span>
                    <button class="edit-btn" @click="showUsernameModal">✏️</button>
                </div>
                <button class="refresh-button" @click="refreshRooms" :class="{ spinning: isRefreshing }">🔄 刷新</button>
            </div>

            <!-- 创建房间区域 -->
            <div class="create-room-section">
                <h3>创建新房间</h3>
                <div class="create-room-form">
                    <input 
                        type="text" 
                        v-model="newRoomName" 
                        placeholder="房间名称" 
                        maxlength="20"
                        @keypress.enter="createRoom"
                    >
                    <select v-model="maxPlayers">
                        <option value="2">2人房间</option>
                        <option value="3">3人房间</option>
                        <option value="4">4人房间</option>
                    </select>
                    <button @click="createRoom" :disabled="!newRoomName.trim()">创建房间</button>
                </div>
            </div>

            <!-- 房间列表 -->
            <div class="rooms-list-section">
                <h3>现有房间</h3>
                <div class="rooms-filter">
                    <button 
                        v-for="filter in filters" 
                        :key="filter.value"
                        class="filter-btn" 
                        :class="{ active: currentFilter === filter.value }"
                        @click="setFilter(filter.value)"
                    >
                        {{ filter.text }}
                    </button>
                </div>
                
                <div class="rooms-list">
                    <!-- 加载状态 -->
                    <div v-if="isLoading" class="loading">正在加载房间列表...</div>
                    
                    <!-- 无房间状态 -->
                    <div v-else-if="filteredRooms.length === 0" class="no-rooms">
                        暂无房间，创建一个新房间开始游戏吧！
                    </div>
                    
                    <!-- 房间列表 -->
                    <div 
                        v-else 
                        v-for="room in filteredRooms" 
                        :key="room.id"
                        class="room-card" 
                        @click="showJoinModal(room)"
                    >
                        <div class="room-header">
                            <div>
                                <div class="room-name">{{ room.name }}</div>
                                <div class="room-id">ID: {{ room.id }}</div>
                            </div>
                            <div class="room-status" :class="room.status">{{ getStatusText(room.status) }}</div>
                        </div>
                        <div class="room-info">
                            <div class="players-count">
                                👥 {{ room.players }}/{{ room.maxPlayers }}
                            </div>
                            <div class="room-time">
                                🕒 {{ formatTime(room.createdAt) }}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 连接状态 -->
            <div class="connection-status">
                <span class="status-indicator" :class="connectionStatus">{{ connectionStatusText }}</span>
            </div>

            <!-- 加入房间确认弹窗 -->
            <div v-if="showJoinRoomModal" class="modal" style="display: flex;">
                <div class="modal-content">
                    <h3>加入房间</h3>
                    <div v-if="selectedRoom" class="join-room-info">
                        <p><strong>房间名称:</strong> {{ selectedRoom.name }}</p>
                        <p><strong>房间ID:</strong> {{ selectedRoom.id }}</p>
                        <p><strong>玩家数量:</strong> {{ selectedRoom.players }}/{{ selectedRoom.maxPlayers }}</p>
                        <p><strong>房间状态:</strong> {{ getStatusText(selectedRoom.status) }}</p>
                    </div>
                    <div class="modal-actions">
                        <button @click="confirmJoinRoom" class="join-btn">确认加入</button>
                        <button @click="closeJoinModal" class="cancel-btn">取消</button>
                    </div>
                </div>
            </div>

            <!-- 编辑用户名弹窗 -->
            <div v-if="showUsernameModalFlag" class="modal" style="display: flex;">
                <div class="modal-content">
                    <h3>设置用户名</h3>
                    <input 
                        type="text" 
                        v-model="newUsername" 
                        placeholder="输入新用户名" 
                        maxlength="20"
                        @keypress.enter="updateUsername"
                    >
                    <div class="modal-actions">
                        <button @click="updateUsername" class="join-btn">确认</button>
                        <button @click="closeUsernameModal" class="cancel-btn">取消</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    data() {
        return {
            // 房间数据
            roomsData: [],
            isLoading: true,
            isRefreshing: false,
            
            // 过滤器
            currentFilter: 'all',
            filters: [
                { value: 'all', text: '全部' },
                { value: 'waiting', text: '等待中' },
                { value: 'playing', text: '游戏中' }
            ],
            
            // 创建房间
            newRoomName: '',
            maxPlayers: 4,
            
            // 弹窗状态
            showJoinRoomModal: false,
            showUsernameModalFlag: false,
            selectedRoom: null,
            newUsername: '',
            
            // 定时器
            refreshTimer: null,
            keydownHandler: null
        };
    },
    computed: {
        username() {
            return this.$root.authStore.getDisplayName();
        },
        
        filteredRooms() {
            switch (this.currentFilter) {
                case 'waiting':
                    return this.roomsData.filter(room => room.status === 'waiting');
                case 'playing':
                    return this.roomsData.filter(room => room.status === 'playing');
                default:
                    return this.roomsData;
            }
        },
        
        connectionStatus() {
            return this.$root.authStore.connectionStatus;
        },
        
        connectionStatusText() {
            return this.$root.authStore.getConnectionStatusText();
        }
    },
    async mounted() {
        await this.initializeSocket();
        this.setupKeyboardShortcuts();
        this.startPeriodicRefresh();
    },
    
    // 组件激活时（如果使用了 keep-alive）
    activated() {
        // 重新初始化以确保状态正确
        this.initializeSocket();
    },
    
    beforeUnmount() {
        this.cleanup();
    },
    methods: {
        async initializeSocket() {
            try {
                const socket = await this.$root.socketManager.getSocket();
                this.setupSocketListeners(socket);
                this.requestRoomsList();
            } catch (error) {
                console.error('初始化Socket失败:', error);
                this.isLoading = false;
                alert('连接服务器失败，请刷新页面重试');
            }
        },
        
        setupSocketListeners(socket) {
            // 先清理旧的监听器，防止重复绑定
            this.cleanupSocketListeners(socket);
            
            // 移除对底层连接事件的监听，改为通过SocketManager的回调
            // socket.on('disconnect', ...) 和 socket.on('connect', ...) 已由SocketManager处理
            
            // 设置SocketManager的连接状态回调
            this.$root.socketManager.onConnectionChange = (isConnected) => {
                if (isConnected) {
                    console.log('重新连接到服务器');
                    this.requestRoomsList();
                } else {
                    console.log('与服务器断开连接');
                }
            };
            
            // 只监听业务相关的事件
            socket.on('rooms-list', (rooms) => {
                console.log('收到房间列表:', rooms);
                this.roomsData = rooms;
                this.isLoading = false;
                this.isRefreshing = false;
            });
            
            socket.on('room-created', (data) => {
                console.log('房间创建成功:', data);
                // 跳转到游戏界面
                this.$root.currentView = 'Game';
                this.$root.gameRoomId = data.roomId;
                history.pushState(null, '', `/game?roomId=${data.roomId}`);
            });
            
            socket.on('room-joined', (data) => {
                console.log('成功加入房间:', data);
                // 跳转到游戏界面
                this.$root.currentView = 'Game';
                this.$root.gameRoomId = data.roomId;
                history.pushState(null, '', `/game?roomId=${data.roomId}`);
            });
            
            socket.on('join-failed', (data) => {
                alert(`加入房间失败: ${data.reason}`);
                this.closeJoinModal();
            });

            socket.on('error', (data) => {
                alert(`错误: ${data.message}`);
            });
        },
        
        // 新增：专门清理socket监听器的方法
        cleanupSocketListeners(socket) {
            if (socket) {
                // 只清理业务相关的事件，连接事件由SocketManager管理
                socket.off('rooms-list');
                socket.off('room-created');
                socket.off('room-joined');
                socket.off('join-failed');     
                socket.off('error');
            }
            
            // 清理SocketManager的回调
            if (this.$root.socketManager) {
                this.$root.socketManager.onConnectionChange = null;
            }
        },
        
        requestRoomsList() {
            const socket = this.$root.socketManager.socket;
            if (socket && socket.connected) {
                socket.emit('get-rooms-list');
            }
        },
        
        async createRoom() {
            if (!this.newRoomName.trim()) {
                alert('请输入房间名称');
                return;
            }
            
            if (this.newRoomName.length > 20) {
                alert('房间名称不能超过20个字符');
                return;
            }
            
            try {
                const socket = await this.$root.socketManager.getSocket();
                console.log('创建房间:', { name: this.newRoomName, maxPlayers: this.maxPlayers });
                socket.emit('create-room', { 
                    name: this.newRoomName, 
                    maxPlayers: parseInt(this.maxPlayers) 
                });
                
                // 清空输入框
                this.newRoomName = '';
            } catch (error) {
                console.error('创建房间失败:', error);
                alert('创建房间失败，请重试');
            }
        },
        
        setFilter(filter) {
            this.currentFilter = filter;
        },
        
        showJoinModal(room) {
            if (room.status === 'full') {
                alert('房间已满，无法加入');
                return;
            }
            
            this.selectedRoom = room;
            this.showJoinRoomModal = true;
        },
        
        async confirmJoinRoom() {
            if (this.selectedRoom) {
                try {
                    const socket = await this.$root.socketManager.getSocket();
                    console.log('加入房间:', this.selectedRoom.id);
                    socket.emit('join-room', { roomId: this.selectedRoom.id });
                } catch (error) {
                    console.error('加入房间失败:', error);
                    alert('加入房间失败，请重试');
                }
            }
        },
        
        closeJoinModal() {
            this.showJoinRoomModal = false;
            this.selectedRoom = null;
        },
        
        refreshRooms() {
            this.isRefreshing = true;
            this.requestRoomsList();
        },
        
        goBack() {
            this.$root.currentView = 'Home';
            history.pushState(null, '', '/');
        },
        
        showUsernameModal() {
            this.newUsername = this.username || '';
            this.showUsernameModalFlag = true;
            this.$nextTick(() => {
                const input = this.$el.querySelector('#new-username, input[type="text"]');
                if (input) input.focus();
            });
        },
        
        closeUsernameModal() {
            this.showUsernameModalFlag = false;
            this.newUsername = '';
        },
        
        async updateUsername() {
            if (!this.newUsername.trim()) {
                alert('用户名不能为空');
                return;
            }
            
            if (this.newUsername.length > 20) {
                alert('用户名不能超过20个字符');
                return;
            }
            
            try {
                await this.$root.socketManager.updateUsername(this.newUsername.trim());
                this.closeUsernameModal();
            } catch (error) {
                console.error('更新用户名失败:', error);
                alert(error.message || '更新用户名失败，请重试');
            }
        },
        
        getStatusText(status) {
            switch (status) {
                case 'waiting':
                    return '等待中';
                case 'playing':
                    return '游戏中';
                case 'full':
                    return '已满';
                default:
                    return '未知';
            }
        },
        
        formatTime(timestamp) {
            const now = new Date();
            const time = new Date(timestamp);
            const diff = now - time;
            
            if (diff < 60000) { // 1分钟内
                return '刚刚';
            } else if (diff < 3600000) { // 1小时内
                return `${Math.floor(diff / 60000)}分钟前`;
            } else if (diff < 86400000) { // 1天内
                return `${Math.floor(diff / 3600000)}小时前`;
            } else {
                return time.toLocaleDateString();
            }
        },
        
        setupKeyboardShortcuts() {
            this.keydownHandler = (event) => {
                // ESC键关闭弹窗
                if (event.key === 'Escape') {
                    this.closeJoinModal();
                    this.closeUsernameModal();
                }
                // F5键刷新房间列表
                else if (event.key === 'F5') {
                    event.preventDefault();
                    this.refreshRooms();
                }
                // Enter键处理
                else if (event.key === 'Enter') {
                    if (this.showUsernameModalFlag) {
                        this.updateUsername();
                    } else if (this.showJoinRoomModal) {
                        this.confirmJoinRoom();
                    }
                }
            };
            
            document.addEventListener('keydown', this.keydownHandler);
        },
        
        startPeriodicRefresh() {
            // 每10秒自动刷新房间列表
            this.refreshTimer = setInterval(() => {
                if (this.$root.authStore.isConnected) {
                    this.requestRoomsList();
                }
            }, 10000);
        },
        
        cleanup() {
            // 清理定时器和事件监听器
            if (this.refreshTimer) {
                clearInterval(this.refreshTimer);
            }
            
            if (this.keydownHandler) {
                document.removeEventListener('keydown', this.keydownHandler);
            }

            // 使用专门的方法清理socket监听器
            const socket = this.$root.socketManager.socket;
            this.cleanupSocketListeners(socket);
        }
    }
}; 