export default {
    props: ['state'],
    computed: {
        summary() { return this.state.deckSummary; }
    },
    template: `
        <div class="card-area deck-area">
            <button type="button" class="deck-pile" aria-haspopup="dialog" @click="$refs.dialog.showModal()">
                <span>牌堆 · 剩余 <strong>{{ state.deckCount }}</strong> 张</span>
                <small>查看可能牌面与规则 ›</small>
            </button>
            <dialog ref="dialog" class="deck-dialog" aria-labelledby="deck-title"
                @click.self="$refs.dialog.close()">
                <div class="deck-content">
                    <header>
                        <h3 id="deck-title">牌堆信息</h3>
                        <button type="button" aria-label="关闭牌堆信息" @click="$refs.dialog.close()">×</button>
                    </header>
                    <div class="deck-stats">
                        <span>初始 <b>{{ summary.total }}</b></span>
                        <span>剩余 <b>{{ state.deckCount }}</b></span>
                        <span>已出 <b>{{ state.playedTiles.length }}</b></span>
                    </div>
                    <h4>可能摸到的牌 · {{ summary.candidates.length }} 种</h4>
                    <p>每种牌标注最多可能剩余的张数。已扣除你的手牌和所有出牌，其他人的手牌仍算未知。变牌按原始牌面统计。</p>
                    <div class="deck-options">
                        <span v-for="item in summary.candidates" :key="item.symbol">
                            {{ item.symbol }} <small>×{{ item.max }}</small>
                        </span>
                    </div>
                    <h4>对局规则</h4>
                    <ul>
                        <li>起手 11 张，轮到你时自动补至 11 张。查看牌堆不会摸牌。</li>
                        <li>变牌、交换、判定可重复操作。姓名按手牌顺序从左向右取最长匹配，同一张牌只能用一次。</li>
                        <li>两字、三字、四字姓名分别得 30、50、90 分。同校两人奖励 20 分，每多一人再加 10 分。</li>
                        <li>出牌或结算结束回合。结算后不再行动。牌堆耗尽或全员结算时结束，最高分并列获胜。</li>
                    </ul>
                </div>
            </dialog>
        </div>
    `
};
