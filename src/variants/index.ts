import type { VariantName } from '../config';
import { BaselineVariant } from './baseline';
import { ObjectPoolVariant } from './objectPool';
import { SpatialPartitionVariant } from './spatialPartition';
import type { Variant } from './Variant';

/** All available variants. Rest is added later */
const FACTORIES: Record<VariantName, () => Variant> = {
    baseline: () => new BaselineVariant(),
    'object-pool': () => new ObjectPoolVariant(),
    'spatial-partition': () => new SpatialPartitionVariant(),
};

/** Creates the variant with the given name. */
export function createVariant(name: VariantName): Variant {
    return FACTORIES[name]();
}