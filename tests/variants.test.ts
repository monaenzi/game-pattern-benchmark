/**
 * Checks if optimized variants run exactly the same scenario as the
 * baseline
 */
import { describe, expect, it } from 'vitest';
import type { ScenarioConfig } from '../src/config';
import { FIXED_DT } from '../src/scenario/rules';
import { BaselineVariant } from '../src/variants/baseline';
import { ObjectPoolVariant } from '../src/variants/objectPool';
import type { StepStats, Variant } from '../src/variants/Variant';
import { fakeScene } from './fakeScene';

const CONFIG: ScenarioConfig = { variant: 'baseline', count: 500, seed: 42, hud: false };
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

describe('ObjectPoolVariant', () => {
    it('produces the same results as the baseline', () => {
        expect(run(new ObjectPoolVariant())).toEqual(run(new BaselineVariant()));
    });
});

describe('test setup', () => {
    it('has hits to compare, so the comparison above is meaningful', () => {
        const totalHits = run(new BaselineVariant()).reduce((sum, s) => sum + s.hits, 0);
        expect(totalHits).toBeGreaterThan(0);
    });
});