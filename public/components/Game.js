import DeckPanel from './DeckPanel.js';
import HandTiles from './HandTiles.js';
export default {
    name: 'Game',
    components: { DeckPanel, HandTiles },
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
                            v-for="(player, seat) in players"
                            :key="seat"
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
                                <small v-if="player.botId">Lv.{{ player.difficulty }}</small>
                                <span v-if="player.isHost" class="host-badge">房主</span>
                            </div>
                            <div class="player-status">
                                <span v-if="gamePhase === 'waiting'">
                                    {{ !player.isOnline ? '离线' : player.isReady ? '已准备' : '未准备' }}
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
                            
                            <section v-if="isRoomHost" class="bot-settings">
                                <div class="bot-row">
                                    <strong>电脑玩家</strong>
                                    <button class="bot-add" :disabled="players.length >= maxPlayers || !joined"
                                        @click="configureBot('add', null, 3)">＋ 添加 Bot</button>
                                </div>
                                <div class="bot-row" v-for="bot in bots" :key="bot.botId">
                                    <span>{{ bot.name }}</span>
                                    <select :aria-label="bot.name + ' 难度'" :value="bot.difficulty"
                                        @change="configureBot('update', bot.botId, Number($event.target.value))">
                                        <option v-for="(label, i) in levels" :key="label" :value="i+1">
                                            {{ i+1 }} · {{ label }}
                                        </option>
                                    </select>
                                    <button class="bot-remove" :aria-label="'移除 ' + bot.name"
                                        @click="configureBot('remove', bot.botId)">移除</button>
                                </div>
                            </section>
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
                            <div v-if="isRoomHost && !isSinglePlayer" class="host-controls">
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
                                <div class="discard-history">{{ playedTiles.join(' ') || '暂无出牌' }}</div>
                            </div>
                            <deck-panel v-if="$root.gameStore.gameState?.deckSummary"
                                :state="$root.gameStore.gameState"></deck-panel>
                            <div v-else class="card-area">牌堆 · 剩余 {{ deckCount }} 张</div>
                        </div>

                        <!-- 手牌区域 -->
                        <hand-tiles ref="tiles" :hand="myHand" :selected="$root.gameStore.selectedCards"
                            :enabled="joined && $root.gameStore.isMyTurn"
                            @toggle="toggleCardSelection" @sort="sortCards"></hand-tiles>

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
                            <p class="result-note">按得分从高到低排列 · 绿色框标出计分姓名</p>
                            <div class="final-scores">
                                <article v-for="player in standings" :key="player.seat"
                                    class="score-item" :class="{ winner: player.isWinner }">
                                    <header class="result-header">
                                        <span class="result-rank">第 {{ player.rank }} 名</span>
                                        <strong>{{ player.name }}{{ player.isSelf ? '（你）' : '' }}</strong>
                                        <span v-if="player.isWinner" class="result-badge">获胜</span>
                                        <span class="result-score">{{ player.score }} 分</span>
                                    </header>
                                    <div class="result-hand" aria-label="最终手牌">
                                        <span v-for="group in player.groups" :key="group.start"
                                            class="result-group" :class="{ matched: group.name }"
                                            :title="group.name">
                                            <span class="result-tile" v-for="(symbol, i) in group.tiles" :key="i">{{ symbol }}</span>
                                        </span>
                                    </div>
                                    <p class="result-names">{{ player.matches?.length
                                        ? '计分姓名：' + player.matches.map(m => m.name).join('、')
                                        : '未组成计分姓名' }}</p>
                                </article>
                            </div>
                            <div class="finish-actions">
                                <button v-if="isRoomHost" @click="playAgain" class="play-again-btn">再来一局</button>
                                <button @click="backToRooms" class="back-rooms-btn">返回房间列表</button>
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
        </div>
    `,
    data() {
        return {
            joined: false,
            levels: ['入门', '简单', '普通', '困难', '专家'],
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
        playedTiles() { return this.$root.gameStore.gameState?.playedTiles ?? []; },
        myHand() { return this.$root.gameStore.myHand; },
        myScore() { return this.$root.gameStore.myScore; },
        messages() { return this.$root.gameStore.messages; },
        
        // 计算属性
        standings() {
            const rows = this.players.map((player, seat) => ({ ...player, seat }));
            rows.sort((a, b) => b.score - a.score || a.seat - b.seat);
            let rank = 0;
            return rows.map((player, index) => {
                if (!index || player.score !== rows[index - 1].score) rank = index + 1;
                const hand = player.finalHand ?? [];
                const groups = [];
                for (let start = 0; start < hand.length;) {
                    const match = player.matches?.find(m => m.startIndex === start);
                    const end = match ? match.endIndex + 1 : start + 1;
                    groups.push({ start, name: match?.name, tiles: hand.slice(start, end) });
                    start = end;
                }
                return { ...player, rank, groups };
            });
        },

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
        
        bots() { return this.players.filter(p => p.botId); },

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
        this.$root.gameStore.leaveRoom();
        this.$root.gameStore.roomId = roomId;
        
        await this.initializeSocket(roomId);
        this.setupKeyboardShortcuts();
    },
    beforeUnmount() {
        if (this.roomId) this.exitRoom();
        this.cleanup();
    },
    methods: {
        async initializeSocket(roomId) {
            try {
                const socket = await this.$root.socketManager.getSocket();
                if (this.roomId !== roomId) return;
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
            
            this.onAuthenticated = () => {
                if (!this.roomId) return;
                this.$root.gameStore.clearSelection();
                socket.emit('join-game', { roomId: this.roomId });
            };
            socket.on('authenticated', this.onAuthenticated);
            socket.on('disconnect', this.onDisconnect);
            socket.on('game-reset', this.onReset);

            // 只监听游戏相关的事件
            // 成功加入游戏
            socket.on('joined-game', (data) => {
                this.joined = true;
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
                this.backToRooms(false);
            });
            
            // 房间信息更新
            socket.on('room-info', (roomInfo) => {
                this.maxPlayers = roomInfo.maxPlayers;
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
                if (data.type === 'error') this.$refs.tiles?.cancel();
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
            
            if (socket) {
                if (this.onAuthenticated) socket.off('authenticated', this.onAuthenticated);
                socket.off('disconnect', this.onDisconnect);
                socket.off('game-reset', this.onReset);
            }
        },

        onDisconnect() {
            this.joined = false;
            this.$root.gameStore.isMyTurn = false;
            const replaced = this.$root.socketManager.sessionReplaced;
            this.addMessage(replaced ? '已在其他窗口登录，本窗口已断开' : '连接中断，60 秒内重连可恢复座位', 'error');
        },

        onReset() {
            this.$root.gameStore.resetGameState();
        },

        gameSocket() {
            const socket = this.$root.socketManager.socket;
            if (!this.joined || !socket?.connected) throw new Error('尚未恢复房间连接');
            return socket;
        },

        // 游戏操作方法
        configureBot(operation, botId, difficulty) {
            if (this.joined) this.gameSocket().emit('configure-bot', { operation, botId, difficulty });
        },

        async toggleReady() {
            try {
                const socket = this.gameSocket();
                socket.emit('player-ready', { ready: !this.isReady });
            } catch (error) {
                console.error('切换准备状态失败:', error);
                this.addMessage('操作失败，请重试', 'error');
            }
        },
        
        async startGame() {
            try {
                const socket = this.gameSocket();
                socket.emit('start-game');
                this.addMessage('正在开始游戏...', 'info');
            } catch (error) {
                console.error('开始游戏失败:', error);
                this.addMessage('开始游戏失败，请重试', 'error');
            }
        },
        
        async startSinglePlayerGame() {
            try {
                const socket = this.gameSocket();
                socket.emit('start-single-player');
                this.addMessage('正在开始单人游戏...', 'info');
            } catch (error) {
                console.error('开始单人游戏失败:', error);
                this.addMessage('开始游戏失败，请重试', 'error');
            }
        },
        
        // 卡片操作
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
                const socket = this.gameSocket();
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
                const socket = this.gameSocket();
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
        
        sortCards(from, to) {
            try {
                this.gameSocket().emit('game-action', {
                    action: 'sort',
                    params: { from: from + 1, to: to + 1 }
                });
                this.$root.gameStore.clearSelection();
            } catch {
                this.$refs.tiles?.cancel();
                this.addMessage('移动失败，请重试', 'error');
            }
        },

        async swapSelectedCards() {
            const selectedCards = this.$root.gameStore.selectedCards;
            if (selectedCards.length !== 2) {
                alert('请选择两张卡片交换');
                return;
            }
            
            this.swapCards(...selectedCards);
        },

        swapCards(index1, index2) {
            try {
                const socket = this.gameSocket();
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
                const socket = this.gameSocket();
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
                    const socket = this.gameSocket();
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
            if (confirm(this.gamePhase === 'playing' ? '退出后将按当前手牌结算，确定退出吗？' : '确定要退出房间吗？')) {
                this.backToRooms();
            }
        },
        
        playAgain() {
            if (this.joined) this.gameSocket().emit('restart-game');
        },
        
        exitRoom(leave = true) {
            const socket = this.$root.socketManager.socket;
            if (leave && socket?.connected) socket.emit('leave-room');
            this.$root.gameStore.leaveRoom();
        },

        backToRooms(leave = true) {
            this.exitRoom(leave);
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
                if (document.querySelector('.deck-dialog[open]')) return;
                const tiles = this.$refs.tiles;
                if (tiles?.drag) {
                    if (event.key === 'Escape') tiles.cancel();
                    return;
                }
                if (event.target.closest?.('input, select, textarea, .deck-pile')) return;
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