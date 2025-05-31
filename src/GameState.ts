import { Player } from "./Player";
import { Tile } from "./Tile";
import { Combination } from "./scoring/ScoringRule";

export interface CombinationState {
    completedCombinations: Combination[];
    partialCombinations: {
        tiles: string[];
        possibleMatches: string[];
        targetName?: string;
    }[];
}

export class GameState {
    players: Player[];
    deck: Tile[];
    currentPlayerIndex: number = 0;
    combinationState: CombinationState;

    constructor(players: Player[], deck: Tile[]) {
        this.players = players;
        this.deck = deck;
        this.combinationState = {
            completedCombinations: [],
            partialCombinations: []
        };
    }

    getCurrentPlayer(): Player {
        return this.players[this.currentPlayerIndex];
    }
}
