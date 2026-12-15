import { browseRooms, enterable } from '../lobby.mjs';
import { seatImage } from './assets.js';

const CreateRoom = {
    props: ['busy', 'returning'],
    emits: ['create'],
    data: () => ({ name:'', capacity:4 }),
    template: `
        <form class="create-room-form" @submit.prevent="$emit('create',{name,maxPlayers:capacity})">
            <label>房间名称
                <input v-model="name" maxlength="20" required placeholder="取个房间名" autocomplete="off">
            </label>
            <fieldset><legend>座位上限</legend>
                <label v-for="n in [2,3,4]" :key="n">
                    <input type="radio" name="capacity" :value="n" v-model="capacity">
                    <span>{{ n }} 人</span>
                </label>
            </fieldset>
            <p>{{ returning ? '新建房间会退出原房间，进行中的手牌将自动结算。' : '可以独自开局，也可以邀请朋友或添加电脑玩家。' }}</p>
            <button class="sun" :disabled="busy || !name.trim()">创建房间</button>
        </form>`
};

export default {
    components: { CreateRoom },
    props: ['rooms','username','status','loading','refreshing','pending','error'],
    emits: ['create','join','back','refresh','rename'],
    data: () => ({
        search:'', filter:'all', roomId:null, nickname:'',
        filters: {all:'全部',open:'可进入',playing:'对局中',full:'已满',finished:'已结束'},
        labels: {waiting:'等待中',playing:'对局中',full:'已满',finished:'已结束'}
    }),
    computed: {
        list() { return browseRooms(this.rooms,this.filter,this.search); },
        selected() { return this.rooms.find(r => r.id === this.roomId); },
        returning() { return this.rooms.some(r => r.canRejoin); },
        busy() { return this.pending || this.status !== 'connected'; },
        statusText() { return {connected:'已连接',connecting:'连接中',disconnected:'已断开'}[this.status]; }
    },
    methods: {
        enterable,
        stamp(id) { return seatImage(id.charCodeAt(0) % 4); },
        created(time) {
            const mins = Math.floor((Date.now() - time)/60000);
            if (mins < 1) return '刚刚创建';
            if (mins < 60) return mins + ' 分钟前';
            if (mins < 1440) return Math.floor(mins/60) + ' 小时前';
            return new Date(time).toLocaleDateString();
        },
        choose(room) {
            this.roomId = room.id;
            this.$refs.join.showModal();
        },
        rename() {
            if (!this.nickname.trim()) return;
            this.$emit('rename',this.nickname.trim());
            this.$refs.rename.close();
        }
    },
    template: `
    <main class="roof lobby">
        <header class="roof-bar">
            <button @click="$emit('back')" :disabled="pending">‹ 主页</button>
            <strong>房间大厅</strong>
            <span class="network" :class="status">{{ statusText }}</span>
            <button class="nick" :disabled="busy" @click="nickname=username; $refs.rename.showModal()" aria-label="编辑昵称">{{ username }} ✎</button>
        </header>
        <div class="lobby-grid">
            <aside class="club-form">
                <div class="club-art"><small>KANA CLUB　/　01</small><h2>开一间活动室</h2></div>
                <create-room :busy="busy" :returning="returning" @create="$emit('create',$event)"></create-room>
            </aside>
            <section class="directory">
                <header><h1>寻找房间 <small>{{ list.length }}</small></h1>
                    <button class="refresh-button" @click="$emit('refresh')" :disabled="busy || refreshing">
                        {{ refreshing ? '刷新中' : '↻ 刷新' }}</button>
                    <button class="sun phone-create" :disabled="busy" @click="$refs.create.showModal()">＋ 建房</button>
                </header>
                <input type="search" v-model="search" aria-label="搜索房间名或 ID" placeholder="搜索房间名或 ID">
                <nav aria-label="筛选房间">
                    <button v-for="(label,key) in filters" :key="key" :aria-pressed="filter===key" @click="filter=key">{{ label }}</button>
                </nav>
                <p v-if="error" role="alert">{{ error }}</p>
                <div class="empty" v-if="loading">正在获取房间…</div>
                <div class="empty" v-else-if="!list.length">
                    <img :src="stamp('t')" alt="">
                    <h2>{{ !rooms.length ? '还没有房间' : '没有符合条件的房间' }}</h2>
                    <button v-if="rooms.length" @click="filter='all'; search=''">清除筛选</button>
                    <p v-else>创建第一间活动室，等朋友来坐。</p>
                </div>
                <button v-for="room in list" :key="room.id" class="room-card"
                    :disabled="busy || !enterable(room)" @click="choose(room)">
                    <img :src="stamp(room.id)" alt="">
                    <span class="room-copy"><strong>{{ room.name }}</strong>
                        <small>ID {{ room.id }}　·　{{ created(room.createdAt) }}</small></span>
                    <span class="occupancy"><b>{{ room.players }} / {{ room.maxPlayers }}</b>
                        <span aria-hidden="true"><i v-for="n in room.maxPlayers" :key="n" :class="{taken:n<=room.players}"></i></span>
                    </span>
                    <span class="phase" :class="room.status">{{ labels[room.status] }}</span>
                    <span class="enter">{{ room.canRejoin ? '返回 ›' : enterable(room) ? '加入 ›' : '—' }}</span>
                </button>
            </section>
        </div>
        <dialog ref="create" @click.self="$refs.create.close()">
            <section><header><h2>开一间活动室</h2><button @click="$refs.create.close()" aria-label="关闭建房">×</button></header>
                <create-room :busy="busy" :returning="returning" @create="$emit('create',$event)"></create-room>
                <p v-if="error" role="alert">{{ error }}</p>
            </section>
        </dialog>
        <dialog ref="join" @click.self="$refs.join.close()">
            <section><header><h2>{{ selected?.canRejoin ? '返回房间' : '加入房间' }}</h2>
                <button @click="$refs.join.close()" aria-label="取消加入">×</button></header>
                <template v-if="selected">
                    <h3>{{ selected.name }}</h3>
                    <p>ID {{ selected.id }}　·　{{ selected.players }}/{{ selected.maxPlayers }} 人　·　{{ labels[selected.status] }}</p>
                    <p v-if="returning && !selected.canRejoin">加入后会退出原房间，进行中的手牌将自动结算。</p>
                </template>
                <p v-if="!enterable(selected)">房间已关闭或无法加入，请重新选择。</p>
                <p v-if="error" role="alert">{{ error }}</p>
                <button class="sun join-btn" :disabled="busy || !enterable(selected)" @click="$emit('join', roomId)">
                    {{ selected?.canRejoin ? '确认返回' : '确认加入' }}
                </button>
            </section>
        </dialog>
        <dialog ref="rename" @click.self="$refs.rename.close()">
            <section><header><h2>编辑昵称</h2><button @click="$refs.rename.close()" aria-label="取消编辑">×</button></header>
                <form @submit.prevent="rename">
                    <input v-model="nickname" aria-label="昵称" maxlength="20" autofocus required>
                    <button class="sun" :disabled="busy || !nickname.trim()">保存昵称</button>
                </form>
            </section>
        </dialog>
    </main>`
};
