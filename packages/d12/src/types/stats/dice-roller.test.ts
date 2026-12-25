import { describe, expect, it } from 'vitest';

import { Check, CheckMode, CheckNature, StatTree, StatType } from '../types.js';
import { DiceRoller } from './dice-roller.js';

const check = new Check({
	mode: CheckMode.Static,
	nature: CheckNature.Active,
	descriptor: 'Test',
	statModifier: StatTree.build({}, []).getModifier(StatType.Finesse),
});

/** Rolls the given values, in order: two base dice, then the Extra Die and the Luck Die. */
const roll = async ({ values, extra, luck }: { values: number[]; extra?: number; luck?: number }) => {
	const roller = new DiceRoller(async () => ({ values, context: undefined }));
	return roller.roll({
		characterName: 'Test',
		check,
		targetDC: undefined,
		extra: extra === undefined ? undefined : { name: 'WIS', value: extra },
		luck: luck === undefined ? undefined : { value: luck },
	});
};

describe('DiceRoller', () => {
	it('only counts the Extra Die if it is equal to or below the attribute', async () => {
		expect((await roll({ values: [2, 3, 5], extra: 6 })).selectedDice).toEqual([5, 3]);
		expect((await roll({ values: [2, 3, 5], extra: 5 })).selectedDice).toEqual([5, 3]);
		expect((await roll({ values: [2, 3, 5], extra: 4 })).selectedDice).toEqual([3, 2]);
	});

	it('only counts the Luck Die if it is equal to or below Fortune', async () => {
		expect((await roll({ values: [2, 3, 5], luck: 6 })).selectedDice).toEqual([5, 3]);
		expect((await roll({ values: [2, 3, 5], luck: 5 })).selectedDice).toEqual([5, 3]);
		expect((await roll({ values: [2, 3, 5], luck: 4 })).selectedDice).toEqual([3, 2]);
	});

	it('checks the Extra Die and the Luck Die against their own values', async () => {
		expect((await roll({ values: [1, 2, 5, 6], extra: 5, luck: 5 })).selectedDice).toEqual([5, 2]);
		expect((await roll({ values: [1, 2, 6, 5], extra: 5, luck: 5 })).selectedDice).toEqual([5, 2]);
	});

	it('uses invalid dice for crits and auto fails', async () => {
		expect((await roll({ values: [2, 3, 12], luck: 1 })).critModifiers).toBe(6);
		expect((await roll({ values: [1, 3, 1], luck: 0 })).autoFail).toBe(true);
	});
});
