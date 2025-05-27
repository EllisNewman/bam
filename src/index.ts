import readline from "readline";
import { Tile } from "./Tile";
import { Player } from "./Player";
import { GameState } from "./GameState";
import { RuleEngine } from "./RuleEngine";
import { BasicPlayRule } from "./BasicPlayRule";
import { KatakanaDeck } from "./KatakanaDeck";

const deckFactory = new KatakanaDeck({
    "ア": 2,
    "イ": 2,
    "ウ": 2,
    "エ": 2,
    "オ": 2,
    "カ": 2,
    "キ": 2,
    "ク": 2,
    "ケ": 2,
    "コ": 2,
    "ナ": 2,
    "ニ": 2,
    "ヌ": 2,
    "ネ": 2,
    "ノ": 2,
    "ハ": 2,
    "ヒ": 2,
    "フ": 2,
    "ヘ": 2,
    "ホ": 2,
    "マ": 2,
    "ミ": 2,
    "ム": 2,
    "メ": 2,
    "モ": 2,
    "ヤ": 2,
    "ユ": 2,
    "ヨ": 2,
    "ラ": 2,
    "リ": 2,
    "ル": 2,
    "ロ": 2,
    "ワ": 2,
    "ヲ": 2,
    "ン": 2
});

// 初始化输入输出
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// 初始化玩家和牌堆
const player = new Player("你");
const deck = deckFactory.createDeck();
const gameState = new GameState([player], deck);

// 从牌堆顶端拿出13张牌进行分发
const tiles = deck.slice(0, 13);
player.hand = tiles;

// 初始化规则引擎，注册自定义规则
const ruleEngine = new RuleEngine();
ruleEngine.register(BasicPlayRule);

function showHand() {
    console.log(`你的手牌：[${player.showHand()}]`);
}

function askInput() {
    rl.question("请输入操作（格式：打 牌，如：打 5T）：", (input) => {
        input = input.trim();
        if (input.startsWith("打 ")) {
            const tileStr = input.slice(2).trim();
            if (ruleEngine.canApply(gameState, player, "play", { tile: tileStr })) {
                ruleEngine.apply(gameState, player, "play", { tile: tileStr });
            } else {
                console.log(`不能打出这张牌：${tileStr}`);
            }
        } else {
            console.log("无效命令，请使用格式：打 牌");
        }
        showHand();
        askInput();
    });
}

// 启动交互
showHand();
askInput();
