/**
 * Fake Phaser scene for tests. Tests run in Node.js, where Phaser can't start
 * (no browser, no WebGL). The variants only use scene.add.image(), so this
 * file replaces exactly that with an object that only stores its state.
 */
import type Phaser from 'phaser';

/** Stand-in for a Phaser image: only stores its state, nothing is drawn. */
class FakeImage {
    x = 0;
    y = 0;
    visible = true;
    active = true;

    setPosition(x: number, y: number): this {
        this.x = x;
        this.y = y;
        return this;
    }

    setVisible(visible: boolean): this {
        this.visible = visible;
        return this;
    }

    setActive(active: boolean): this {
        this.active = active;
        return this;
    }

    destroy(): void {}
}

/** Stand-in for a Phaser scene: the variants only use scene.add.image(). */
export function fakeScene(): Phaser.Scene {
    return { add: { image: () => new FakeImage() } } as unknown as Phaser.Scene;
}