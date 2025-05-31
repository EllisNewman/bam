import { Rule } from "./Rule";
import { GameState } from "../GameState";
import { Player } from "../Player";

export const PlayTileRule: Rule = {
    name: "PlayTileRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        const player = gameState.players[currentPlayerIndex];
        //检查行为是否为play
        if (action !== "play") return false;
        //检查牌是否在手牌中
        const tileIndex = params?.index - 1;
        if (tileIndex < 0 || tileIndex >= player.hand.length || player.hand[tileIndex] === undefined) return false;
        return true;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        const player = gameState.players[currentPlayerIndex];
        //检查行为是否为play
        if (action !== "play") return;
        //检查牌是否在手牌中
        const tileIndex = params?.index - 1;
        const tile = player.hand[tileIndex];
        if (tile) {
            //从手牌中移除
            player.hand.splice(tileIndex, 1);
            console.log(`${player.name}打出了 ${tile.toString()}`);
        }
    }
};

export const SwapTileRule: Rule = {
    name: "SwapTileRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: string[]): boolean {
        const player = gameState.players[currentPlayerIndex];
        //检查行为是否为swap
        if (action !== "swap") return false;
        //检查牌是否在手牌中
        if (!params || params.length !== 2) return false;
        const tileIndex1 = parseInt(params[0]) - 1;
        const tileIndex2 = parseInt(params[1]) - 1;
        if (isNaN(tileIndex1) || tileIndex1 < 0 || tileIndex1 >= player.hand.length || player.hand[tileIndex1] === undefined) return false;
        if (isNaN(tileIndex2) || tileIndex2 < 0 || tileIndex2 >= player.hand.length || player.hand[tileIndex2] === undefined) return false;
        return true;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: string[]): void {
        const player = gameState.players[currentPlayerIndex];
        //检查行为是否为swap
        if (action !== "swap") return;
        //检查牌是否在手牌中
        if (!params || params.length !== 2) return;
        const tileIndex1 = parseInt(params[0]) - 1;
        const tileIndex2 = parseInt(params[1]) - 1;
        const tile1 = player.hand[tileIndex1];
        const tile2 = player.hand[tileIndex2];
        if (tile1 && tile2) {
            //交换两张牌的顺序
            player.hand[tileIndex1] = tile2;
            player.hand[tileIndex2] = tile1;
            console.log(`${player.name}交换了 ${tile1.toString()} 和 ${tile2.toString()}`);
        }
    }
};

export const DrawTileRule: Rule = {
    name: "DrawTileRule",

    canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
        const player = gameState.players[currentPlayerIndex];
        if (action !== "draw") return false;
        if (gameState.deck.length === 0) return false;
        if (player.hand.length >= player.MAX_HAND) return false;
        return true;
    },

    apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
        const player = gameState.players[currentPlayerIndex];
        if (action !== "draw") return;
        if (gameState.deck.length === 0) return;
        const tile = gameState.deck.splice(0, 1);
        if (tile) {
            //添加至末尾
            player.hand = player.hand.concat(tile);
            console.log(`${player.name}获得一张新牌：${tile.toString()}`);
        }
    }
};

// 清音→浊音→半浊音 变换
export const ChangeTileRule: Rule = (() => {
    const seionToDakuon: { [key: string]: string } = {
        'ハ': 'バ', 'ヒ': 'ビ', 'フ': 'ブ', 'ヘ': 'ベ', 'ホ': 'ボ',
        'カ': 'ガ', 'キ': 'ギ', 'ク': 'グ', 'ケ': 'ゲ', 'コ': 'ゴ',
        'サ': 'ザ', 'シ': 'ジ', 'ス': 'ズ', 'セ': 'ゼ', 'ソ': 'ゾ',
        'タ': 'ダ', 'チ': 'ヂ', 'ツ': 'ヅ', 'テ': 'デ', 'ト': 'ド'
    };

    const dakuonToSeion: { [key: string]: string } = {
        'ガ': 'カ', 'ギ': 'キ', 'グ': 'ク', 'ゲ': 'ケ', 'ゴ': 'コ',
        'ザ': 'サ', 'ジ': 'シ', 'ズ': 'ス', 'ゼ': 'セ', 'ゾ': 'ソ',
        'ダ': 'タ', 'ヂ': 'チ', 'ヅ': 'ツ', 'デ': 'テ', 'ド': 'ト'
    };

    const dakuonToHandakuon: { [key: string]: string } = {
        'バ': 'パ', 'ビ': 'ピ', 'ブ': 'プ', 'ベ': 'ペ', 'ボ': 'ポ'
    };

    const handakuonToSeion: { [key: string]: string } = {
        'パ': 'ハ', 'ピ': 'ヒ', 'プ': 'フ', 'ペ': 'ヘ', 'ポ': 'ホ'
    };

    // 特殊变换规则（大小假名互换）
    const specialTransform: { [key: string]: string } = {
        // や行
        'ヤ': 'ャ', 'ャ': 'ヤ',
        'ユ': 'ュ', 'ュ': 'ユ',
        'ヨ': 'ョ', 'ョ': 'ヨ',
        // わ行
        'ワ': 'ヮ', 'ヮ': 'ワ',
        // あ行
        'ア': 'ァ', 'ァ': 'ア',
        'イ': 'ィ', 'ィ': 'イ',
        'ウ': 'ゥ', 'ゥ': 'ウ',
        'エ': 'ェ', 'ェ': 'エ',
        'オ': 'ォ', 'ォ': 'オ',
        // つ
        'ツ': 'ッ', 'ッ': 'ツ'
    };

    // 内部函数：执行假名变换
    function transformChar(char: string): string {
        if (char in seionToDakuon) return seionToDakuon[char];
        if (char in dakuonToSeion) return dakuonToSeion[char];
        if (char in dakuonToHandakuon) return dakuonToHandakuon[char];
        if (char in handakuonToSeion) return handakuonToSeion[char];
        if (char in specialTransform) return specialTransform[char];
        return char;
    }

    return {
        name: "ChangeTileRule",

        canApply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): boolean {
            const player = gameState.players[currentPlayerIndex];
            //检查行为是否为change
            if (action !== "change") return false;
            //检查牌是否在手牌中
            const tileIndex = params?.index - 1;
            if (tileIndex < 0 || tileIndex >= player.hand.length || player.hand[tileIndex] === undefined) return false;
            //检查是否是可变换的假名
            const tile = player.hand[tileIndex];
            if (!tile) return false;
            const currentChar = tile.toString();
            
            // 使用正则表达式匹配可变换的假名
            return /[ハヒフヘホカキクケコサシスセソタチツテト]/.test(currentChar) || // 清音
                   /[バビブベボガギグゲゴザジズゼゾダヂヅデド]/.test(currentChar) || // 浊音
                   /[パピプペポ]/.test(currentChar) || // 半浊音
                   /[ヤユヨワアイウエオツ]/.test(currentChar) || // 大假名
                   /[ャュョヮァィゥェォッ]/.test(currentChar);   // 小假名
        },

        apply(gameState: GameState, currentPlayerIndex: number, action: string, params?: any): void {
            const player = gameState.players[currentPlayerIndex];
            if (action !== "change") return;
            const tileIndex = params?.index - 1;
            const tile = player.hand[tileIndex];
            if (!tile) return;
            
            const currentChar = tile.toString();
            const newChar = transformChar(currentChar);
            
            if (newChar && newChar !== currentChar) {
                tile.setChar(newChar);
                console.log(`${player.name}将${currentChar}变换为${newChar}`);
            }
        }
    };
})();
