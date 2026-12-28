import { describe, expect, it } from 'vitest';

import { Consequence } from '../core/consequences.js';
import { Circumstances } from './circumstances.js';

const { Death, Exhaustion, Poisoned } = Consequence;

describe('Circumstances', () => {
	it('parses what it serializes', () => {
		const consequences = [
			{ name: Poisoned, rank: 2 },
			{ name: Death, rank: 0 },
		];
		expect(Circumstances.serialize(consequences)).toBe('Poisoned#2, Death');
		expect(Circumstances.from({ consequences: 'Poisoned#2, Death' }).consequences).toEqual(consequences);
		expect(Circumstances.serialize([])).toBeUndefined();
		expect(Circumstances.from({}).consequences).toEqual([]);
	});

	describe('adjustRank', () => {
		const consequences = [
			{ name: Death, rank: 0 },
			{ name: Exhaustion, rank: 2 },
		];

		it('changes the rank', () => {
			const expected = [
				{ name: Death, rank: 0 },
				{ name: Exhaustion, rank: 3 },
			];
			expect(Circumstances.adjustRank(consequences, Exhaustion, 1)).toEqual(expected);
		});

		it('adds a missing circumstance', () => {
			expect(Circumstances.adjustRank(consequences, Poisoned, 1)).toEqual([
				...consequences,
				{ name: Poisoned, rank: 1 },
			]);
			expect(Circumstances.adjustRank(consequences, Poisoned, -1)).toEqual(consequences);
		});

		it('removes only the circumstance that runs out of ranks', () => {
			expect(Circumstances.adjustRank(consequences, Exhaustion, -3)).toEqual([{ name: Death, rank: 0 }]);
		});
	});
});
