import { Tile } from "./Tile";

export class Player {
    hand: Tile[] = [];
    MAX_HAND: number = 11;
    constructor(public name: string) { }

    showHand(): string {
        let result = "";
        for (let i = 0; i < this.hand.length; i++) {
            result += `【${i + 1}. ${this.hand[i].toString()}】`;
        }
        return result;
    }
}
