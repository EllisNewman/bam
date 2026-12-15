import { ArtBoard, ArtResults, PlayerDetails } from '../art/theme.js';
import { finalGroups } from '../art/layout.mjs';
import { changes } from '../art/catalog.mjs';
import DeckPanel from './DeckPanel.js';
import HandTiles from './HandTiles.js';
export default {
    name: 'Game',
    components: { PlayerDetails, DeckPanel, HandTiles, ArtBoard, ArtResults },
    template: `
        <art-board v-if="gamePhase === 'playing'" :room="roomName" :room-id="roomId"
            :round="currentRound" :river="playedTiles" :players="players" :messages="messages" :notice="notice"
            :joined="joined" :enabled="canAct" :actions="actionStates" :hint="selectionHint"
            @leave="leaveGame" @play="playSelectedCard" @judge="performJudgment"
            @swap="swapSelectedCards" @change="changeSelectedCard" @settle="settleGame">
            <template #deck>
                <deck-panel v-if="$root.gameStore.gameState?.deckSummary"
                    :state="$root.gameStore.gameState"></deck-panel>
            </template>
            <hand-tiles ref="tiles" :hand="myHand" :selected="$root.gameStore.selectedCards"
                :enabled="joined && $root.gameStore.isMyTurn" :busy="busy"
                @toggle="toggleCardSelection" @sort="sortCards"></hand-tiles>
        </art-board>
        <art-results v-else-if="gamePhase === 'finished'" :rows="standings" :host="isRoomHost"
            :joined="joined" @again="playAgain" @leave="backToRooms()"></art-results>
        <div v-else id="game-container">
            <!-- 游戏头部信息 -->
            <div class="game-header">
                <button class="leave-game-btn" @click="leaveGame">退出游戏</button>
                <div class="room-info">
                    <span>{{ roomName || '加载中...' }}</span>
                    <span>ID: {{ roomId }}</span>
                </div>
            </div>

            <div class="game-main">
                <!-- 左侧玩家列表 -->
                <div class="players-sidebar">
                    <h3>玩家列表</h3>
                    <div class="players-list">
                        <div v-if="players.length === 0" class="no-players">暂无玩家</div>
                        <player-details :player="{ ...player, seat }"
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
                                {{ !player.isOnline ? '离线' : player.isReady ? '已准备' : '未准备' }}
                            </div>
                        </player-details>
                    </div>
                    
                </div>

                <!-- 中央区域 -->
                <div class="game-board">
                    <!-- 房间等待状态 -->
                    <div v-if="gamePhase === 'waiting'" class="waiting-room">
                        <div class="waiting-content">
                            <h2>等待游戏开始</h2>
                            <div class="waiting-info">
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
            busy: false,
            notice: null,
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
                const groups = finalGroups(player.finalHand, player.matches);
                return { ...player, rank, groups };
            });
        },

        isReady() {
            const currentUser = this.players.find(p => p.isSelf);
            return currentUser?.isReady || false;
        },
        
        canStartGame() {
            return this.$root.gameStore.canStartGame();
        },
        
        canAct() { return this.joined && this.$root.gameStore.isMyTurn && !this.busy; },
        selectedFace() {
            const selection = this.$root.gameStore.selectedCards;
            return selection.length === 1 ? this.myHand[selection[0]]?.symbol : null;
        },
        selectionHint() {
            if (!this.joined) return '正在重连…';
            if (this.busy) return '同步中…';
            if (!this.canAct) return '等待其他玩家';
            const v = this.selectedFace;
            if (v) return '已选 ' + v + (changes[v] ? ' · 可变为 ' + changes[v] : ' · 不可变牌');
            return this.$root.gameStore.selectedCards.length ? '已选两张 · 可交换' : '拖动排序，或选两张交换';
        },
        actionStates() {
            const states = this.$root.gameStore.getActionButtonStates();
            return { ...states, changeCard: states.changeCard && !!changes[this.selectedFace] };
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
                this.busy = false;
                this.$root.gameStore.updateGameState(newGameState);
            });
            
            // 游戏消息
            socket.on('message', (data) => {
                if (data.type === 'error') {
                    this.busy = false;
                    this.$refs.tiles?.cancel();
                }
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
            this.busy = false;
            this.joined = false;
            this.$root.gameStore.isMyTurn = false;
            const replaced = this.$root.socketManager.sessionReplaced;
            this.addMessage(replaced ? '已在其他窗口登录，本窗口已断开' : '连接中断，60 秒内重连可恢复座位', 'error');
        },

        onReset() {
            this.busy = false;
            this.notice = null;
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
            if (this.canAct) this.$root.gameStore.toggleCardSelection(index);
        },
        
        // 游戏动作
        submit(action, params) {
            if (!this.canAct || this.$refs.tiles?.drag) return;
            try {
                this.gameSocket().emit('game-action', { action, params });
                // A silent reorder invalidates a previous score preview. Keep the history intact.
                if (action === 'sort' || action === 'swap') this.notice = null;
                if (action !== 'judgment') this.busy = true;
                if (action !== 'change' && action !== 'judgment') this.$root.gameStore.clearSelection();
            } catch {
                this.$refs.tiles?.cancel();
                this.addMessage('操作未发送，请检查连接', 'error');
            }
        },
        playSelectedCard() {
            if (this.actionStates.playCard) this.submit('play', { index: this.$root.gameStore.selectedCards[0] + 1 });
        },
        changeSelectedCard() {
            if (this.actionStates.changeCard) this.submit('change', { index: this.$root.gameStore.selectedCards[0] + 1 });
        },
        sortCards(from, to) { this.submit('sort', { from: from + 1, to: to + 1 }); },
        swapSelectedCards() {
            if (this.actionStates.swapCards) this.submit('swap', this.$root.gameStore.selectedCards.map(i => String(i + 1)));
        },
        performJudgment() { this.submit('judgment', { isLog: true }); },
        settleGame() {
            if (confirm('确认锁定当前手牌并结算？你将退出本局后续回合。')) this.submit('settle', {});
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
            this.notice = this.messages.at(-1);
            this.$nextTick(() => {
                // 滚动到底部
                if (this.$refs.messagesContainer) {
                    this.$refs.messagesContainer.scrollTop = this.$refs.messagesContainer.scrollHeight;
                }
            });
        },
        
        setupKeyboardShortcuts() {
            this.keydownHandler = (event) => {
                if (event.repeat || event.isComposing || !this.canAct || this.gamePhase !== 'playing'
                    || document.querySelector('dialog[open]')) return;
                const tiles = this.$refs.tiles;
                if (tiles?.drag) {
                    if (event.key === 'Escape') tiles.cancel();
                    return;
                }
                if (event.key !== 'Escape' && event.target.closest?.('input, select, textarea, button')) return;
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