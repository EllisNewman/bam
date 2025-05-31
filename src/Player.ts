import { Tile } from "./Tile";

export class Player {
    name: string;
    hand: Tile[];
    score: number;
    MAX_HAND: number = 11;
    combination: Tile[];
    isFinished: boolean;

    constructor(name: string) {
        this.name = name;
        this.hand = [];
        this.score = 0;
        this.combination = [];
        this.isFinished = false;
    }

    showHand(): string {
        let result = "";
        for (let i = 0; i < this.hand.length; i++) {
            result += `${i + 1}【${this.hand[i].toString()}】`;
        }
        return result;
    }
}
