/**
 * Checks if optimized variants run exactly the same scenario as the
 * baseline
 */
import { describe, expect, it } from 'vitest';
import type { ScenarioConfig } from '../src/config';
import { FIXED_DT } from '../src/scenario/rules';
import { BaselineVariant } from '../src/variants/baseline';
import { ObjectPoolVariant } from '../src/variants/objectPool';
import { SpatialPartitionVariant } from '../src/variants/spatialPartition';
import type { StepStats, Variant } from '../src/variants/Variant';
import { fakeScene } from './fakeScene';

const CONFIG: ScenarioConfig = { variant: 'baseline', count: 500, seed: 42, hud: false, warmup: 0, frames: 0 };
const STEPS = 1200;

/** Runs a variant and collects the stats*/
function run(variant: Variant): StepStats[] {
    variant.create(fakeScene(), CONFIG);
    const stats: StepStats[] = [];
    for (let i = 0; i < STEPS; i++) {
        stats.push(variant.step(FIXED_DT));
    }
    return stats;
}

/** Leaves out the number of collision checks, because it is supposed to differ between variants. */
function withoutChecks(stats: StepStats[]) {
    return stats.map(({ enemies, projectiles, hits }) => ({ enemies, projectiles, hits }));
}

/** Adds up collision checks of all steps. */
function totalChecks(stats: StepStats[]): number {
    return stats.reduce((sum, s) => sum + s.collisionChecks, 0);
}

const baseline = run(new BaselineVariant());

describe('test setup', () => {
    it('has hits to compare, so the comparison below is meaningful', () => {
        const totalHits = baseline.reduce((sum, s) => sum + s.hits, 0);
        expect(totalHits).toBeGreaterThan(0);
    });
});

describe('ObjectPoolVariant', () => {
    const objectPool = run(new ObjectPoolVariant());

    it('produces the same results as the baseline', () => {
        expect(objectPool).toEqual(baseline);
    });
});

describe('SpatialPartitionVariant', () => {
    const spatial = run(new SpatialPartitionVariant());

    it('has exactly the same hits as baseline in every step', () => {
        expect(withoutChecks(spatial)).toEqual(withoutChecks(baseline));
    });

    it('has fewer collision checks than baseline', () => {
        expect(totalChecks(spatial)).toBeLessThan(totalChecks(baseline));
    });
});