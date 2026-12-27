import { describe, expect, it } from 'vitest';

import { CharacterSheet } from '../../character/character-sheet.js';
import { BASIC_EQUIPMENT, BasicEquipmentType, Equipment } from '../../character/equipment.js';
import { Action } from '../../core/actions.js';
import { Trait } from '../../core/traits.js';
import { Defenses } from './defenses.js';

const buildSheet = (...types: BasicEquipmentType[]) => {
	const items = types.map(type => BASIC_EQUIPMENT[type].generator().copyWith({ isEquipped: true }));
	return CharacterSheet.from({ name: 'Defender', equipment: new Equipment(items).toProp() });
};

const getNames = (action: Action, traits: Trait[], sheet = buildSheet()) => {
	return Defenses.getOptions(sheet, { action, traits }).map(({ name }) => name);
};

describe('defenses', () => {
	it('against Basic Attacks depend on the attack and the equipment', () => {
		const melee = [Trait.Melee, Trait.BasicAttack];
		const ranged = [Trait.Ranged, Trait.BasicAttack];
		const shielded = buildSheet(BasicEquipmentType.SmallShield);
		expect(getNames(Action.Strike, melee)).toEqual(['Basic Defense', 'Dodge']);
		expect(getNames(Action.Strike, ranged)).toEqual(['Basic Defense', 'Dodge', 'Take Cover']);
		expect(getNames(Action.Strike, melee, shielded)).toEqual(['Basic Defense', 'Shield Block', 'Dodge']);
	});

	it('against Special Attacks are specific Skills', () => {
		const traits = [Trait.Melee, Trait.SpecialAttack];
		expect(getNames(Action.Trip, traits)).toEqual(['Stance']);
		expect(getNames(Action.Disarm, traits)).toEqual(['Muscles', 'Finesse']);
	});
});

describe('held items', () => {
	it('are the ones that can be dropped', () => {
		const { Dagger, LeatherArmor, SmallShield } = BasicEquipmentType;
		const { equipment } = buildSheet(Dagger, LeatherArmor, SmallShield);
		const [dagger, shield] = equipment.heldItems();
		expect([dagger!.name, shield!.name]).toEqual(['Dagger', 'Small Shield']);
		expect(equipment.unequip(dagger!).heldItems()).toEqual([shield]);
	});
});
