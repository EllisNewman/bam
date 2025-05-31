import readline from "readline";
import { Tile } from "./Tile";
import { Player } from "./Player";
import { GameState } from "./GameState";
import { RuleEngine } from "./RuleEngine";
import { KatakanaDeck } from "./KatakanaDeck";
import * as PlayerTileRules from "./rule/PlayerTileActionRule";
import * as TurnManageRule from "./rule/TurnManageRule";
import { ScoreCalculationRule } from "./rule/ScoreCalculationRule";
import { DefaultScoringRule } from "./scoring/DefaultScoringRule";
import { exit } from "process";
import * as fs from 'fs';
import * as path from 'path';

// 加载学生数据
export interface Student {
    id: number;
    name: string;
    school: string;
}

export const studentsData: Student[] = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../resources/students.json'), 'utf-8')
);

// 创建一个Map用于快速查找学生数据
export const studentNameMap = new Map<string, Student>();
studentsData.forEach(student => {
    studentNameMap.set(student.name, student);
});

const deckFactory = new KatakanaDeck({
    "ア": 4,
    "イ": 2,
    "ウ": 2,
    "エ": 2,
    "オ": 2,
    "カ": 2,
    "キ": 2,
    "ク": 2,
    "ケ": 1,
    "コ": 2,
    "ナ": 2,
    "ニ": 2,
    "ヌ": 0,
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
    "ロ": 0,
    "ワ": 2,
    "ヲ": 0,
    "ン": 2
});

// 初始化输入输出
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// 初始化玩家和牌堆
const selfPlayerIndex = 0;
const player = new Player("你");
var deck = deckFactory.createDeck();

deck = deck.splice(0, 30); // TODO: delete this line

const gameState = new GameState([player], deck);

// 从牌堆顶端拿出11张牌进行分发
const tiles = deck.splice(0, 11);
player.hand = tiles;

// 初始化规则引擎，注册自定义规则
const ruleEngine = new RuleEngine();
ruleEngine.register(PlayerTileRules.PlayTileRule);
ruleEngine.register(PlayerTileRules.SwapTileRule);
ruleEngine.register(TurnManageRule.NextTurnRule);
ruleEngine.register(PlayerTileRules.DrawTileRule);
ruleEngine.register(PlayerTileRules.ChangeTileRule);
ruleEngine.register(new ScoreCalculationRule(new DefaultScoringRule()));

function showHand() {
    console.log(`你的手牌：${player.showHand()}`);
}

function askInput(): Promise<boolean> {
    return new Promise((resolve) => {
        rl.question("请输入操作（格式：操作+牌号，如：打1）：", async (input) => {
            input = input.trim();
            let turnFinish = false;
            
            if (input.startsWith("交换") || input.startsWith("exchange")) {
                let positions = [];
                if (input.startsWith("exchange")) {
                    positions = input.slice(8).trim().split(",");
                } else {
                    positions = input.slice(2).trim().split(",");
                }
                if (positions.length !== 2) {
                    console.log("交换格式错误，请使用格式：交换x,y，其中x,y为数字");
                } else {
                    const [pos1, pos2] = positions.map(p => parseInt(p.trim()));
                    if (isNaN(pos1) || isNaN(pos2)) {
                        console.log("请输入有效的数字位置");
                    } else {
                        if (ruleEngine.canApply(gameState, gameState.currentPlayerIndex, "swap", [pos1, pos2])) {
                            ruleEngine.apply(gameState, gameState.currentPlayerIndex, "swap", [pos1, pos2]);
                            showHand();
                        } else {
                            console.log(`不能交换位置 ${pos1} 和 ${pos2} 的牌`);
                        }
                    }
                }
            } else if (input.startsWith("变") || input.startsWith("change")) {
                const tileIndex = input.startsWith("变") ? input.slice(1).trim() : input.slice(6).trim();
                const index = parseInt(tileIndex);
                if (isNaN(index)) {
                    console.log("请输入有效的数字");
                } else {
                    if (ruleEngine.canApply(gameState, gameState.currentPlayerIndex, "change", { index: index })) {
                        ruleEngine.apply(gameState, gameState.currentPlayerIndex, "change", { index: index });
                        showHand();
                    } else {
                        console.log(`不能变换这张牌：${tileIndex}`);
                    }
                }
            } else if (input.startsWith("打")) {
                const tileIndex = input.slice(1).trim();
                const index = parseInt(tileIndex);
                if (isNaN(index)) {
                    console.log("请输入有效的数字");
                } else {
                    if (ruleEngine.canApply(gameState, gameState.currentPlayerIndex, "play", { index: index })) {
                        ruleEngine.apply(gameState, gameState.currentPlayerIndex, "play", { index: index });
                        // 成功出牌，进入下一阶段
                        turnFinish = true;
                    } else {
                        console.log(`不能打出这张牌：${tileIndex}`);
                    }
                }
            } else {
                console.log("无效命令，请使用格式：操作+牌号");
            }
            
            if (turnFinish) {
                resolve(true);
            } else {
                // 递归调用，直到阶段结束进入下一阶段
                const result = await askInput();
                resolve(result);
            }
        });
    });
}

// 异步游戏循环
async function gameLoop() {
    while(ruleEngine.canApply(gameState, 0, "next_turn", null)){
        ruleEngine.apply(gameState, 0, "next_turn", null);
        const player = gameState.players[gameState.currentPlayerIndex];

        // 摸牌阶段
        if(ruleEngine.canApply(gameState, 0, "draw", null)){
            ruleEngine.apply(gameState, 0, "draw", null);
        }
        
        // 行动阶段，显示手牌并等待玩家输入
        showHand();
        await askInput();
    }
    
    console.log("游戏结束");
    console.log("流局，无人获得胜利"); // TODO : 结果结算
    rl.close();
    process.exit(0);
}

// 启动游戏
gameLoop().catch(console.error);
