import PlayerDetails from './PlayerDetails.js';
import { Portrait } from './Badges.js';
import { seatImage } from './assets.js';

export default {
    components: { Portrait, PlayerDetails },
    props: ['rows', 'host', 'joined'],
    emits: ['again', 'leave'],
    methods: { seatImage },
    template: `
    <main class="roof results">
        <div class="report">
            <header class="roof-bar">
                <button @click="$emit('leave')">‹ 返回房间列表</button>
                <strong>终局成绩</strong>
                <button v-if="host" :disabled="!joined" @click="$emit('again')">再来一局</button>
            </header>
            <article v-for="p in rows" :key="p.seat" class="record" :class="{winner:p.isWinner}">
                <player-details class="who" :player="p">
                    <i>{{ p.rank }}</i><img :src="seatImage(p.seat)" alt="">
                    <strong>{{ p.name }}{{ p.isSelf ? ' · 我' : '' }}</strong>
                    <em v-if="p.isWinner">胜者</em>
                </player-details>
                <div class="total">{{ p.score }} <small>分</small></div>
                <div class="sequence" lang="ja" aria-label="最终手牌">
                    <template v-for="g in p.groups" :key="g.start">
                        <span v-if="g.name" class="combo" :title="g.name">
                            <portrait :name="g.name"></portrait>
                            <b v-for="(tile,i) in g.tiles" :key="i">{{ tile }}</b>
                        </span>
                        <b v-else>{{ g.tiles[0] }}</b>
                    </template>
                </div>
                <div class="words">{{ !p.finalHand ? '正在同步手牌…' : p.matches?.length
                    ? p.matches.map(m => m.name).join('　·　') : '未组成计分姓名' }}</div>
            </article>
        </div>
    </main>`
};
