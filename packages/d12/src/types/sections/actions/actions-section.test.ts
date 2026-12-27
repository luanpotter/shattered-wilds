import { describe, expect, it } from 'vitest';

import { CharacterSheet } from '../../character/character-sheet.js';
import { PrimaryWeaponType, WeaponMode, WeaponModeOption } from '../../character/equipment.js';
import { Action, ACTIONS, ActionType } from '../../core/actions.js';
import { ATTACK_SETUPS, SelectedSetup } from '../../core/attack-setups.js';
import { CharacterClass } from '../../core/classes.js';
import { PassiveCoverType } from '../../core/cover.js';
import { Trait } from '../../core/traits.js';
import { StatType } from '../../stats/stat-type.js';
import { Bonus, Distance } from '../../stats/value.js';
import { ActionRowCheckBox } from '../common/action-row.js';
import { ActionsSection, ActionTabInputValues } from './actions-section.js';

const fighter = CharacterSheet.from({ name: 'Fighter', class: CharacterClass.Fighter });
// Has the Refined Aiming feat, and a Finesse of +1
const marksman = CharacterSheet.from({ name: 'Marksman', class: CharacterClass.Marksman });

const buildWeapon = (type: PrimaryWeaponType): WeaponModeOption => {
	const item = WeaponMode.simple({ name: type, type, bonus: Bonus.of(2), range: Distance.of(12) });
	return new WeaponModeOption({ item, mode: item.modes[0] as WeaponMode });
};

const bow = buildWeapon(PrimaryWeaponType.Ranged);
const sword = buildWeapon(PrimaryWeaponType.HeavyMelee);

interface AttackOptions {
	sheet?: CharacterSheet;
	weapon: WeaponModeOption;
	setup?: SelectedSetup;
	range?: number;
}

/** The first roll of an action, as shown in the sheet. */
const getAttack = (action: Action, { sheet = fighter, weapon, setup = 'None', range = 0 }: AttackOptions) => {
	const { tabs } = ActionsSection.create({
		characterId: 'test',
		characterSheet: sheet,
		showAll: true,
		inputValues: new ActionTabInputValues({
			selectedWeaponMode: weapon,
			selectedSetup: setup,
			selectedRangeValue: range,
			selectedDefenseRealm: StatType.Body,
			selectedPassiveCover: PassiveCoverType.None,
			heightIncrements: 0,
			selectedArmor: 'None',
			selectedShield: 'None',
		}),
		update: () => {},
	});
	const { cost, boxes } = tabs[ActionType.Attack].actions.find(row => row.title === ACTIONS[action].name)!;
	const { check } = boxes[0]!.data as ActionRowCheckBox;
	const modifiers = check.statModifier.appliedModifiers;
	return {
		name: check.descriptor,
		stat: check.name,
		costs: cost!.actionCosts.map(e => e.shortDescription).join(', '),
		setupBonus: modifiers.find(m => m.name === (setup === 'None' ? '' : ACTIONS[setup].name))?.value.value ?? 0,
		rangePenalty: modifiers.find(m => m.name.includes('Range Increment'))?.value.value ?? 0,
	};
};

describe('setups', () => {
	it('have the Setup trait, and are not attacks themselves', () => {
		const setups = Object.values(ACTIONS).filter(action => action.traits.includes(Trait.Setup));
		expect(new Set(setups.map(action => action.key))).toEqual(new Set(Object.keys(ATTACK_SETUPS)));
		expect(setups.filter(action => action.traits.includes(Trait.BodyAttack))).toEqual([]);
	});

	it('add their cost and bonus to the attack', () => {
		const strike = { name: 'Strike', stat: 'STR', costs: '2 AP', setupBonus: 0 };
		expect(getAttack(Action.Strike, { weapon: sword })).toMatchObject(strike);
		expect(getAttack(Action.Strike, { weapon: sword, setup: Action.Steady })).toMatchObject({
			name: 'Steady + Strike',
			stat: 'STR',
			costs: '3 AP, 1 FP',
			setupBonus: 3,
		});
		expect(getAttack(Action.Strike, { weapon: sword, setup: Action.OpportunityAttack })).toMatchObject({
			costs: '2 AP',
			setupBonus: 0,
		});
	});

	it('Charge uses Muscles, with a bonus only for Shove', () => {
		const charge = { weapon: sword, setup: Action.Charge } as const;
		expect(getAttack(Action.Shove, charge)).toMatchObject({ stat: 'Muscles', costs: '3 AP', setupBonus: 3 });
		expect(getAttack(Action.Strike, charge)).toMatchObject({ stat: 'Muscles', costs: '4 AP', setupBonus: 0 });
	});

	it('do not change attacks that are not Body Attacks', () => {
		expect(getAttack(Action.Demoralize, { weapon: sword, setup: Action.Steady })).toMatchObject({
			name: 'Demoralize',
			stat: 'Speechcraft',
			costs: '1 AP',
			setupBonus: 0,
		});
	});

	it('are ignored if the weapon cannot be used with them', () => {
		expect(getAttack(Action.Strike, { weapon: bow, setup: Action.Steady })).toMatchObject({
			name: 'Strike',
			costs: '2 AP',
		});
	});
});

describe('ranged attacks', () => {
	it.each([
		{ range: 12, normal: 0, aimed: 0 },
		{ range: 20, normal: -3, aimed: 0 },
		{ range: 30, normal: -6, aimed: -3 },
	])('at $range hexes, Aim takes one less range increment', ({ range, normal, aimed }) => {
		const attack = { weapon: bow, range };
		expect(getAttack(Action.Strike, attack)).toMatchObject({ stat: 'DEX', rangePenalty: normal });
		expect(getAttack(Action.Strike, { ...attack, setup: Action.Aim })).toMatchObject({
			stat: 'Finesse',
			rangePenalty: aimed,
		});
	});

	it('Refined Aiming adds Finesse to the base range, only with Aim', () => {
		expect(marksman.getStatTree().getModifier(StatType.Finesse).value.value).toBe(1);

		// The base range goes from 12 to 13, so 26 hexes is one increment past it instead of two
		const aim = { weapon: bow, setup: Action.Aim } as const;
		expect(getAttack(Action.Strike, { ...aim, range: 26 }).rangePenalty).toBe(-3);
		expect(getAttack(Action.Strike, { ...aim, sheet: marksman, range: 26 }).rangePenalty).toBe(0);
		expect(getAttack(Action.Strike, { ...aim, sheet: marksman, range: 27 }).rangePenalty).toBe(-3);
		expect(getAttack(Action.Strike, { weapon: bow, sheet: marksman, range: 26 }).rangePenalty).toBe(-6);
	});
});
