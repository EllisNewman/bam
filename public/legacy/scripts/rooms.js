// 房间列表页面JavaScript逻辑

let socket;
let currentFilter = 'all';
let roomsData = [];
let selectedRoomId = null;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    initializeSession();
    setupEventListeners();
    setupFilterButtons();
});

// 初始化会话和Socket连接
async function initializeSession() {
    try {
        updateConnectionStatus('connecting');
        socket = await sessionManager.getSocket();
        setupSocketListeners();
        updateConnectionStatus('connected');
        requestRoomsList();
        
        // 显示用户信息
        updateUserInfo();
    } catch (error) {
        console.error('初始化会话失败:', error);
        updateConnectionStatus('disconnected');
        alert('连接服务器失败，请刷新页面重试');
    }
}

// 设置Socket事件监听器
function setupSocketListeners() {
    socket.on('disconnect', () => {
        console.log('与服务器断开连接');
        updateConnectionStatus('disconnected');
    });
    
    socket.on('reconnect', () => {
        console.log('重新连接到服务器');
        updateConnectionStatus('connected');
        requestRoomsList();
    });
    
    socket.on('rooms-list', (rooms) => {
        console.log('收到房间列表:', rooms);
        roomsData = rooms;
        displayRooms(rooms);
    });
    
    socket.on('room-created', (data) => {
        console.log('房间创建成功:', data);
        // 直接进入游戏界面
        window.location.href = `/game.html?roomId=${data.roomId}`;
    });
    
    socket.on('room-joined', (data) => {
        console.log('成功加入房间:', data);
        // 直接进入游戏界面
        window.location.href = `/game.html?roomId=${data.roomId}`;
    });
    
    socket.on('join-failed', (data) => {
        alert(`加入房间失败: ${data.reason}`);
        closeJoinModal();
    });

    socket.on('error', (data) => {
        alert(`错误: ${data.message}`);
    });
}

// 更新用户信息显示
function updateUserInfo() {
    const userInfo = sessionManager.getUserInfo();
    const usernameElement = document.getElementById('current-username');
    if (usernameElement) {
        usernameElement.textContent = userInfo.username || '未设置用户名';
    }
    console.log('当前用户:', userInfo);
    
    // 设置用户名更新回调
    sessionManager.onUsernameUpdated = (newUsername) => {
        if (usernameElement) {
            usernameElement.textContent = newUsername;
        }
        closeUsernameModal();
    };
}

// 设置事件监听器
function setupEventListeners() {
    // 回车键创建房间
    document.getElementById('room-name').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            createRoom();
        }
    });
    
    // 过滤器按钮
    setupFilterButtons();
    
    // 用户名输入框回车键支持
    const usernameInput = document.getElementById('new-username');
    if (usernameInput) {
        usernameInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                updateUsername();
            }
        });
    }
}

// 设置过滤器按钮
function setupFilterButtons() {
    const filterButtons = document.querySelectorAll('.filter-btn');
    
    filterButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            // 移除所有按钮的active类
            filterButtons.forEach(b => b.classList.remove('active'));
            // 添加当前按钮的active类
            this.classList.add('active');
            
            // 更新过滤器
            currentFilter = this.dataset.filter;
            applyFilter();
        });
    });
}

// 请求房间列表
function requestRoomsList() {
    if (socket && socket.connected) {
        socket.emit('get-rooms-list');
    }
}

// 创建房间
async function createRoom() {
    const roomName = document.getElementById('room-name').value.trim();
    const maxPlayers = parseInt(document.getElementById('room-max-players').value);
    
    if (!roomName) {
        alert('请输入房间名称');
        return;
    }
    
    if (roomName.length > 20) {
        alert('房间名称不能超过20个字符');
        return;
    }
    
    try {
        console.log('创建房间:', { roomName, maxPlayers });
        socket.emit('create-room', { name: roomName, maxPlayers: maxPlayers });
        
        // 清空输入框
        document.getElementById('room-name').value = '';
    } catch (error) {
        console.error('创建房间失败:', error);
        alert('创建房间失败，请重试');
    }
}

// 显示房间列表
function displayRooms(rooms) {
    const roomsList = document.getElementById('rooms-list');
    
    if (!rooms || rooms.length === 0) {
        roomsList.innerHTML = '<div class="no-rooms">暂无房间，创建一个新房间开始游戏吧！</div>';
        return;
    }
    
    const roomsHTML = rooms.map(room => `
        <div class="room-card" onclick="showJoinModal('${room.id}', '${room.name}', ${room.players}, ${room.maxPlayers}, '${room.status}')">
            <div class="room-header">
                <div>
                    <div class="room-name">${escapeHtml(room.name)}</div>
                    <div class="room-id">ID: ${room.id}</div>
                </div>
                <div class="room-status ${room.status}">${getStatusText(room.status)}</div>
            </div>
            <div class="room-info">
                <div class="players-count">
                    👥 ${room.players}/${room.maxPlayers}
                </div>
                <div class="room-time">
                    🕒 ${formatTime(room.createdAt)}
                </div>
            </div>
        </div>
    `).join('');
    
    roomsList.innerHTML = roomsHTML;
}

// 应用过滤器
function applyFilter() {
    let filteredRooms = roomsData;
    
    switch (currentFilter) {
        case 'waiting':
            filteredRooms = roomsData.filter(room => room.status === 'waiting');
            break;
        case 'playing':
            filteredRooms = roomsData.filter(room => room.status === 'playing');
            break;
        case 'all':
        default:
            filteredRooms = roomsData;
            break;
    }
    
    displayRooms(filteredRooms);
}

// 显示加入房间弹窗
function showJoinModal(roomId, roomName, players, maxPlayers, status) {
    if (status === 'full') {
        alert('房间已满，无法加入');
        return;
    }
    
    selectedRoomId = roomId;
    const modal = document.getElementById('join-room-modal');
    const info = document.getElementById('join-room-info');
    
    info.innerHTML = `
        <strong>房间名称:</strong> ${escapeHtml(roomName)}<br>
        <strong>房间ID:</strong> ${roomId}<br>
        <strong>玩家数量:</strong> ${players}/${maxPlayers}<br>
        <strong>房间状态:</strong> ${getStatusText(status)}
    `;
    
    modal.style.display = 'flex';
}

// 确认加入房间
function confirmJoinRoom() {
    if (selectedRoomId && socket) {
        console.log('加入房间:', selectedRoomId);
        socket.emit('join-room', { roomId: selectedRoomId });
    }
}

// 关闭加入房间弹窗
function closeJoinModal() {
    document.getElementById('join-room-modal').style.display = 'none';
    selectedRoomId = null;
}

// 返回主页
function goBack() {
    window.location.href = '/';
}

// 刷新房间列表
function refreshRooms() {
    requestRoomsList();
    
    // 显示刷新动画
    const refreshBtn = document.querySelector('.refresh-button');
    refreshBtn.style.transform = 'rotate(360deg)';
    refreshBtn.style.transition = 'transform 0.5s ease';
    
    setTimeout(() => {
        refreshBtn.style.transform = 'rotate(0deg)';
    }, 500);
}

// 更新连接状态
function updateConnectionStatus(status) {
    const indicator = document.getElementById('connection-indicator');
    
    indicator.className = `status-indicator ${status}`;
    
    switch (status) {
        case 'connecting':
            indicator.textContent = '连接中...';
            break;
        case 'connected':
            indicator.textContent = '已连接';
            break;
        case 'disconnected':
            indicator.textContent = '连接断开';
            break;
    }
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

function getStatusText(status) {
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
}

function formatTime(timestamp) {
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
}

// 键盘快捷键
document.addEventListener('keydown', function(event) {
    // ESC键关闭弹窗
    if (event.key === 'Escape') {
        closeJoinModal();
        closeUsernameModal();
    }
    // F5键刷新房间列表
    else if (event.key === 'F5') {
        event.preventDefault();
        refreshRooms();
    }
    // Enter键处理
    else if (event.key === 'Enter') {
        // 如果用户名编辑弹窗打开
        if (document.getElementById('username-modal').style.display === 'flex') {
            updateUsername();
        }
        // 如果加入房间弹窗打开
        else if (selectedRoomId) {
            confirmJoinRoom();
        }
    }
});

// 定期刷新房间列表
setInterval(() => {
    if (socket && socket.connected) {
        requestRoomsList();
    }
}, 10000); // 每10秒刷新一次

// 显示用户名编辑弹窗
function showUsernameModal() {
    const modal = document.getElementById('username-modal');
    const input = document.getElementById('new-username');
    const userInfo = sessionManager.getUserInfo();
    
    input.value = userInfo.username || '';
    modal.style.display = 'flex';
    input.focus();
}

// 关闭用户名编辑弹窗
function closeUsernameModal() {
    document.getElementById('username-modal').style.display = 'none';
}

// 更新用户名
async function updateUsername() {
    const newUsername = document.getElementById('new-username').value.trim();
    
    if (!newUsername) {
        alert('用户名不能为空');
        return;
    }
    
    if (newUsername.length > 20) {
        alert('用户名不能超过20个字符');
        return;
    }
    
    try {
        await sessionManager.updateUsername(newUsername);
        // 成功回调会在sessionManager中处理
    } catch (error) {
        console.error('更新用户名失败:', error);
        alert(error.message || '更新用户名失败，请重试');
    }
} 