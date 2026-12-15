import { seatImage } from './assets.js';

// Keep the trigger in its original layout. The dialog reads live public fields only.
export default {
    inheritAttrs: false,
    props: ['player'],
    methods: { seatImage },
    computed: {
        discards() { return this.player.discards ?? []; },
        role() { return this.player.isHost ? '房主' : this.player.botId ? '电脑玩家' : '玩家'; },
        difficulty() { return ['','入门','简单','普通','困难','专家'][this.player.difficulty]; }
    },
    template: `
        <button type="button" class="seat-trigger" v-bind="$attrs" aria-haspopup="dialog"
            :aria-label="'查看玩家详情：' + player.name" @click="$refs.detail.showModal()">
            <slot></slot>
        </button>
        <dialog ref="detail" class="seat-detail" aria-label="玩家详情" @click.self="$refs.detail.close()">
            <section>
                <header>
                    <img :src="seatImage(player.seat)" alt="">
                    <div><small>{{ role }}{{ player.isSelf ? ' · 本人' : '' }}</small>
                        <h2>{{ player.name }}</h2>
                    </div>
                    <button type="button" aria-label="关闭玩家详情" autofocus @click="$refs.detail.close()">×</button>
                </header>
                <div class="presence">
                    <b :class="{online:player.isOnline}">{{ player.isOnline ? '在线' : '离线' }}</b>
                    <b v-if="player.isSettled">已结算</b>
                    <b v-else-if="player.isCurrentTurn">当前回合</b>
                    <span v-if="player.botId">Bot · Lv.{{ player.difficulty }} {{ difficulty }}</span>
                </div>
                <dl>
                    <div><dt>公开得分</dt><dd>{{ player.score }} 分</dd></div>
                    <div><dt>手牌数量</dt><dd>{{ player.handCount }} 张</dd></div>
                </dl>
                <h3>本局出牌 · {{ discards.length }} 张</h3>
                <ol v-if="discards.length" lang="ja">
                    <li v-for="(tile, i) of discards" :key="i">{{ tile }}</li>
                </ol>
                <p v-else>尚未出牌</p>
            </section>
        </dialog>`
};
