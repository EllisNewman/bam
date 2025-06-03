// 首页组件
export default {
    name: 'Home',
    template: `
        <div class="main-container">
            <!-- 用户信息区域 -->
            <div class="user-section">
                <div class="user-info">
                    <span>欢迎，</span>
                    <span class="username">{{ username || '游客' }}</span>
                    <button class="edit-btn" @click="showUsernameModal">✏️</button>
                </div>
            </div>

            <!-- 游戏标题 -->
            <div class="game-header">
                <h1 class="game-title">ブルアカまーじゃん！</h1>
                <p class="game-subtitle">使用片假名麻将牌，拼出《蓝色档案》学生姓名的策略游戏</p>
            </div>

            <!-- 游戏模式选择 -->
            <div class="game-modes">
                <div class="mode-card single-player" @click="startSinglePlayer">
                    <div class="mode-icon">🎮</div>
                    <h3>单人游戏</h3>
                    <p>与AI对战，练习游戏技巧</p>
                    <button class="mode-button">开始游戏</button>
                </div>

                <div class="mode-card multiplayer" @click="goToRooms">
                    <div class="mode-icon">👥</div>
                    <h3>多人游戏</h3>
                    <p>与其他玩家在线对战</p>
                    <button class="mode-button">进入房间</button>
                </div>
            </div>

            <!-- 游戏规则说明 -->
            <div class="rules-section">
                <h3>游戏规则</h3>
                <div class="rules-content">
                    <div class="rule-item">
                        <span class="rule-number">1</span>
                        <span class="rule-text">使用片假名牌组成学生姓名</span>
                    </div>
                    <div class="rule-item">
                        <span class="rule-number">2</span>
                        <span class="rule-text">可以变换浊音/半浊音（如：カ→ガ→ガ）</span>
                    </div>
                    <div class="rule-item">
                        <span class="rule-number">3</span>
                        <span class="rule-text">同学校学生组合可获得额外分数</span>
                    </div>
                    <div class="rule-item">
                        <span class="rule-number">4</span>
                        <span class="rule-text">名字越长得分越高</span>
                    </div>
                </div>
            </div>

            <!-- 页脚信息 -->
            <div class="footer">
                <p>基于《ブルーアーカイブ》角色的原创游戏</p>
            </div>

            <!-- 编辑用户名弹窗 -->
            <div v-if="showModal" class="modal" style="display: flex;">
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
                        <button @click="updateUsername" class="confirm-btn">确认</button>
                        <button @click="closeUsernameModal" class="cancel-btn">取消</button>
                    </div>
                </div>
            </div>
        </div>
    `,
    data() {
        return {
            showModal: false,
            newUsername: '',
            keydownHandler: null  // 存储键盘事件处理器引用
        };
    },
    computed: {
        username() {
            return this.$root.authStore.username;
        }
    },
    mounted() {
        this.animateElements();
        this.setupKeyboardShortcuts();
    },
    beforeUnmount() {
        // Vue 3中使用beforeUnmount替代$once('hook:beforeDestroy')
        if (this.keydownHandler) {
            document.removeEventListener('keydown', this.keydownHandler);
        }
    },
    methods: {
        showUsernameModal() {
            this.newUsername = this.username || '';
            this.showModal = true;
            this.$nextTick(() => {
                const input = this.$el.querySelector('input');
                if (input) input.focus();
            });
        },
        
        closeUsernameModal() {
            this.showModal = false;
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
        
        startSinglePlayer() {
            alert('单人游戏模式正在开发中...\\n\\n目前请选择多人游戏模式体验完整功能！');
        },
        
        goToRooms() {
            this.$root.currentView = 'Rooms';
            // 更新URL而不刷新页面
            history.pushState(null, '', '/rooms');
        },
        
        animateElements() {
            // 页面动画效果
            const elements = [
                { selector: '.user-section', delay: 50, translateY: -20 },
                { selector: '.game-header', delay: 100, translateY: -30 },
                { selector: '.game-modes', delay: 300, translateY: 30 },
                { selector: '.rules-section', delay: 500, translateY: 30 }
            ];
            
            elements.forEach(({ selector, delay, translateY }) => {
                setTimeout(() => {
                    const element = this.$el.querySelector(selector);
                    if (element) {
                        element.style.opacity = '0';
                        element.style.transform = 'translateY(' + translateY + 'px)';
                        element.style.transition = 'all 0.8s ease';
                        
                        setTimeout(() => {
                            element.style.opacity = '1';
                            element.style.transform = 'translateY(0)';
                        }, 50);
                    }
                }, delay);
            });
        },
        
        setupKeyboardShortcuts() {
            // 创建键盘事件处理器
            this.keydownHandler = (event) => {
                // 如果弹窗打开，只处理ESC键
                if (this.showModal) {
                    if (event.key === 'Escape') {
                        this.closeUsernameModal();
                    }
                    return;
                }
                
                // 全局快捷键
                switch (event.key) {
                    case '1':
                        this.startSinglePlayer();
                        break;
                    case '2':
                    case 'Enter':
                        this.goToRooms();
                        break;
                }
            };
            
            // 添加事件监听器
            document.addEventListener('keydown', this.keydownHandler);
        }
    }
}; 