import PlayerDetails from './PlayerDetails.js';
import { ids } from '../catalog.mjs';
import { previewNames, segments } from '../layout.mjs';
import { seatImage, studentImage } from './assets.js';

export const Portrait = {
    props: ['name'],
    data: () => ({ failed: false }),
    computed: { url() { return studentImage(ids[this.name]); } },
    watch: { url() { this.failed = false; } },
    template: `
        <span class="portrait" aria-hidden="true">
            <span><img v-if="url && !failed" :src="url" alt="" @error="failed = true">
                <template v-else>{{ name[0] }}</template>
            </span>
        </span>`
};


export const Seat = {
    components: { PlayerDetails },
    props: ['player'],
    methods: { seatImage },
    template: `
        <player-details :player="player" class="roof-seat" :class="[player.side, { active: player.isCurrentTurn }]" :title="player.name">
            <img :src="seatImage(player.seat)" alt="">
            <span><b>{{ player.name }}</b>
                <small>{{ player.isSettled ? '已结算' : player.isSelf ? '本人' : !player.isOnline ? '离线' : player.botId ? 'Lv.' + player.difficulty : '在线' }}
                    · {{ player.handCount }} 张</small>
            </span>
        </player-details>`
};

export const NameLayer = {
    components: { Portrait },
    props: ['cards', 'provisional'],
    data: () => ({ columns: 11 }),
    mounted() {
        this.query = matchMedia('(max-width: 720px)');
        this.resize();
        this.query.addEventListener('change', this.resize);
    },
    beforeUnmount() { this.query.removeEventListener('change', this.resize); },
    methods: { resize() { this.columns = this.query.matches ? 6 : 11; } },
    computed: { parts() { return segments(previewNames(this.cards), this.columns); } },
    template: `
        <div class="roof-marks" :class="{ provisional }" lang="ja">
            <span v-for="part in parts" :key="part.key" class="roof-line"
                :class="{ split: part.split, carry: part.carry }"
                :style="{ gridRow: part.row, gridColumn: part.column + ' / span ' + part.span }"
                :role="part.carry ? undefined : 'img'"
                :aria-label="part.carry ? undefined : part.name + '，第 ' + (part.startIndex+1) + ' 至 ' + (part.endIndex+1) + ' 张'">
                <portrait v-if="!part.carry" :name="part.name"></portrait>
            </span>
        </div>`
};
