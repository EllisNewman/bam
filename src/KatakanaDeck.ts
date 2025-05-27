export class Tile {
    constructor(public symbol: string) { }
}

type KatakanaWeightMap = { [symbol: string]: number };

export class KatakanaDeck {
    private katakanaWeights: KatakanaWeightMap;

    constructor(customWeights?: Partial<KatakanaWeightMap>) {
        const baseKatakana = [
            "ア", "イ", "ウ", "エ", "オ",
            "カ", "キ", "ク", "ケ", "コ",
            "サ", "シ", "ス", "セ", "ソ",
            "タ", "チ", "ツ", "テ", "ト",
            "ナ", "ニ", "ヌ", "ネ", "ノ",
            "ハ", "ヒ", "フ", "ヘ", "ホ",
            "マ", "ミ", "ム", "メ", "モ",
            "ヤ", "ユ", "ヨ",
            "ラ", "リ", "ル", "レ", "ロ",
            "ワ", "ヲ",
            "ン"
        ];

        this.katakanaWeights = {};
        for (const k of baseKatakana) {
            this.katakanaWeights[k] = 1;
        }

        if (customWeights) {
            for (const key in customWeights) {
                if (this.katakanaWeights[key] !== undefined) {
                    this.katakanaWeights[key] = customWeights[key]!;
                }
            }
        }
    }

    createDeck(): Tile[] {
        const deck: Tile[] = [];

        for (const [symbol, weight] of Object.entries(this.katakanaWeights)) {
            for (let i = 0; i < weight; i++) {
                deck.push(new Tile(symbol));
            }
        }

        return this.shuffle(deck);
    }

    private shuffle<T>(array: T[]): T[] {
        return array.sort(() => Math.random() - 0.5);
    }
}
