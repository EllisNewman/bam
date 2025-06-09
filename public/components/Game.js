// 游戏组件
export default {
    name: 'Game',
    template: `
        <div id="game-container">
            <!-- 游戏头部信息 -->
            <div class="game-header">
                <button class="leave-game-btn" @click="leaveGame">退出游戏</button>
                <div class="room-info">
                    <span>{{ roomName || '加载中...' }}</span>
                    <span>ID: {{ roomId }}</span>
                </div>
                <div class="game-status-info">
                    <span>回合：{{ currentRound }}</span>
                    <span>牌堆：{{ deckCount }}张</span>
                </div>
            </div>

            <div class="game-main">
                <!-- 左侧玩家列表 -->
                <div class="players-sidebar">
                    <h3>玩家列表</h3>
                    <div class="players-list">
                        <div v-if="players.length === 0" class="no-players">暂无玩家</div>
                        <div 
                            v-for="player in players" 
                            :key="player.id"
                            class="player-card" 
                            :class="{ 
                                'current-turn': player.isCurrentTurn, 
                                'self': player.isSelf,
                                'ready': player.isReady,
                                'host': player.isHost
                            }"
                        >
                            <div class="player-name">
                                {{ player.name }}
                                <span v-if="player.isHost" class="host-badge">房主</span>
                            </div>
                            <div class="player-status">
                                <span v-if="gamePhase === 'waiting'">
                                    {{ player.roomReadyStatus ? '已准备' : '未准备' }}
                                </span>
                                <span v-else>
                                    {{ player.isOnline ? '在线' : '离线' }}
                                </span>
                            </div>
                            <div class="player-stats" v-if="gamePhase === 'playing'">
                                <span>得分: {{ player.score || 0 }}</span>
                                <span>手牌: {{ player.handCount || 0 }}</span>
                            </div>
                        </div>
                    </div>
                    
                    <!-- 游戏状态 -->
                    <div class="game-state">
                        <h4>游戏状态</h4>
                        <p>{{ currentPlayerTurnText }}</p>
                        <p>{{ gamePhaseText }}</p>
                    </div>
                </div>

                <!-- 中央区域 -->
                <div class="game-board">
                    <!-- 房间等待状态 -->
                    <div v-if="gamePhase === 'waiting'" class="waiting-room">
                        <div class="waiting-content">
                            <h2>等待游戏开始</h2>
                            <div class="waiting-info">
                                <p>房间：{{ roomName }}</p>
                                <p>玩家：{{ players.length }}/{{ maxPlayers || 4 }}</p>
                            </div>
                            
                            <!-- 准备按钮 -->
                            <div class="ready-section">
                                <button 
                                    v-if="!isReady && !isRoomHost" 
                                    @click="toggleReady" 
                                    class="ready-btn"
                                >
                                    准备
                                </button>
                                <button 
                                    v-else-if="isReady && !isRoomHost" 
                                    @click="toggleReady" 
                                    class="ready-btn ready-active"
                                >
                                    取消准备
                                </button>
                            </div>
                            
                            <!-- 开始游戏按钮（房主专用） -->
                            <div v-if="isRoomHost" class="host-controls">
                                <button 
                                    v-if="canStartGame" 
                                    @click="startGame" 
                                    class="start-game-btn"
                                >
                                    开始游戏
                                </button>
                                <p v-else class="start-tip">
                                    等待所有玩家准备...
                                </p>
                            </div>
                            
                            <!-- 单人游戏提示 -->
                            <div v-if="isSinglePlayer" class="single-player-tip">
                                <p>单人游戏模式</p>
                                <button @click="startSinglePlayerGame" class="start-game-btn">
                                    开始游戏
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- 游戏进行状态 -->
                    <div v-else-if="gamePhase === 'playing'" class="playing-game">
                        <!-- 游戏状态栏 -->
                        <div class="game-status">
                            <div class="player-info">
                                <span>我的得分：{{ myScore }}</span>
                                <span>手牌：{{ myHand.length }}张</span>
                            </div>
                        </div>

                        <!-- 中央游戏板 -->
                        <div class="game-board-center">
                            <div class="card-area played-cards">
                                <h4>已出牌</h4>
                                <div class="cards-container">
                                    <!-- 显示已出的牌 -->
                                </div>
                            </div>
                            <div class="card-area deck-area">
                                <div class="deck-pile">牌堆</div>
                            </div>
                        </div>

                        <!-- 手牌区域 -->
                        <div class="hand-area">
                            <h4>我的手牌</h4>
                            <div class="cards-container">
                                <div v-if="myHand.length === 0" class="no-cards">暂无手牌</div>
                                <div 
                                    v-for="(card, index) in myHand" 
                                    :key="index"
                                    class="card" 
                                    :class="{ selected: isCardSelected(index) }"
                                    @click="toggleCardSelection(index)"
                                >
                                    <span class="card-index">{{ index + 1 }}</span>
                                    <span class="card-symbol">{{ card.symbol || card }}</span>
                                </div>
                            </div>
                        </div>

                        <!-- 操作面板 -->
                        <div class="action-panel">
                            <button 
                                @click="playSelectedCard" 
                                :disabled="!actionStates.playCard"
                                class="action-btn"
                            >
                                出牌
                            </button>
                            <button 
                                @click="changeSelectedCard" 
                                :disabled="!actionStates.changeCard"
                                class="action-btn"
                            >
                                变牌
                            </button>
                            <button 
                                @click="swapSelectedCards" 
                                :disabled="!actionStates.swapCards"
                                class="action-btn"
                            >
                                交换
                            </button>
                            <button 
                                @click="performJudgment" 
                                :disabled="!actionStates.judgment"
                                class="action-btn judgment-btn"
                            >
                                判定
                            </button>
                            <button 
                                @click="settleGame" 
                                :disabled="!actionStates.settle"
                                class="action-btn settle-btn"
                            >
                                结算
                            </button>
                        </div>
                    </div>

                    <!-- 游戏结束状态 -->
                    <div v-else-if="gamePhase === 'finished'" class="game-finished">
                        <div class="finish-content">
                            <h2>游戏结束</h2>
                            <div class="final-scores">
                                <div 
                                    v-for="player in players" 
                                    :key="player.id"
                                    class="score-item"
                                    :class="{ winner: player.isWinner }"
                                >
                                    <span>{{ player.name }}</span>
                                    <span>{{ player.score }}分</span>
                                </div>
                            </div>
                            <div class="finish-actions">
                                <button @click="playAgain" class="play-again-btn">再来一局</button>
                                <button @click="backToRooms" class="back-rooms-btn">返回房间列表</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 消息区域 -->
            <div class="message-area">
                <h4>游戏消息</h4>
                <div class="messages" ref="messagesContainer">
                    <div 
                        v-for="message in messages" 
                        :key="message.id"
                        class="message"
                        :class="message.type"
                    >
                        {{ message.text }}
                    </div>
                </div>
            </div>
        </div>
    `,
    data() {
        return {
            keydownHandler: null,
            maxPlayers: 4
        };
    },
    computed: {
        // 从gameStore获取数据
        roomId() { return this.$root.gameStore.roomId; },
        roomName() { return this.$root.gameStore.roomName; },
        roomStatus() { return this.$root.gameStore.roomStatus; },
        isRoomHost() { return this.$root.gameStore.isRoomHost; },
        players() { return this.$root.gameStore.players; },
        gamePhase() { return this.$root.gameStore.gamePhase; },
        currentRound() { return this.$root.gameStore.currentRound; },
        deckCount() { return this.$root.gameStore.deckCount; },
        myHand() { return this.$root.gameStore.myHand; },
        myScore() { return this.$root.gameStore.myScore; },
        messages() { return this.$root.gameStore.messages; },
        
        // 计算属性
        currentPlayerTurnText() {
            if (this.gamePhase === 'finished') {
                return '游戏已结束';
            } else if (this.gamePhase === 'playing') {
                const currentTurnPlayer = this.players.find(p => p.isCurrentTurn);
                return currentTurnPlayer ? `${currentTurnPlayer.name}的回合` : '等待开始...';
            } else {
                return '等待游戏开始...';
            }
        },
        
        gamePhaseText() {
            switch (this.gamePhase) {
                case 'waiting': return '准备阶段';
                case 'playing': return '游戏进行中';
                case 'finished': return '游戏结束';
                default: return '未知状态';
            }
        },
        
        isReady() {
            const currentUser = this.players.find(p => p.isSelf);
            return currentUser?.isReady || false;
        },
        
        canStartGame() {
            return this.$root.gameStore.canStartGame();
        },
        
        actionStates() {
            return this.$root.gameStore.getActionButtonStates();
        },
        
        isSinglePlayer() {
            return this.players.length === 1 && this.gamePhase === 'waiting';
        }
    },
    async mounted() {
        // 获取房间ID
        const urlParams = new URLSearchParams(window.location.search);
        const roomId = urlParams.get('roomId') || this.$root.gameRoomId;
        
        if (!roomId) {
            alert('无效的房间ID');
            this.backToRooms();
            return;
        }
        
        // 初始化游戏状态
        this.$root.gameStore.roomId = roomId;
        
        await this.initializeSocket(roomId);
        this.setupKeyboardShortcuts();
    },
    beforeUnmount() {
        this.cleanup();
    },
    methods: {
        async initializeSocket(roomId) {
            try {
                const socket = await this.$root.socketManager.getSocket();
                this.setupSocketListeners(socket);
                
                // 使用传入的roomId参数而不是计算属性
                socket.emit('join-game', { roomId: roomId });
                this.addMessage('正在连接游戏房间...', 'info');
            } catch (error) {
                console.error('初始化Socket失败:', error);
                alert('连接服务器失败，请刷新页面重试');
            }
        },
        
        setupSocketListeners(socket) {
            // 先清理旧的监听器，防止重复绑定
            this.cleanupSocketListeners(socket);
            
            // 设置SocketManager的连接状态回调
            this.$root.socketManager.onConnectionChange = (isConnected) => {
                if (!isConnected) {
                    console.log('与服务器断开连接');
                    this.addMessage('与服务器断开连接', 'error');
                }
                // 连接恢复时的处理逻辑可以在这里添加
            };
            
            // 只监听游戏相关的事件
            // 成功加入游戏
            socket.on('joined-game', (data) => {
                console.log('成功加入游戏:', data);
                this.addMessage('成功加入游戏', 'success');
                if (data.players) {
                    this.$root.gameStore.updatePlayers(data.players);
                }
                if (data.roomInfo) {
                    this.$root.gameStore.updateRoomInfo(data.roomInfo);
                }
            });
            
            // 加入失败
            socket.on('join-failed', (data) => {
                alert(`加入游戏失败: ${data.reason}`);
                this.backToRooms();
            });
            
            // 房间信息更新
            socket.on('room-info', (roomInfo) => {
                console.log('房间信息:', roomInfo);
                this.$root.gameStore.updateRoomInfo(roomInfo);
            });
            
            // 玩家列表更新
            socket.on('players-update', (players) => {
                console.log('玩家列表更新:', players);
                this.$root.gameStore.updatePlayers(players);
            });
            
            // 游戏状态更新
            socket.on('game-state-update', (newGameState) => {
                console.log('游戏状态更新:', newGameState);
                this.$root.gameStore.updateGameState(newGameState);
            });
            
            // 游戏消息
            socket.on('message', (data) => {
                this.addMessage(data.text, data.type);
            });
            
            // 游戏结束
            socket.on('game-over', (result) => {
                console.log('游戏结束:', result);
                this.$root.gameStore.gamePhase = 'finished';
                if (result.players) {
                    this.$root.gameStore.updatePlayers(result.players);
                }
                this.addMessage('游戏结束！', 'success');
            });
        },
        
        // 新增：专门清理socket监听器的方法
        cleanupSocketListeners(socket) {
            if (socket) {
                // 清理游戏相关的事件监听器
                socket.off('joined-game');
                socket.off('join-failed');
                socket.off('room-info');
                socket.off('players-update');
                socket.off('game-state-update');
                socket.off('message');
                socket.off('game-over');
            }
            
            // 清理SocketManager的回调
            if (this.$root.socketManager) {
                this.$root.socketManager.onConnectionChange = null;
            }
        },
        
        // 游戏操作方法
        async toggleReady() {
            try {
                const socket = await this.$root.socketManager.getSocket();
                socket.emit('player-ready', { ready: !this.isReady });
            } catch (error) {
                console.error('切换准备状态失败:', error);
                this.addMessage('操作失败，请重试', 'error');
            }
        },
        
        async startGame() {
            try {
                const socket = await this.$root.socketManager.getSocket();
                socket.emit('start-game');
                this.addMessage('正在开始游戏...', 'info');
            } catch (error) {
                console.error('开始游戏失败:', error);
                this.addMessage('开始游戏失败，请重试', 'error');
            }
        },
        
        async startSinglePlayerGame() {
            try {
                const socket = await this.$root.socketManager.getSocket();
                socket.emit('start-single-player');
                this.addMessage('正在开始单人游戏...', 'info');
            } catch (error) {
                console.error('开始单人游戏失败:', error);
                this.addMessage('开始游戏失败，请重试', 'error');
            }
        },
        
        // 卡片操作
        isCardSelected(index) {
            return this.$root.gameStore.selectedCards.includes(index);
        },
        
        toggleCardSelection(index) {
            this.$root.gameStore.toggleCardSelection(index);
        },
        
        // 游戏动作
        async playSelectedCard() {
            const selectedCards = this.$root.gameStore.selectedCards;
            if (selectedCards.length !== 1) {
                alert('请选择一张卡片出牌');
                return;
            }
            
            try {
                const socket = await this.$root.socketManager.getSocket();
                socket.emit('game-action', {
                    action: 'play',
                    params: { index: selectedCards[0] + 1 }
                });
                this.$root.gameStore.clearSelection();
            } catch (error) {
                console.error('出牌失败:', error);
                this.addMessage('出牌失败，请重试', 'error');
            }
        },
        
        async changeSelectedCard() {
            const selectedCards = this.$root.gameStore.selectedCards;
            if (selectedCards.length !== 1) {
                alert('请选择一张卡片变换');
                return;
            }
            
            try {
                const socket = await this.$root.socketManager.getSocket();
                socket.emit('game-action', {
                    action: 'change',
                    params: { index: selectedCards[0] + 1 }
                });
                this.$root.gameStore.clearSelection();
            } catch (error) {
                console.error('变牌失败:', error);
                this.addMessage('变牌失败，请重试', 'error');
            }
        },
        
        async swapSelectedCards() {
            const selectedCards = this.$root.gameStore.selectedCards;
            if (selectedCards.length !== 2) {
                alert('请选择两张卡片交换');
                return;
            }
            
            try {
                const socket = await this.$root.socketManager.getSocket();
                const [index1, index2] = selectedCards.sort((a, b) => a - b);
                socket.emit('game-action', {
                    action: 'swap',
                    params: [String(index1 + 1), String(index2 + 1)]
                });
                this.$root.gameStore.clearSelection();
            } catch (error) {
                console.error('交换失败:', error);
                this.addMessage('交换失败，请重试', 'error');
            }
        },
        
        async performJudgment() {
            try {
                const socket = await this.$root.socketManager.getSocket();
                socket.emit('game-action', {
                    action: 'judgment',
                    params: { isLog: true }
                });
            } catch (error) {
                console.error('判定失败:', error);
                this.addMessage('判定失败，请重试', 'error');
            }
        },
        
        async settleGame() {
            if (confirm('确定要结算游戏吗？结算后将结束当前回合。')) {
                try {
                    const socket = await this.$root.socketManager.getSocket();
                    socket.emit('game-action', {
                        action: 'settle',
                        params: {}
                    });
                } catch (error) {
                    console.error('结算失败:', error);
                    this.addMessage('结算失败，请重试', 'error');
                }
            }
        },
        
        // 导航方法
        leaveGame() {
            if (confirm('确定要退出游戏吗？')) {
                this.$root.gameStore.leaveRoom();
                this.backToRooms();
            }
        },
        
        playAgain() {
            window.location.reload();
        },
        
        backToRooms() {
            this.$root.currentView = 'Rooms';
            this.$root.gameRoomId = null;
            history.pushState(null, '', '/rooms');
        },
        
        // 工具方法
        addMessage(text, type = 'info') {
            this.$root.gameStore.addMessage(text, type);
            this.$nextTick(() => {
                // 滚动到底部
                if (this.$refs.messagesContainer) {
                    this.$refs.messagesContainer.scrollTop = this.$refs.messagesContainer.scrollHeight;
                }
            });
        },
        
        setupKeyboardShortcuts() {
            this.keydownHandler = (event) => {
                // ESC键取消选择
                if (event.key === 'Escape') {
                    this.$root.gameStore.clearSelection();
                }
                // 空格键判定
                else if (event.key === ' ') {
                    event.preventDefault();
                    this.performJudgment();
                }
                // Enter键出牌（如果有选中卡片）
                else if (event.key === 'Enter' && this.$root.gameStore.selectedCards.length === 1) {
                    event.preventDefault();
                    this.playSelectedCard();
                }
            };
            
            document.addEventListener('keydown', this.keydownHandler);
        },
        
        cleanup() {
            // 清理键盘事件监听器
            if (this.keydownHandler) {
                document.removeEventListener('keydown', this.keydownHandler);
            }
            
            // 清理socket事件监听器
            const socket = this.$root.socketManager.socket;
            this.cleanupSocketListeners(socket);
        }
    }
}; 