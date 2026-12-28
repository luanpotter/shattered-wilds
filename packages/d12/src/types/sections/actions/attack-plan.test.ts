import { describe, expect, it } from 'vitest';

import { Revia } from '../../../predefined/characters/revia.js';
import { CharacterSheet } from '../../character/character-sheet.js';
import { Equipment, PrimaryWeaponType, WeaponMode } from '../../character/equipment.js';
import { Action, ACTIONS } from '../../core/actions.js';
import { AttackSetups } from '../../core/attack-setups.js';
import { Attacks } from '../../core/attacks.js';
import { CharacterClass } from '../../core/classes.js';
import { PassiveCoverType } from '../../core/cover.js';
import { Trait } from '../../core/traits.js';
import { DerivedStatType } from '../../stats/derived-stat.js';
import { StatType } from '../../stats/stat-type.js';
import { Bonus, Distance } from '../../stats/value.js';
import { AttackChoices, AttackPlan } from './attack-plan.js';

const buildWeapon = (type: PrimaryWeaponType, range: number) => {
	const modeTraits = type === PrimaryWeaponType.Ranged ? [Trait.Concentrate] : [];
	const item = WeaponMode.simple({ name: type, type, bonus: Bonus.of(2), range: Distance.of(range), modeTraits });
	item.isEquipped = true;
	return item;
};

const equipment = new Equipment([
	buildWeapon(PrimaryWeaponType.HeavyMelee, 1),
	buildWeapon(PrimaryWeaponType.Ranged, 12),
]).toProps();
const UNARMED = 0;
const SWORD = 1;
const BOW = 2;

const fighter = CharacterSheet.from({ name: 'Fighter', class: CharacterClass.Fighter, ...equipment });
// Has the Refined Aiming feat, and a Finesse of +1
const marksman = CharacterSheet.from({ name: 'Marksman', class: CharacterClass.Marksman, ...equipment });

const plan = (choices: Partial<AttackChoices>, sheet = fighter) => {
	return new AttackPlan(sheet, {
		weaponIndex: SWORD,
		action: Action.Strike,
		setup: 'None',
		cover: PassiveCoverType.None,
		heightIncrements: 0,
		...choices,
	});
};

const getCosts = ({ costs }: AttackPlan) => costs.map(cost => cost.shortDescription).join(', ');

const getModifier = ({ check }: AttackPlan, name: string): number => {
	return check.statModifier.appliedModifiers.find(modifier => modifier.name.includes(name))?.value.value ?? 0;
};

describe('setups', () => {
	it('are not attacks themselves, and are the only ones with a setup effect', () => {
		const actions = Object.values(ACTIONS);
		const setups = actions.filter(AttackSetups.isSetup);
		expect(setups.filter(setup => Attacks.isAttack(setup) || Attacks.isBodyAttack(setup))).toEqual([]);
		expect(setups).toEqual(expect.arrayContaining(actions.filter(action => action.setupEffect)));
	});

	it('add their cost and bonus to the attack', () => {
		const strike = plan({});
		expect([strike.name, strike.check.name, getCosts(strike)]).toEqual(['Strike', 'STR', '2 AP']);

		const steady = plan({ setup: Action.Steady });
		expect([steady.name, steady.check.name, getCosts(steady)]).toEqual(['Steady + Strike', 'STR', '3 AP, 1 FP']);
		expect(steady.check.descriptor).toBe('Steady + Strike');
		expect(getModifier(steady, 'Steady')).toBe(3);

		expect(getCosts(plan({ setup: Action.OpportunityAttack }))).toBe('2 AP');
	});

	it('Charge uses Muscles, with a bonus only for Shove', () => {
		const shove = plan({ setup: Action.Charge, action: Action.Shove });
		expect([shove.check.name, getCosts(shove), getModifier(shove, 'Charge')]).toEqual(['Muscles', '3 AP', 3]);

		const strike = plan({ setup: Action.Charge });
		expect([strike.check.name, getCosts(strike), getModifier(strike, 'Charge')]).toEqual(['Muscles', '4 AP', 0]);
	});

	it('are only for attacks that use a weapon', () => {
		const demoralize = plan({ setup: Action.Steady, action: Action.Demoralize });
		expect(demoralize).toMatchObject({ name: 'Demoralize', setup: 'None', options: { setups: ['None'] } });
		expect([demoralize.check.name, getCosts(demoralize)]).toEqual(['Speechcraft', '1 AP']);
	});
});

describe('weapons', () => {
	it('clear the choices that they cannot be used for', () => {
		expect(plan({ weaponIndex: BOW, setup: Action.Steady, action: Action.Trip })).toMatchObject({
			setup: 'None',
			action: Action.Strike,
		});
	});

	it('are switched if they cannot be used for what was clicked', () => {
		const start = { weaponIndex: SWORD, action: Action.Strike } as const;
		expect(AttackPlan.start(fighter, start).weaponIndex).toBe(SWORD);
		expect(AttackPlan.start(fighter, { ...start, setup: Action.Aim }).weaponIndex).toBe(BOW);
		expect(AttackPlan.start(fighter, { weaponIndex: BOW, action: Action.Trip }).weaponIndex).toBe(SWORD);
		expect(AttackPlan.start(fighter, { weaponIndex: UNARMED, action: Action.Trip }).weaponIndex).toBe(UNARMED);
	});

	it('start with the first equipped one, if any', () => {
		expect(AttackPlan.start(fighter, {}).weaponIndex).toBe(SWORD);
		expect(AttackPlan.start(CharacterSheet.from({ name: 'Unarmed' }), {}).weaponIndex).toBe(UNARMED);
	});
});

describe('ranged attacks', () => {
	const getRangePenalty = (choices: Partial<AttackChoices>, sheet = fighter) => {
		return getModifier(plan({ weaponIndex: BOW, ...choices }, sheet), 'Range Increment');
	};

	it('are within the range of the weapon by default', () => {
		expect(plan({ weaponIndex: BOW })).toMatchObject({ isRanged: true, range: 12 });
		expect(getRangePenalty({})).toBe(0);
	});

	it.each([
		{ range: 12, normal: 0, aimed: 0 },
		{ range: 20, normal: -3, aimed: 0 },
		{ range: 30, normal: -6, aimed: -3 },
	])('at $range hexes, Aim takes one less range increment', ({ range, normal, aimed }) => {
		expect(getRangePenalty({ range })).toBe(normal);
		expect(getRangePenalty({ range, setup: Action.Aim })).toBe(aimed);
	});

	it('Refined Aiming adds Finesse to the base range, only with Aim', () => {
		expect(marksman.getStatTree().getModifier(StatType.Finesse).value.value).toBe(1);

		// The base range goes from 12 to 13, so 26 hexes is one increment past it instead of two
		const setup = Action.Aim;
		expect(getRangePenalty({ setup, range: 26 })).toBe(-3);
		expect(getRangePenalty({ setup, range: 26 }, marksman)).toBe(0);
		expect(getRangePenalty({ setup, range: 27 }, marksman)).toBe(-3);
		expect(getRangePenalty({ range: 26 }, marksman)).toBe(-6);
	});

	it('are changed by cover and height, unlike melee ones', () => {
		const choices = { cover: PassiveCoverType.Standard, heightIncrements: 1 };
		const bow = plan({ weaponIndex: BOW, ...choices });
		expect(getModifier(bow, 'Cover')).toBeLessThan(0);
		expect(getModifier(bow, 'Height')).toBe(3);

		expect(plan(choices).check.modifierValue).toEqual(plan({}).check.modifierValue);
	});
});

describe('melee attacks', () => {
	it('cannot reach past the range of the weapon', () => {
		expect(plan({ range: 1 }).error).toBeUndefined();
		expect(plan({ range: 2 }).error).toBe('Out of reach: 2 hexes away, but can only reach 1');
		expect(getModifier(plan({ range: 2 }), 'Range Increment')).toBe(0);
		expect(plan({ weaponIndex: BOW, range: 20 }).error).toBeUndefined();
		expect(plan({ action: Action.Demoralize, range: 20 }).error).toBeUndefined();
	});

	it('reach further after a Charge', () => {
		const movement = fighter.getStatTree().getDistance(DerivedStatType.Movement).value.value;
		const reach = movement + 1 + 1; // Charge moves 1 more hex, and the sword reaches the next one
		expect(plan({ setup: Action.Charge, range: reach }).error).toBeUndefined();
		expect(plan({ setup: Action.Charge, range: reach + 1 }).error).toBeDefined();
	});

	it('cannot Charge an adjacent target', () => {
		const setup = Action.Charge;
		expect(plan({ setup, range: 1 }).error).toBe('Too close to Charge: must be at least 2 hexes away');
		expect(plan({ setup, range: 2 }).error).toBeUndefined();
		expect(plan({ setup }).error).toBeUndefined(); // the distance is not known
	});
});

describe('traits', () => {
	it('come from the setup, the attack and the weapon', () => {
		const basic = [Trait.BodyAttack, Trait.BasicAttack];
		expect(plan({}).traits).toEqual([Trait.Melee, ...basic]);
		expect(plan({ setup: Action.Steady }).traits).toEqual([Trait.Melee, ...basic, Trait.Concentrate]);
		expect(plan({ weaponIndex: BOW }).traits).toEqual([Trait.Ranged, ...basic, Trait.Concentrate]);
		expect(plan({ action: Action.Demoralize }).traits).toEqual(ACTIONS[Action.Demoralize].traits);
	});

	it('are only Ranged for a Stun with Pinning Shot', () => {
		const stun = plan({ weaponIndex: UNARMED + 1, action: Action.Stun }, Revia);
		expect(stun.name).toBe('Stun');
		expect(stun.traits).toEqual([Trait.Ranged, Trait.BodyAttack, Trait.BasicAttack, Trait.Concentrate]);
	});
});
