import { Player } from "./Player";
import { Tile } from "./Tile";

export class GameState {
    players: Player[];
    deck: Tile[];
    readonly playedTiles: string[] = [];
    currentPlayerIndex: number = 0;
    round: number = 1;
    roundReadyForCalc: number = 5;
    isNotFinished: boolean = true;

    constructor(players: Player[], deck: Tile[]) {
        this.players = players;
        this.deck = deck;
    }

    getCurrentPlayer(): Player {
        return this.players[this.currentPlayerIndex];
    }
}
