/**
 * Uniform grid for spatial partitioning. The playing field is divided into 
 * square cells. Each item is stored in the cell that contains its position. 
 * A query only looks at the cell around a point and its 8 neighbors,
 * instead of at every item. Items are stored as numbers, for example the 
 * index of an enemy in an array.
 */
export class SpatialGrid {
    private readonly cellSize: number;
    private readonly cols: number;
    private readonly rows: number;
    private readonly cells: number[][] = [];
    private readonly cellOfItem: number[] = [];

    constructor(width: number, height: number, cellSize: number) {
        this.cellSize = cellSize;
        this.cols = Math.ceil(width / cellSize);
        this.rows = Math.ceil(height / cellSize);

        for (let i = 0; i < this.cols * this.rows; i++) {
            this.cells.push([]);
        }
    }

    /** Removes all items, but keeps the cell lists so no new arrays are created. */
    clear(): void {
        for (const cell of this.cells) {
            cell.length = 0;
        }
    }

    /** Adds an item to the cell that contains the position */
    insert(item: number, x: number, y: number): void {
        const cell = this.cellIndex(x, y);
        this.cells[cell].push(item);
        this.cellOfItem[item] = cell;
    }

    /** Moves an item that is already in the grid to a new position. */
    move(item: number, x: number, y: number): void {
        const cell = this.cells[this.cellOfItem[item]];
        const pos = cell.indexOf(item);

        cell[pos] = cell[cell.length - 1];
        cell.length--;

        this.insert(item, x, y);
    }

    /**
     * Finds all items near the point: in its own cell and the 8 cells around it.
     * The results are written into `out`, which is emptied first and reused for every call.
     */
    query(x: number, y: number, out: number[]): void {
        out.length = 0;
        const col = this.col(x);
        const row = this.row(y);

        for (let r = row - 1; r <= row + 1; r++) {
            if (r < 0 || r >= this.rows) continue;

            for (let c = col - 1; c <= col + 1; c++) {
                if (c < 0 || c >= this.cols) continue;

                const cell = this.cells[r * this.cols + c];
                for (let i = 0; i < cell.length; i++) {
                    out.push(cell[i]);
                }
            }
        }
    }

    private col(x: number): number {
        return Math.min(this.cols - 1, Math.max(0, Math.floor(x / this.cellSize)));
    }

    private row(y: number): number {
        return Math.min(this.rows - 1, Math.max(0, Math.floor(y / this.cellSize)));
    }

    private cellIndex(x: number, y: number): number {
        return this.row(y) * this.cols + this.col(x);
    }
}