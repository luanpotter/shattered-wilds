import { describe, expect, it } from 'vitest';

import { CharacterSheet } from '../../character/character-sheet.js';
import { PrimaryWeaponType, WeaponMode, WeaponModeOption } from '../../character/equipment.js';
import { Action, ActionCheckParameter, ACTIONS } from '../../core/actions.js';
import { CharacterClass } from '../../core/classes.js';
import { PassiveCoverType } from '../../core/cover.js';
import { CheckFactory } from '../../engine/check-factory.js';
import { StatType } from '../../stats/stat-type.js';
import { Bonus, Distance } from '../../stats/value.js';
import { ActionTabInputValues, ActionTabParameterCalculator } from './actions-section.js';

const fighter = CharacterSheet.from({ name: 'Fighter', class: CharacterClass.Fighter });
// Has the Refined Aiming feat, and a Finesse of +1
const marksman = CharacterSheet.from({ name: 'Marksman', class: CharacterClass.Marksman });

const buildBow = (): WeaponModeOption => {
	const item = WeaponMode.simple({
		name: 'Bow',
		type: PrimaryWeaponType.Ranged,
		bonus: Bonus.of(2),
		range: Distance.of(12),
	});
	return new WeaponModeOption({ item, mode: item.modes[0] as WeaponMode });
};

const attackWithBow = (characterSheet: CharacterSheet, action: Action, range: number) => {
	const parameter = ACTIONS[action].parameters.find(p => p instanceof ActionCheckParameter)!;
	const inputValues = new ActionTabInputValues({
		selectedWeaponMode: buildBow(),
		selectedRangeValue: range,
		selectedDefenseRealm: StatType.Body,
		selectedPassiveCover: PassiveCoverType.None,
		heightIncrements: 0,
		selectedArmor: 'None',
		selectedShield: 'None',
	});
	const check = ActionTabParameterCalculator.computeCheck({
		checkFactory: new CheckFactory({ characterSheet }),
		action: ACTIONS[action],
		parameter,
		inputValues,
	});
	const rangePenalty = check.statModifier.appliedModifiers.find(m => m.name.includes('Range Increment'));
	return { stat: check.name, rangePenalty: rangePenalty?.value.value ?? 0 };
};

describe('ranged attacks', () => {
	it.each([
		{ range: 12, strike: 0, aimedStrike: 0 },
		{ range: 20, strike: -3, aimedStrike: 0 },
		{ range: 30, strike: -6, aimedStrike: -3 },
	])('at $range hexes, Aimed Strike takes one less range increment than Strike', ({ range, strike, aimedStrike }) => {
		expect(attackWithBow(fighter, Action.Strike, range)).toEqual({ stat: 'DEX', rangePenalty: strike });
		expect(attackWithBow(fighter, Action.AimedStrike, range)).toEqual({ stat: 'Finesse', rangePenalty: aimedStrike });
	});

	it('Refined Aiming adds Finesse to the base range, only for an Aimed Strike', () => {
		expect(marksman.getStatTree().getModifier(StatType.Finesse).value.value).toBe(1);

		// The base range goes from 12 to 13, so 26 hexes is one increment past it instead of two
		expect(attackWithBow(fighter, Action.AimedStrike, 26).rangePenalty).toBe(-3);
		expect(attackWithBow(marksman, Action.AimedStrike, 26).rangePenalty).toBe(0);
		expect(attackWithBow(marksman, Action.AimedStrike, 27).rangePenalty).toBe(-3);
		expect(attackWithBow(marksman, Action.Strike, 26).rangePenalty).toBe(-6);
	});
});
