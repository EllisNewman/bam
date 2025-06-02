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
import { studentsData, studentNameMap } from './data/students';

const deckFactory = new KatakanaDeck({
    "ミ": 3,
    "リ": 3,
    "カ": 3,
    "ナ": 3,
    "キ": 3,
    "コ": 3,
    "イ": 3,
    "ア": 3,
    "シ": 3,
    "ス": 3,
    "サ": 3,
    "タ": 1,
    "ホ": 1,
    "メ": 1,
    "ラ": 1,
    "ム": 1,
    "ワ": 1,
    "テ": 1,
    "ケ": 1,
    "ソ": 1,
    "ニ": 1,
    "ヌ": 0,
    "ヘ": 0,
    "ヲ": 0,
});

// 初始化输入输出
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// 初始化玩家和牌堆
const selfPlayerIndex = 0;
const player = new Player("你", true);
var deck = deckFactory.createDeck();

deck = deck.splice(0, 40); // TODO: delete this line

const playerBot = new Player("电脑", true);

const gameState = new GameState([player, playerBot], deck);

// 从牌堆顶端拿出11张牌进行分发
const tiles = deck.splice(0, 10);
player.hand = tiles;

const tiles2 = deck.splice(0, 10);
playerBot.hand = tiles2;

// 初始化规则引擎，注册自定义规则
const ruleEngine = new RuleEngine();
ruleEngine.register(PlayerTileRules.PlayTileRule);
ruleEngine.register(PlayerTileRules.SwapTileRule);
ruleEngine.register(TurnManageRule.NextTurnRule);
ruleEngine.register(PlayerTileRules.DrawTileRule);
ruleEngine.register(PlayerTileRules.ChangeTileRule);
ruleEngine.register(PlayerTileRules.JudgmentRule);
ruleEngine.register(new ScoreCalculationRule(DefaultScoringRule));

function showHand() {
    console.log(`${gameState.getCurrentPlayer().name}的手牌：${gameState.getCurrentPlayer().showHand()}`);
}

function askInput(): Promise<boolean> {
    return new Promise((resolve) => {
        rl.question("请输入操作（例：交换1,2 / 打1 / 变1 / 判定 / 结算（不再出牌））：", async (input) => {
            input = input.trim();
            let turnEnd = false;
            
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
                        console.log(`不能变换这张牌。变换例：カ⇒ガ`);
                    }
                }
            } else if (input.startsWith("判定")) {
                let positions = input.slice(2).trim().split(",");
                if (positions.length === 0) {
                    console.log("请输入有效的数字");
                } else {
                    // 根据手牌进行判定，然后计算得分并显示
                    if (ruleEngine.canApply(gameState, gameState.currentPlayerIndex, "judgment", {isLog: true})) {
                        ruleEngine.apply(gameState, gameState.currentPlayerIndex, "judgment", {isLog: true});
                        if (ruleEngine.canApply(gameState, gameState.currentPlayerIndex, "calculate_score", {type: "judgment", isLog: true})) {
                            ruleEngine.apply(gameState, gameState.currentPlayerIndex, "calculate_score", {type: "judgment", isLog: true});
                        }
                        showHand();
                    } else {
                        console.log("当前无法执行判定");
                    }
                }
            } else if (input.startsWith("结算")) {
                if(gameState.roundReadyForCalc && gameState.round < gameState.roundReadyForCalc){ 
                    console.log(`未到达第${gameState.roundReadyForCalc}轮，不能结算。当前为第${gameState.round}轮`);
                } else {
                    // 根据手牌进行判定，然后结算最终得分，结束回合终止自己对局
                    if (ruleEngine.canApply(gameState, gameState.currentPlayerIndex, "judgment", {isLog: true})) {
                        ruleEngine.apply(gameState, gameState.currentPlayerIndex, "judgment", {isLog: true});
                        if (ruleEngine.canApply(gameState, gameState.currentPlayerIndex, "calculate_score", {type: "player_finish", isLog: true})) {
                            ruleEngine.apply(gameState, gameState.currentPlayerIndex, "calculate_score", {type: "player_finish", isLog: true});
                            turnEnd = true;
                        } else {
                            console.log("当前无法执行结算");
                        }
                    } else {
                        console.log("当前无法执行判定");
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
                        turnEnd = true;
                    } else {
                        console.log(`不能打出这张牌：${tileIndex}`);
                    }
                }
            } else {
                console.log("无效命令。格式：交换1,2 / 打1 / 变1 / 判定 / 结算（不再出牌）");
            }
            
            if (turnEnd) {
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
    while(gameState.isNotFinished){

        // 摸牌阶段
        if(ruleEngine.canApply(gameState, gameState.currentPlayerIndex, "draw", null)){
            ruleEngine.apply(gameState, gameState.currentPlayerIndex, "draw", null);
        }
        
        // 行动阶段，显示手牌并等待玩家输入
        if(gameState.getCurrentPlayer().isControllable){
            showHand();
            await askInput();
        }
        
        console.log("回合结束");
        console.log("--------------------------------");
        if(ruleEngine.canApply(gameState, 0, "next_turn", null)){
            ruleEngine.apply(gameState, gameState.currentPlayerIndex, "next_turn", null);
        } else {
            gameState.isNotFinished = false;
        }
    }
    
    console.log("游戏结束");

    for(let index = 0; index < gameState.players.length; index++){
        // 对每个玩家执行判定
        if (ruleEngine.canApply(gameState, index, "judgment", {isLog: false})) {
            ruleEngine.apply(gameState, index, "judgment", {isLog: false});
        }
        // 计算每个玩家得分
        if (ruleEngine.canApply(gameState, index, "calculate_score", {type: "game_finish", isLog: true})) {
            ruleEngine.apply(gameState, index, "calculate_score", {type: "game_finish", isLog: true});
        }
    }
    if(gameState.players.length > 1){
        let maxScore = 0;
        let winner = "";
        for(let index = 0; index < gameState.players.length; index++){
            if(gameState.players[index].score > maxScore){
                maxScore = gameState.players[index].score;
                winner = gameState.players[index].name;
            }
        }
        console.log(`${winner}获得胜利，得分：${maxScore}`);
    }
    
    console.log("--------------------------------");

    rl.close();
    process.exit(0);
}

console.log("游戏开始");
console.log("--------------------------------");
console.log("对局开始");

// 启动游戏
gameLoop().catch(console.error);
