/**
 * Runs every variant at every object count several times in a headless
 * Chromium and prints the step time statistics.
 *
 * In another terminal first:
 *   npm run build
 *   npm run preview
 * Then:
 *   npm run bench            (full measurement)
 *   npm run bench -- --quick (short test run)
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';

const BASE_URL = 'http://localhost:4173';
const VARIANTS = ['baseline', 'object-pool', 'spatial-partition'];

const quick = process.argv.includes('--quick');
const COUNTS = quick ? [100, 1000, 5000] : [100, 500, 1000, 2500, 5000, 10000];
const RUNS = quick ? 1 : 10;
const WARMUP = 120;
const FRAMES = 600;
const SEED = 42;

interface Result {
    variant: string;
    count: number;
    run: number;
    meanMs: number;
    medianMs: number;
    p95Ms: number;
    p99Ms: number;
    maxMs: number;
    meanHeapMb: number;
    peakHeapMb: number;
    allocatedKbPerFrame: number;
    heapDrops: number;
}

/** Returns the value that p percent of the measurements are faster than or equal to */
function percentile(sorted: number[], p: number): number {
    const index = Math.max(0, Math.ceil((p / 100) * sorted.length) - 1);
    return sorted[index];
}

/** Rounds a time in milliseconds to three decimals, removing digits that the timer can't measure */
function round(ms: number): number {
    return Math.round(ms * 1000) / 1000;
}

function summarize(stepTimes: number[]) {
    const sorted = [...stepTimes].sort((a, b) => a - b);
    const mean = stepTimes.reduce((sum, t) => sum + t, 0) / stepTimes.length;
    return {
        meanMs: round(mean),
        medianMs: round(percentile(sorted, 50)),
        p95Ms: round(percentile(sorted, 95)),
        p99Ms: round(percentile(sorted, 99)),
        maxMs: round(sorted[sorted.length - 1]),
    };
}

/** Turns the heap size per frame into memory statistics */
function summarizeHeap(heapSamples: number[]) {
    let allocated = 0;
    let drops = 0;

    for (let i = 1; i < heapSamples.length; i++) {
        const change = heapSamples[i] - heapSamples[i - 1];
        if (change > 0) {
            allocated += change;
        } else if (change < 0) {
            drops++;
        }
    }

    const mean = heapSamples.reduce((sum, h) => sum + h, 0) / heapSamples.length;
    const peak = Math.max(...heapSamples);
    const MB = 1024 * 1024;

    return {
        meanHeapMb: round(mean / MB),
        peakHeapMb: round(peak / MB),
        allocatedKbPerFrame: round(allocated / heapSamples.length / 1024),
        heapDrops: drops,
    };
}

const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] });
const results: Result[] = [];

for (let run = 1; run <= RUNS; run++) {
    for (const count of COUNTS) {
        for (const variant of VARIANTS) {
            const context = await browser.newContext();
            const page = await context.newPage();

            const url = `${BASE_URL}/?variant=${variant}&count=${count}&seed=${SEED}&hud=0&warmup=${WARMUP}&frames=${FRAMES}`;
            await page.goto(url);

            await page.waitForFunction(() => (window as any).benchmark?.done === true, null, { timeout: 0 });
            const { stepTimes, heapSamples } = await page.evaluate(() => ({
                stepTimes: (window as any).benchmark.stepTimes as number[],
                heapSamples: (window as any).benchmark.heapSamples as number[],
            }));

            await context.close();

            const result: Result = { variant, count, run, ...summarize(stepTimes),  ...summarizeHeap(heapSamples) };
            results.push(result);
            console.log(`run ${run}/${RUNS}  ${variant.padEnd(17)} ${String(count).padStart(5)}  mean ${result.meanMs} ms  p99 ${result.p99Ms} ms`);
        }
    }
}

const browserVersion = browser.version();
await browser.close();
console.table(results);

const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
const baseName = `results/${stamp}${quick ? '-quick' : ''}`;
await mkdir('results', { recursive: true });

const columns = Object.keys(results[0]) as (keyof Result)[];
const lines = [columns.join(','), ...results.map((r) => columns.map((c) => r[c]).join(','))];
await writeFile(`${baseName}.csv`, lines.join('\n') + '\n');

const environment = {
    date: new Date().toISOString(),
    quick,
    browser: `Chromium ${browserVersion}`,
    node: process.version,
    os: `${os.type()} ${os.release()}`,
    cpu: os.cpus()[0]?.model,
    variants: VARIANTS,
    counts: COUNTS,
    runs: RUNS,
    warmupFrames: WARMUP,
    measuredFrames: FRAMES,
    seed: SEED,
};
await writeFile(`${baseName}.json`, JSON.stringify(environment, null, 2) + '\n');

console.log(`Saved ${results.length} results to ${baseName}.csv`);