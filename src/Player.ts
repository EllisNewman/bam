import { Tile } from "./Tile";

export class Player {
    name: string;
    hand: Tile[];
    score: number;
    MAX_HAND: number = 11;

    constructor(name: string) {
        this.name = name;
        this.hand = [];
        this.score = 0;
    }

    showHand(): string {
        let result = "";
        for (let i = 0; i < this.hand.length; i++) {
            result += `${i + 1}【${this.hand[i].toString()}】`;
        }
        return result;
    }
}
