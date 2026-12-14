export default {
    props: ['hand', 'enabled', 'selected'],
    emits: ['toggle', 'swap'],
    data() { return { drag: null }; },
    computed: {
        preview() {
            const cards = this.hand.slice();
            if (this.drag?.active && this.drag.target >= 0) {
                const { from, target } = this.drag;
                [cards[from], cards[target]] = [cards[target], cards[from]];
            }
            return cards;
        }
    },
    watch: {
        hand() { this.cancel(); },
        enabled() { this.cancel(); }
    },
    mounted() { window.addEventListener('blur', this.cancel); },
    beforeUnmount() {
        window.removeEventListener('blur', this.cancel);
        this.cancel();
    },
    methods: {
        begin(e, from) {
            if (!this.enabled || !e.isPrimary || e.button !== 0 || this.drag) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            this.drag = { id: e.pointerId, from, target: -1, active: false, x: e.clientX, y: e.clientY };
        },
        move(e) {
            const d = this.drag;
            if (!d || d.id !== e.pointerId) return;
            if (!d.active && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
            d.active = true;
            d.x = e.clientX;
            d.y = e.clientY;
            const tile = document.elementFromPoint(d.x, d.y)?.closest('[data-seat]');
            d.target = tile && this.$refs.row.contains(tile) ? Number(tile.dataset.seat) : -1;
        },
        end(e) {
            const d = this.drag;
            if (!d || d.id !== e.pointerId) return;
            this.move(e);
            this.cancel();
            if (!this.enabled) return;
            if (!d.active) this.$emit('toggle', d.from);
            else if (d.target >= 0 && d.target !== d.from) this.$emit('swap', d.from, d.target);
        },
        cancel() {
            this.drag = null;
        }
    },
    template: `
        <div class="hand-area">
            <h4>我的手牌 <small v-if="enabled">拖动两张牌互换位置，或点选后交换</small></h4>
            <div ref="row" class="cards-container" :class="{ dragging: drag?.active }">
                <div v-if="!hand.length" class="no-cards">暂无手牌</div>
                <button v-for="(card, index) in preview" :key="index" type="button"
                    class="card" :data-seat="index" :disabled="!enabled"
                    :aria-pressed="selected.includes(index)"
                    :class="{ selected: selected.includes(index), origin: drag?.active && drag.from === index,
                        destination: drag?.active && drag.target === index && drag.from !== index }"
                    @pointerdown="begin($event, index)" @pointermove="move" @pointerup="end"
                    @pointercancel="cancel" @lostpointercapture="cancel"
                    @click="$event.detail === 0 && !$event.pointerType && $emit('toggle', index)">
                    <span class="card-index">{{ index + 1 }}</span>
                    <span class="card-symbol">{{ card.symbol }}</span>
                </button>
                <span v-if="drag?.active" aria-hidden="true" class="tile-ghost"
                    :style="{ left: drag.x + 'px', top: drag.y + 'px' }">{{ hand[drag.from].symbol }}</span>
            </div>
        </div>
    `
};
