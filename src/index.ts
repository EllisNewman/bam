import readline from "readline";
import { Tile } from "./Tile";
import { Player } from "./Player";
import { GameState } from "./GameState";
import { RuleEngine } from "./RuleEngine";
import { BasicPlayRule } from "./BasicPlayRule";
import { KatakanaDeck } from "./KatakanaDeck";

const deckFactory = new KatakanaDeck();


const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// 初始化玩家和牌堆
const player = new Player("你");
const deck = deckFactory.createDeck();
const gameState = new GameState([player], deck);

// // 发13张牌（示例）
// player.hand = [
//     new Tile("W", 1), new Tile("W", 2), new Tile("W", 3),
//     new Tile("T", 5), new Tile("T", 5), new Tile("T", 6),
//     new Tile("T", 7), new Tile("F", "东"), new Tile("F", "东"),
//     new Tile("F", "发"), new Tile("F", "发"), new Tile("F", "白"), new Tile("F", "白")
// ];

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
