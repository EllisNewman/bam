// 主页JavaScript逻辑

// 单人游戏
function startSinglePlayer() {
    // 显示开发中提示
    alert('单人游戏模式正在开发中...\n\n目前请选择多人游戏模式体验完整功能！');
}

// 进入房间列表
function goToRooms() {
    window.location.href = '/rooms.html';
}

// 页面加载完成后的初始化
document.addEventListener('DOMContentLoaded', function() {
    // 添加页面动画效果
    animateElements();
    
    // 添加键盘快捷键
    setupKeyboardShortcuts();
});

// 页面元素动画
function animateElements() {
    const gameHeader = document.querySelector('.game-header');
    const gameModes = document.querySelector('.game-modes');
    const rulesSection = document.querySelector('.rules-section');
    
    // 延迟显示动画
    setTimeout(() => {
        gameHeader.style.opacity = '0';
        gameHeader.style.transform = 'translateY(-30px)';
        gameHeader.style.transition = 'all 0.8s ease';
        gameHeader.style.opacity = '1';
        gameHeader.style.transform = 'translateY(0)';
    }, 100);
    
    setTimeout(() => {
        gameModes.style.opacity = '0';
        gameModes.style.transform = 'translateY(30px)';
        gameModes.style.transition = 'all 0.8s ease';
        gameModes.style.opacity = '1';
        gameModes.style.transform = 'translateY(0)';
    }, 300);
    
    setTimeout(() => {
        rulesSection.style.opacity = '0';
        rulesSection.style.transform = 'translateY(30px)';
        rulesSection.style.transition = 'all 0.8s ease';
        rulesSection.style.opacity = '1';
        rulesSection.style.transform = 'translateY(0)';
    }, 500);
}

// 键盘快捷键
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', function(event) {
        // 按下 '1' 键开始单人游戏
        if (event.key === '1') {
            startSinglePlayer();
        }
        // 按下 '2' 键进入多人游戏
        else if (event.key === '2') {
            goToRooms();
        }
        // 按下 Enter 键进入多人游戏（默认选择）
        else if (event.key === 'Enter') {
            goToRooms();
        }
    });
}

// 添加鼠标悬停音效（可选）
function setupSoundEffects() {
    const modeCards = document.querySelectorAll('.mode-card');
    
    modeCards.forEach(card => {
        card.addEventListener('mouseenter', () => {
            // 这里可以添加悬停音效
            // playHoverSound();
        });
        
        card.addEventListener('click', () => {
            // 这里可以添加点击音效
            // playClickSound();
        });
    });
}

// 检查浏览器兼容性
function checkBrowserCompatibility() {
    // 检查是否支持必要的API
    if (!window.fetch) {
        alert('您的浏览器版本过旧，请升级浏览器以获得最佳体验！');
        return false;
    }
    
    if (!window.WebSocket) {
        alert('您的浏览器不支持WebSocket，无法进行多人游戏！');
        return false;
    }
    
    return true;
}

// 页面初始化
window.onload = function() {
    checkBrowserCompatibility();
    setupSoundEffects();
    
    // 添加版本信息
    console.log('ブルアカまーじゃん！ v1.0.0');
    console.log('欢迎来到Blue Archive麻将世界！');
}; 