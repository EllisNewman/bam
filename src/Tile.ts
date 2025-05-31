export class Tile {
    constructor(public symbol: string) { }

    toString(): string {
        return this.symbol;
    }

    setChar(newSymbol: string): void {
        this.symbol = newSymbol;
    }
}
