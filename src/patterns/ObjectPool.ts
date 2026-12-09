/**
 * Generic object pool (Nystrom, 2014, ch. "Object Pool").
 *
 * Objects are created once and reused: instead of deleting an object,
 * it is put back into the pool and the next acquire() hands it out again.
 * A new object is only created when the pool is empty.
 */
export class ObjectPool<T> {
    private readonly free: T[] = [];
    private created = 0;

    private readonly createItem: () => T;
    private readonly resetItem: (item: T) => void;

    constructor(createItem: () => T, resetItem: (item: T) => void, initialSize = 0) {
        this.createItem = createItem;
        this.resetItem = resetItem;

        for (let i = 0; i < initialSize; i++) {
            this.free.push(this.createItem());
            this.created++;
        }
    }

    /** Takes object out of pool or creates new one if pool is empty. */
    acquire(): T {
        const item = this.free.pop();
        if (item !== undefined) {
            return item;
        }
        this.created++;
        return this.createItem();
    }

    /** Puts object back into pool so it can be reused later. */
    release(item: T): void {
        this.resetItem(item);
        this.free.push(item);
    }

    /** Number of objects currently waiting in the pool. */
    get freeCount(): number {
        return this.free.length;
    }

    /** Number of objects pool has created in total. */
    get createdCount(): number {
        return this.created;
    }
}