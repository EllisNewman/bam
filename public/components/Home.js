// 首页组件
export default {
    name: 'Home',
    template: `
        <div class="roof entry">
            <section class="poster">
                <div class="fan" lang="ja"><b>ホ</b><b>シ</b><b>ノ</b></div>
                <small>AFTER SCHOOL　 /　 KANA CLUB</small>
                <h1>天台点名簿</h1>
                <b lang="ja">ブルアカまーじゃん！</b>
                <p>整理片假名，拼出学生的名字。</p>
                <button @click="goToRooms">进入大厅　→</button>
                <button @click="$refs.rules.showModal()">玩法说明</button>
                <div><button class="rename" @click="showUsernameModal">{{ username || '游客' }} · 编辑昵称</button></div>
            </section>
            <dialog ref="rules" class="roof-log" aria-label="玩法说明">
                <header><strong>玩法说明</strong><button @click="$refs.rules.close()">关闭</button></header>
                <p>进入大厅建房，可以独自开始、添加电脑玩家或等待朋友准备。</p>
                <p>拖动插入，选两张交换。选一张变牌或出牌，出牌结束回合。轮到你且不足 11 张时自动摸牌。</p>
                <p>从左向右优先取最长姓名。2、3、4 字分别得 30、50、90 分。同校两组加 20，每多一组再加 10。</p>
                <p>手牌上方头像提示当前组合。判定可预览得分，结算会锁定手牌。全员结算或牌堆耗尽时按总分排名。</p>
            </dialog>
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
        
        goToRooms() {
            this.$root.currentView = 'Rooms';
            // 更新URL而不刷新页面
            history.pushState(null, '', '/rooms');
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
                
                if (event.isComposing || event.repeat || this.$refs.rules.open || event.target.closest?.('button')) return;
                switch (event.key) {
                    case '1':
                        this.$refs.rules.showModal();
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