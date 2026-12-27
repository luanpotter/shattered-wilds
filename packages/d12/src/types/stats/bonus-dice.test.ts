import { describe, expect, it } from 'vitest';

import { BonusDice, Check, CheckMode, CheckNature, DerivedStatType, StatTree, StatType } from '../types.js';

const createCheck = (statType: StatType | DerivedStatType, nature = CheckNature.Active) => {
	const statModifier = StatTree.build({}, []).getModifier(statType);
	return new Check({ mode: CheckMode.Static, nature, descriptor: 'Test', statModifier });
};

describe('BonusDice', () => {
	it.each(Object.values(CheckNature))('allows the Extra Die for %s skill checks, with other attributes', nature => {
		const attributes = BonusDice.getExtraAttributes(createCheck(StatType.Finesse, nature));
		expect(attributes).toHaveLength(StatType.attributes.length - 2);
		expect(attributes).not.toContain(StatType.DEX);
		expect(attributes).not.toContain(StatType.LCK);
	});

	it.each([StatType.DEX, StatType.Body, DerivedStatType.Initiative])(
		'does not allow the Extra Die if it is not for a skill',
		statType => {
			expect(BonusDice.getExtraAttributes(createCheck(statType))).toEqual([]);
		},
	);

	it('allows the Luck Die for active checks only', () => {
		expect(BonusDice.canUseLuck(createCheck(StatType.Finesse))).toBe(true);
		expect(BonusDice.canUseLuck(createCheck(StatType.DEX))).toBe(true);
		expect(BonusDice.canUseLuck(createCheck(StatType.Finesse, CheckNature.Resisted))).toBe(false);
	});

	it('does not allow the Luck Die for luck itself', () => {
		expect(BonusDice.canUseLuck(createCheck(StatType.LCK))).toBe(false);
		expect(BonusDice.canUseLuck(createCheck(StatType.Fortune))).toBe(false);
	});
});
