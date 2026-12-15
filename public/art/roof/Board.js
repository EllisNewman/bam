import { placeSeats } from '../layout.mjs';
import { Seat } from './Badges.js';

export default {
    components: { Seat },
    props: ['room', 'roomId', 'players', 'round', 'river', 'messages', 'notice', 'hint', 'enabled', 'actions', 'joined'],
    emits: ['leave', 'play', 'swap', 'change', 'judge', 'settle'],
    data: () => ({ following: true }),
    computed: {
        seats() { return placeSeats(this.players); },
        opponents() { return this.seats.filter(p => !p.isSelf); },
        self() { return this.seats.find(p => p.isSelf); },
        turn() { return this.players.find(p => p.isCurrentTurn); },
        latest() { return this.messages.at(-1); }
    },
    mounted() { this.follow(); },
    watch: {
        'river.length'() { if (this.following) this.$nextTick(this.follow); },
        latest() { if (this.$refs.log.open) this.$nextTick(this.scrollLog); }
    },
    methods: {
        follow() {
            const box = this.$refs.discards;
            if (box) box.scrollTop = box.scrollHeight;
            this.following = true;
        },
        onScroll({target}) {
            this.following = target.scrollHeight - target.scrollTop - target.clientHeight < 6;
        },
        scrollLog() { this.$refs.log.scrollTop = this.$refs.log.scrollHeight; },
        openLog() { this.$refs.log.showModal(); this.scrollLog(); }
    },
    template: `
    <main class="roof board">
        <header class="roof-bar">
            <button type="button" @click="$emit('leave')">‹ 退出</button>
            <strong>{{ room }}</strong><small>ROOM　{{ roomId }}</small>
            <button class="log-button" @click="openLog">消息 · {{ messages.length }}</button>
        </header>
        <section class="field">
            <slot name="deck"></slot>
            <seat v-for="p in opponents" :player="p" :key="p.seat"></seat>
            <section class="river">
                <div><strong>已出牌　{{ river.length }}</strong>
                    <button v-if="!following" @click="follow">回到最新 ↓</button>
                    <small v-else>按出牌顺序　→</small>
                </div>
                <div ref="discards" @scroll="onScroll" class="discards" lang="ja">
                    <b v-for="(symbol,i) in river" :key="i">{{ symbol }}</b>
                    <span v-if="!river.length">暂无出牌</span>
                </div>
            </section>
            <div role="status" class="round">第 {{ round }} 轮　
                <b>{{ !joined ? '连接已中断' : turn?.isSelf ? '▸ 你的回合' : turn ? turn.name+' 的回合' : '等待同步' }}</b>
            </div>
        </section>
        <footer>
            <section class="rack">
                <div class="info">
                    <seat v-if="self" :player="self"></seat>
                    <button class="notice" :class="notice?.type" @click="openLog" aria-live="polite">
                        {{ notice?.text || '查看对局消息' }}
                    </button>
                    <span>{{ hint }}</span>
                </div>
                <slot></slot>
                <div class="controls">
                    <button @click="$emit('settle')" :disabled="!enabled || !actions.settle">结算</button>
                    <button @click="$emit('judge')" :disabled="!enabled || !actions.judgment">判定</button>
                    <button @click="$emit('swap')" :disabled="!enabled || !actions.swapCards">交换</button>
                    <button @click="$emit('change')" :disabled="!enabled || !actions.changeCard">变牌</button>
                    <button @click="$emit('play')" :disabled="!enabled || !actions.playCard">出牌 ›</button>
                </div>
            </section>
        </footer>
        <dialog ref="log" class="roof-log" aria-label="对局消息" @click.self="$refs.log.close()">
            <div><header><strong>对局消息</strong><button @click="$refs.log.close()">关闭</button></header>
                <p v-for="p in players" :key="p.name">{{ p.name }} · {{ p.isOnline ? '在线' : '离线' }} · {{ p.score }} 分</p>
                <div v-for="m in messages" :class="['message',m.type]" :key="m.id">{{ m.text }}</div>
            </div>
        </dialog>
    </main>`
};
