export class Tile {
    constructor(public type: string, public value: any) { }
    toString() {
        return `${this.value}${this.type}`;
    }
}
