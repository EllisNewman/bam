import { Tile } from "./Tile";

export class Player {
    hand: Tile[] = [];
    constructor(public name: string) { }

    showHand(): string {
        let result = "";
        for (let i = 0; i < this.hand.length; i++) {
            if (i > 0) {
                result += ", ";
            }
            result += `【${i + 1}. ${this.hand[i].toString()}】`;
        }
        return result;
    }
}
