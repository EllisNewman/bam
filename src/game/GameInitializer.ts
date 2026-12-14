import { GameState } from '../GameState';
import { RuleEngine } from '../RuleEngine';
import { KatakanaDeck } from '../KatakanaDeck';
import * as PlayerTileRules from '../rule/PlayerTileActionRule';
import * as TurnManageRule from '../rule/TurnManageRule';
import { ScoreCalculationRule } from '../rule/ScoreCalculationRule';
import { DefaultScoringRule } from '../scoring/DefaultScoringRule';

export class GameInitializer {
    
    // 创建牌堆
    static createDeck() {
        const deckFactory = new KatakanaDeck({
            "ミ": 3, "リ": 3, "カ": 3, "ナ": 3, "キ": 3, "コ": 3,
            "イ": 3, "ア": 3, "シ": 3, "ス": 3, "サ": 3, "タ": 1,
            "ホ": 1, "メ": 1, "ラ": 1, "ム": 1, "ワ": 1, "テ": 1,
            "ケ": 1, "ソ": 1, "ニ": 1, "ヌ": 0, "ヘ": 0, "ヲ": 0,
        });
        return deckFactory.createDeck();
    }

    // 初始化游戏状态
    static initializeGameState(): GameState {
        const deck = this.createDeck();
        return new GameState([], deck);
    }

    // 初始化规则引擎
    static initializeRuleEngine(scoring = DefaultScoringRule): RuleEngine {
        const ruleEngine = new RuleEngine();
        ruleEngine.register(PlayerTileRules.PlayTileRule);
        ruleEngine.register(PlayerTileRules.SwapTileRule);
        ruleEngine.register(PlayerTileRules.SortTileRule);
        ruleEngine.register(TurnManageRule.NextTurnRule);
        ruleEngine.register(PlayerTileRules.DrawTileRule);
        ruleEngine.register(PlayerTileRules.ChangeTileRule);
        ruleEngine.register(PlayerTileRules.JudgmentRule);
        ruleEngine.register(new ScoreCalculationRule(scoring));
        return ruleEngine;
    }
} 