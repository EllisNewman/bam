// 游戏状态管理
export function createGameStore() {
    return {
        // 房间信息
        roomId: null,
        roomName: '',
        roomStatus: 'waiting', // waiting, ready, playing, finished
        isRoomHost: false,
        
        // 玩家信息
        players: [],
        currentPlayer: null,
        isMyTurn: false,
        
        // 游戏状态
        gameState: null,
        gamePhase: 'waiting', // waiting, ready, playing, finished
        currentRound: 1,
        deckCount: 0,
        
        // 手牌相关
        myHand: [],
        selectedCards: [],
        myScore: 0,
        
        // 游戏消息
        messages: [],
        
        // 连接状态
        isConnected: false,
        
        // 更新房间信息
        updateRoomInfo(roomInfo) {
            this.roomId = roomInfo.id || roomInfo.roomId;
            this.roomName = roomInfo.name || roomInfo.roomName || '';
            this.roomStatus = roomInfo.status || 'waiting';
            this.isRoomHost = roomInfo.isHost || false;
            if (Array.isArray(roomInfo.players)) this.updatePlayers(roomInfo.players);
        },
        
        // 更新玩家列表
        updatePlayers(players) {
            this.players = players || [];
            // 查找当前玩家
            const currentUser = this.players.find(p => p.isSelf);
            if (currentUser) {
                this.currentPlayer = currentUser;
                this.isMyTurn = currentUser.isCurrentTurn || false;
                this.myScore = currentUser.score || 0;
            }
        },
        
        // 更新游戏状态
        updateGameState(newGameState) {
            this.gameState = newGameState;
            this.gamePhase = newGameState.phase || 'waiting';
            this.currentRound = newGameState.round || 1;
            this.deckCount = newGameState.deckCount || 0;
            
            // 更新手牌
            if (newGameState.currentPlayer) {
                this.myHand = newGameState.currentPlayer.hand || [];
                this.myScore = newGameState.currentPlayer.score || 0;
            }
        },
        
        // 切换卡片选中状态
        toggleCardSelection(index) {
            const selectedIndex = this.selectedCards.indexOf(index);
            
            if (selectedIndex > -1) {
                this.selectedCards.splice(selectedIndex, 1);
            } else {
                if (this.selectedCards.length >= 2) this.clearSelection();
                this.selectedCards.push(index);
            }
        },
        
        // 清除选中卡片
        clearSelection() {
            this.selectedCards = [];
        },
        
        // 添加消息
        addMessage(text, type = 'info') {
            this.messages.push({
                id: Date.now() + Math.random(),
                text,
                type,
                timestamp: new Date()
            });
            
            // 限制消息数量
            if (this.messages.length > 50) {
                this.messages.shift();
            }
        },
        
        // 更新连接状态
        updateConnectionStatus(isConnected) {
            this.isConnected = isConnected;
        },
        
        // 检查是否可以开始游戏
        canStartGame() {
            return this.isRoomHost && 
                   this.roomStatus === 'waiting' && 
                   this.players.length >= 2 &&
                   this.players.every(p => p.isReady && p.isOnline);
        },
        
        // 检查操作按钮状态
        getActionButtonStates() {
            const isMyTurn = this.isMyTurn;
            const hasSelectedCards = this.selectedCards.length > 0;
            const hasOneCard = this.selectedCards.length === 1;
            const hasTwoCards = this.selectedCards.length === 2;
            
            return {
                playCard: isMyTurn && hasOneCard,
                changeCard: isMyTurn && hasOneCard,
                swapCards: isMyTurn && hasTwoCards,
                judgment: isMyTurn,
                settle: isMyTurn,
                startGame: this.canStartGame()
            };
        },
        
        // 重置游戏状态
        resetGameState() {
            this.gameState = null;
            this.gamePhase = 'waiting';
            this.currentRound = 1;
            this.deckCount = 0;
            this.myHand = [];
            this.selectedCards = [];
            this.myScore = 0;
            this.messages = [];
        },
        
        // 离开房间时清理状态
        leaveRoom() {
            this.roomId = null;
            this.roomName = '';
            this.roomStatus = 'waiting';
            this.isRoomHost = false;
            this.players = [];
            this.currentPlayer = null;
            this.isMyTurn = false;
            this.resetGameState();
        }
    };
} 