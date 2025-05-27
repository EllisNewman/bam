import { Tile } from "./Tile";

export class Player {
    hand: Tile[] = [];
    constructor(public name: string) { }

    showHand(): string {
        return this.hand.map(t => t.toString()).join(", ");
    }
}
