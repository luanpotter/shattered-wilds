import { describe, expect, it } from 'vitest';

import { Resource, ResourceCost } from './resources.js';

const ap = (amount: number) => new ResourceCost({ resource: Resource.ActionPoint, amount });
const sp = (amount: number) => new ResourceCost({ resource: Resource.SpiritPoint, amount });

describe('ResourceCost.combine', () => {
	it('adds up the costs of the same resource', () => {
		expect(ResourceCost.combine([ap(2), sp(1), sp(2)])).toEqual([ap(2), sp(3)]);
	});

	it('is empty without costs', () => {
		expect(ResourceCost.combine([])).toEqual([]);
	});
});
