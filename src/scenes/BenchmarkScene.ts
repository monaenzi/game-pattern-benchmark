import Phaser from 'phaser';
import type { ScenarioConfig } from '../config';
import { FIXED_DT } from '../scenario/rules';
import { createVariant } from '../variants';
import type { StepStats, Variant } from '../variants/Variant';
import { createTextures } from './textures';

interface ChromePerformance extends Performance {
    memory?: { usedJSHeapSize: number };
}

/** States exposed on window so measurement scripts can read it */
export interface BenchmarkState {
    config: ScenarioConfig;
    frame: number;
    last: StepStats | null;
    stepTimes: number[] | null;
    done: boolean;
    heapSamples: number[] | null;
}

declare global {
    interface Window {
        benchmark?: BenchmarkState;
    }
}

export class BenchmarkScene extends Phaser.Scene {
    private config!: ScenarioConfig;
    private variant!: Variant;
    private hud?: Phaser.GameObjects.Text;
    private frame = 0;
    private totalHits = 0;
    private samples!: Float64Array;
    private heapSamples!: Float64Array;
    private measured = 0;


    constructor() {
        super('benchmark');
    }

    init(config: ScenarioConfig): void {
        this.config = config;
    }
    
    create(): void {
        createTextures(this);

        this.variant = createVariant(this.config.variant);
        this.variant.create(this, this.config);
        this.samples = new Float64Array(this.config.frames);
        this.heapSamples = new Float64Array(this.config.frames);

        if (this.config.hud) {
           this.hud = this.add
            .text(8, 8, '', {fontFamily: 'monospace', fontSize: '14px', color: '#ffffff'})
            .setDepth(1000)
            .setBackgroundColor('#000000aa')
            .setPadding(6);
        }
        window.benchmark = { config: this.config, frame: 0, last: null, stepTimes: null, heapSamples: null, done: false };
    }
    
    update(): void {
        const start = performance.now();
        const stats = this.variant.step(FIXED_DT);
        const duration = performance.now() - start;
        this.frame++;

        if (this.frame > this.config.warmup && this.measured < this.config.frames) {
            this.samples[this.measured] = duration;
            this.heapSamples[this.measured] = (performance as ChromePerformance).memory?.usedJSHeapSize ?? 0;
            this.measured++;

            if (this.measured === this.config.frames) {
                window.benchmark!.stepTimes = Array.from(this.samples);
                window.benchmark!.heapSamples = Array.from(this.heapSamples);
                window.benchmark!.done = true;
            }
        }

        this.totalHits += stats.hits;

        window.benchmark!.frame = this.frame;
        window.benchmark!.last = stats;

        // only updates 4 times per second
        if (this.hud && this.frame % 15 === 0) {
            this.hud.setText([
                `variant ${this.variant.name}`,
                `fps ${this.game.loop.actualFps.toFixed(1)}`,
                `enemies ${stats.enemies}`,
                `shots ${stats.projectiles}`,
                `checks ${stats.collisionChecks}`,
                `hits ${this.totalHits}`,
                `sprites ${this.children.length}`, //should always be one more than than enemies+projectiles because of hud
                `measured ${this.measured}/${this.config.frames}`,
            ]);
        }
    }
}