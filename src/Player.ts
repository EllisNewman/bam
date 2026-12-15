import { Tile } from "./Tile";

import type { NameMatch } from './rule/PlayerTileActionRule';

export class Player {
    name: string;
    hand: Tile[];
    readonly discards: string[] = [];
    score: number;
    MAX_HAND: number = 11;
    combination: NameMatch[];
    isFinished: boolean;
    isControllable: boolean;
    roomReadyStatus: boolean;

    constructor(name: string, isControllable: boolean) {
        this.name = name;
        this.hand = [];
        this.score = 0;
        this.combination = [];
        this.isFinished = false;
        this.isControllable = isControllable;
        this.roomReadyStatus = false;

    }

    showHand(): string {
        let result = "";
        for (let i = 0; i < this.hand.length; i++) {
            result += `${i + 1}【${this.hand[i].toString()}】`;
        }
        return result;
    }
}
