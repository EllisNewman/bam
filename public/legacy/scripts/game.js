// 游戏界面JavaScript逻辑

let socket;
let gameState = null;
let selectedCards = [];
let currentRoomId = null;
let currentPlayer = null;
let allPlayers = [];

// 从URL获取房间ID
function getRoomIdFromUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('roomId');
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    currentRoomId = getRoomIdFromUrl();
    
    if (!currentRoomId) {
        alert('无效的房间ID');
        window.location.href = '/rooms.html';
        return;
    }

    initializeSession();
});

// 初始化会话和Socket连接
async function initializeSession() {
    try {
        socket = await sessionManager.getSocket();
        initializeSocket();
        setupEventListeners();
        updateRoomInfo();
    } catch (error) {
        console.error('初始化会话失败:', error);
        alert('连接服务器失败，请刷新页面重试');
    }
}

// 初始化Socket连接
function initializeSocket() {
    
    socket.emit('join-game', { roomId: currentRoomId });
    
    socket.on('disconnect', () => {
        console.log('与服务器断开连接');
        addMessage('与服务器断开连接', 'error');
    });
    
    socket.on('joined-game', (data) => {
        console.log('成功加入游戏:', data);
        addMessage('成功加入游戏', 'success');
    });
    
    socket.on('join-failed', (data) => {
        alert(`加入游戏失败: ${data.reason}`);
        window.location.href = '/rooms.html';
    });
    
    socket.on('game-state-update', (newGameState) => {
        console.log('游戏状态更新:', newGameState);
        updateGameState(newGameState);
    });
    
    socket.on('players-update', (players) => {
        console.log('玩家列表更新:', players);
        updatePlayersList(players);
    });
    
    socket.on('message', (data) => {
        addMessage(data.text, data.type);
    });
    
    socket.on('game-over', (result) => {
        console.log('游戏结束:', result);
        showGameResult(result);
    });
    
    socket.on('room-info', (roomInfo) => {
        console.log('房间信息:', roomInfo);
        updateRoomInfo(roomInfo);
    });
}

// 设置事件监听器
function setupEventListeners() {
    // 游戏操作按钮
    document.getElementById('play-card').addEventListener('click', playSelectedCard);
    document.getElementById('change-card').addEventListener('click', changeSelectedCard);
    document.getElementById('swap-cards').addEventListener('click', swapSelectedCards);
    document.getElementById('judgment').addEventListener('click', performJudgment);
    document.getElementById('settle').addEventListener('click', settleGame);
    document.getElementById('start-game').addEventListener('click', startGame);
    
    // 键盘快捷键
    setupKeyboardShortcuts();
}

// 更新房间信息
function updateRoomInfo(roomInfo = null) {
    if (roomInfo) {
        document.getElementById('room-name').textContent = roomInfo.name || '未知房间';
        document.getElementById('room-id').textContent = `ID: ${currentRoomId}`;
    } else {
        document.getElementById('room-name').textContent = '加载中...';
        document.getElementById('room-id').textContent = `ID: ${currentRoomId}`;
    }
}

// 更新游戏状态
function updateGameState(newGameState) {
    gameState = newGameState;
    
    // 更新基本游戏信息
    document.getElementById('current-round').textContent = `回合：${gameState.round || 1}`;
    document.getElementById('deck-count').textContent = `牌堆：${gameState.deckCount || 0}张`;
    
    // 更新当前玩家信息
    if (gameState.currentPlayer) {
        currentPlayer = gameState.currentPlayer;
        document.getElementById('my-score').textContent = `我的得分：${currentPlayer.score || 0}`;
        document.getElementById('my-hand-count').textContent = `手牌：${currentPlayer.hand?.length || 0}张`;
        
        // 更新手牌显示
        updateHandCards(currentPlayer.hand || []);
    }
    
    // 更新游戏阶段信息
    updateGamePhase();
    
    // 更新按钮状态
    updateActionButtons();
}

// 更新玩家列表
function updatePlayersList(players) {
    allPlayers = players || [];
    const playersList = document.getElementById('players-list');
    
    if (!allPlayers.length) {
        playersList.innerHTML = '<div class="no-players">暂无玩家</div>';
        return;
    }
    
    const playersHTML = allPlayers.map((player, index) => `
        <div class="player-card ${player.isCurrentTurn ? 'current-turn' : ''} ${player.isSelf ? 'self' : ''}">
            <div class="player-name">${escapeHtml(player.name)}</div>
            <div class="player-status">${player.isOnline ? '在线' : '离线'}</div>
            <div class="player-stats">
                <span>得分: ${player.score || 0}</span>
                <span>手牌: ${player.handCount || 0}</span>
            </div>
        </div>
    `).join('');
    
    playersList.innerHTML = playersHTML;
}

// 更新游戏阶段
function updateGamePhase() {
    const phaseElement = document.getElementById('game-phase');
    const turnElement = document.getElementById('current-player-turn');
    
    if (gameState?.isFinished) {
        phaseElement.textContent = '游戏结束';
        turnElement.textContent = '游戏已结束';
    } else if (gameState?.currentPlayer) {
        phaseElement.textContent = '游戏进行中';
        
        // 找到当前回合的玩家
        const currentTurnPlayer = allPlayers.find(p => p.isCurrentTurn);
        if (currentTurnPlayer) {
            turnElement.textContent = `${currentTurnPlayer.name}的回合`;
        } else {
            turnElement.textContent = '等待开始...';
        }
    } else {
        phaseElement.textContent = '准备阶段';
        turnElement.textContent = '等待游戏开始...';
    }
}

// 更新手牌显示
function updateHandCards(hand) {
    const handCardsContainer = document.getElementById('hand-cards');
    
    if (!hand || hand.length === 0) {
        handCardsContainer.innerHTML = '<div class="no-cards">暂无手牌</div>';
        return;
    }
    
    const cardsHTML = hand.map((card, index) => `
        <div class="card" data-index="${index}" onclick="toggleCardSelection(${index})">
            <span class="card-index">${index + 1}</span>
            ${escapeHtml(card.symbol)}
        </div>
    `).join('');
    
    handCardsContainer.innerHTML = cardsHTML;
    
    // 恢复选中状态
    selectedCards.forEach(index => {
        const cardElement = handCardsContainer.querySelector(`[data-index="${index}"]`);
        if (cardElement) {
            cardElement.classList.add('selected');
        }
    });
}

// 切换卡片选中状态
function toggleCardSelection(index) {
    const cardElement = document.querySelector(`[data-index="${index}"]`);
    if (!cardElement) return;
    
    const selectedIndex = selectedCards.indexOf(index);
    
    if (selectedIndex > -1) {
        // 取消选中
        selectedCards.splice(selectedIndex, 1);
        cardElement.classList.remove('selected');
    } else {
        // 选中
        selectedCards.push(index);
        cardElement.classList.add('selected');
    }
    
    // 更新按钮状态
    updateActionButtons();
}

// 更新操作按钮状态
function updateActionButtons() {
    const isMyTurn = currentPlayer && allPlayers.find(p => p.isSelf && p.isCurrentTurn);
    const hasSelectedCards = selectedCards.length > 0;
    const hasOneCard = selectedCards.length === 1;
    const hasTwoCards = selectedCards.length === 2;
    
    // 出牌按钮
    document.getElementById('play-card').disabled = !isMyTurn || !hasOneCard;
    
    // 变牌按钮
    document.getElementById('change-card').disabled = !isMyTurn || !hasOneCard;
    
    // 交换按钮
    document.getElementById('swap-cards').disabled = !isMyTurn || !hasTwoCards;
    
    // 判定和结算按钮 - 任何时候都可以使用
    document.getElementById('judgment').disabled = false;
    document.getElementById('settle').disabled = false;
    
    // 开始游戏按钮
    const startButton = document.getElementById('start-game');
    if (gameState?.canStart && !gameState?.isStarted) {
        startButton.style.display = 'inline-block';
        startButton.disabled = false;
    } else {
        startButton.style.display = 'none';
    }
}

// 游戏操作函数
function playSelectedCard() {
    if (selectedCards.length !== 1) {
        alert('请选择一张卡片出牌');
        return;
    }
    
    const cardIndex = selectedCards[0];
    socket.emit('game-action', {
        action: 'play',
        params: { index: cardIndex + 1 } // 服务器端索引从1开始
    });
    
    // 清除选中状态
    clearSelection();
}

function changeSelectedCard() {
    if (selectedCards.length !== 1) {
        alert('请选择一张卡片变换');
        return;
    }
    
    const cardIndex = selectedCards[0];
    socket.emit('game-action', {
        action: 'change',
        params: { index: cardIndex + 1 }
    });
    
    clearSelection();
}

function swapSelectedCards() {
    if (selectedCards.length !== 2) {
        alert('请选择两张卡片交换');
        return;
    }
    
    const [index1, index2] = selectedCards.sort((a, b) => a - b);
    socket.emit('game-action', {
        action: 'swap',
        params: [String(index1 + 1), String(index2 + 1)]
    });
    
    clearSelection();
}

function performJudgment() {
    socket.emit('game-action', {
        action: 'judgment',
        params: { isLog: true }
    });
}

function settleGame() {
    if (confirm('确定要结算游戏吗？结算后将结束当前回合。')) {
        socket.emit('game-action', {
            action: 'settle',
            params: {}
        });
    }
}

function startGame() {
    socket.emit('game-action', {
        action: 'start',
        params: {}
    });
}

// 清除卡片选中状态
function clearSelection() {
    selectedCards.forEach(index => {
        const cardElement = document.querySelector(`[data-index="${index}"]`);
        if (cardElement) {
            cardElement.classList.remove('selected');
        }
    });
    selectedCards = [];
    updateActionButtons();
}

// 添加消息
function addMessage(text, type = 'info') {
    const messagesContainer = document.getElementById('messages');
    const messageElement = document.createElement('div');
    messageElement.className = `message ${type}`;
    messageElement.textContent = text;
    
    messagesContainer.appendChild(messageElement);
    
    // 滚动到底部
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // 限制消息数量
    const messages = messagesContainer.querySelectorAll('.message');
    if (messages.length > 50) {
        messages[0].remove();
    }
}

// 显示游戏结果
function showGameResult(result) {
    const modal = document.getElementById('game-result-modal');
    const scoresContainer = document.getElementById('final-scores');
    
    let scoresHTML = '';
    if (result.players && result.players.length > 0) {
        scoresHTML = result.players.map((player, index) => `
            <div class="score-item ${player.isWinner ? 'winner' : ''}">
                <span>${escapeHtml(player.name)}</span>
                <span>${player.score}分</span>
            </div>
        `).join('');
    } else if (result.winner) {
        scoresHTML = `
            <div class="score-item winner">
                <span>${escapeHtml(result.winner)}</span>
                <span>${result.score}分</span>
            </div>
        `;
    }
    
    scoresContainer.innerHTML = scoresHTML;
    modal.style.display = 'flex';
}

// 游戏结果操作
function playAgain() {
    // 重新加载当前房间
    window.location.reload();
}

function backToRooms() {
    window.location.href = '/rooms.html';
}

function leaveGame() {
    if (confirm('确定要退出游戏吗？')) {
        window.location.href = '/rooms.html';
    }
}

// 键盘快捷键
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', function(event) {
        // 数字键选择卡片
        if (event.key >= '1' && event.key <= '9') {
            const index = parseInt(event.key) - 1;
            if (currentPlayer?.hand && index < currentPlayer.hand.length) {
                toggleCardSelection(index);
            }
        }
        // P键出牌
        else if (event.key.toLowerCase() === 'p') {
            event.preventDefault();
            playSelectedCard();
        }
        // C键变牌
        else if (event.key.toLowerCase() === 'c') {
            event.preventDefault();
            changeSelectedCard();
        }
        // S键交换
        else if (event.key.toLowerCase() === 's') {
            event.preventDefault();
            swapSelectedCards();
        }
        // J键判定
        else if (event.key.toLowerCase() === 'j') {
            event.preventDefault();
            performJudgment();
        }
        // Enter键结算
        else if (event.key === 'Enter') {
            event.preventDefault();
            settleGame();
        }
        // ESC键清除选择
        else if (event.key === 'Escape') {
            clearSelection();
        }
        // Space键清除选择
        else if (event.key === ' ') {
            event.preventDefault();
            clearSelection();
        }
    });
}

// 工具函数
function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// 页面卸载时清理
window.addEventListener('beforeunload', function() {
    if (socket && socket.connected) {
        socket.disconnect();
    }
});

// 定期心跳检测
setInterval(() => {
    if (socket && socket.connected) {
        socket.emit('ping');
    }
}, 30000); // 每30秒发送一次心跳

// 页面可见性变化处理
document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible' && socket && !socket.connected) {
        // 页面重新可见时尝试重连
        setTimeout(() => {
            if (!socket.connected) {
                window.location.reload();
            }
        }, 1000);
    }
});

console.log('游戏界面已加载');
console.log('键盘快捷键:');
console.log('1-9: 选择卡片');
console.log('P: 出牌');
console.log('C: 变牌');
console.log('S: 交换');
console.log('J: 判定');
console.log('Enter: 结算');
console.log('ESC/Space: 清除选择'); 