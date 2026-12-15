import { NameLayer } from '../art/theme.js';
import { changes } from '../art/catalog.mjs';
export default {
    components: { NameLayer },
    props: ['hand', 'enabled', 'selected', 'busy'],
    emits: ['toggle', 'sort'],
    data() { return { drag: null, pending: null }; },
    computed: {
        changes() { return changes; },
        preview() {
            const cards = this.hand.slice();
            const move = this.drag?.active ? this.drag : this.pending;
            if (move && move.target >= 0) {
                const [tile] = cards.splice(move.from, 1);
                cards.splice(move.target, 0, tile);
            }
            return cards;
        }
    },
    watch: {
        hand() { this.cancel(); },
        enabled() { this.cancel(); }
    },
    mounted() {
        window.addEventListener('blur', this.cancel);
        window.addEventListener('resize', this.cancelDrag);
    },
    beforeUnmount() {
        window.removeEventListener('blur', this.cancel);
        window.removeEventListener('resize', this.cancelDrag);
        this.cancel();
    },
    methods: {
        begin(e, from) {
            if (this.busy || !this.enabled || !e.isPrimary || e.button !== 0 || this.drag || this.pending) return;
            // Keep pointer selection on the table shortcut path. Tab still focuses each button.
            e.preventDefault();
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
            d.target = this.targetAt(d.x, d.y, d.from);
        },
        targetAt(x, y, from) {
            // 以固定牌位命中，预览只改牌面。落在间隙时按移除原牌后的插入位置计算。
            const row = this.$refs.row;
            const bounds = row.getBoundingClientRect();
            if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return -1;
            const slots = Array.from(row.querySelectorAll('[data-seat]'), el => el.getBoundingClientRect());
            const gap = Number.parseFloat(getComputedStyle(row).rowGap) || 0;
            for (let i = 0; i < slots.length; i++) {
                const slot = slots[i];
                if (y > slot.bottom + gap / 2) continue;
                if (x < slot.left) return from < i ? i - 1 : i;
                if (x <= slot.right) return i;
                if (i === slots.length - 1 || slots[i + 1].top > slot.bottom) {
                    return from > i ? i + 1 : i;
                }
            }
            return -1;
        },
        end(e) {
            const d = this.drag;
            if (!d || d.id !== e.pointerId) return;
            this.move(e);
            this.cancel();
            if (!this.enabled) return;
            if (!d.active) this.$emit('toggle', d.from);
            else if (d.target >= 0 && d.target !== d.from) {
                // 在服务端回传新手牌前保持预览，避免先跳回旧顺序。
                this.pending = { from: d.from, target: d.target };
                this.$emit('sort', d.from, d.target);
            }
        },
        cancelDrag() { this.drag = null; },
        cancel() {
            this.drag = null;
            this.pending = null;
        }
    },
    template: `
        <div class="hand-area">
            <name-layer :cards="preview" :provisional="!!(drag?.active || pending)"></name-layer>
            <div ref="row" class="cards-container" :class="{ dragging: drag?.active }">
                <div v-if="!hand.length" class="no-cards">暂无手牌</div>
                <button v-for="(card, index) in preview" :key="index" type="button"
                    class="card" :data-seat="index" :disabled="!enabled || busy" lang="ja"
                    :aria-label="'第 ' + (index + 1) + ' 张 ' + card.symbol"
                    :aria-pressed="selected.includes(index)"
                    :class="{ selected: !drag?.active && selected.includes(index), origin: drag?.active && drag.from === index,
                        destination: drag?.active && drag.target === index && drag.from !== index }"
                    @pointerdown="begin($event, index)" @pointermove="move" @pointerup="end"
                    @pointercancel="cancel" @lostpointercapture="drag && cancel()"
                    @click="$event.detail === 0 && !$event.pointerType && $emit('toggle', index)">
                    <span :key="card.symbol" class="card-symbol">{{ card.symbol }}</span>
                    <small v-if="changes[card.symbol]" aria-hidden="true">↻ {{ changes[card.symbol] }}</small>
                </button>
                <span v-if="drag?.active" aria-hidden="true" class="tile-ghost"
                    :style="{ left: drag.x + 'px', top: drag.y + 'px' }">{{ hand[drag.from].symbol }}</span>
            </div>
        </div>
    `
};
