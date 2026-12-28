import { describe, expect, it } from 'vitest';

import { CharacterSheet } from '../../character/character-sheet.js';
import { BASIC_EQUIPMENT, BasicEquipmentType, Equipment } from '../../character/equipment.js';
import { PredefinedArcaneSpell } from '../../core/arcane.js';
import { CharacterClass } from '../../core/classes.js';
import { Resource } from '../../stats/resources.js';
import { ActionRowCheckBox } from '../common/action-row.js';
import { ArcaneSection, ArcaneSectionDefaults, ArcaneSectionInputValues } from './arcane-section.js';

// Has a Mind of +2, and so 6 FP
const wizard = CharacterSheet.from({ name: 'Wizard', class: CharacterClass.Wizard, Level: '2', Mind: '1' });

const focusCosts = (castingTimeName: string): string[] => {
	const castingTime = ArcaneSection.allCastingTimeOptions.find(option => option.name === castingTimeName)!;
	const options = ArcaneSection.getFocusCostOptions({ sheet: wizard, castingTime });
	return options.map(option => `${option.name}: ${option.modifier.description}`);
};

const withItems = (...types: BasicEquipmentType[]): CharacterSheet => {
	const items = types.map(type => BASIC_EQUIPMENT[type].generator().copyWith({ isEquipped: true }));
	return CharacterSheet.from({ ...wizard.toProps(), ...new Equipment(items).toProps() });
};

const getDefaults = (sheet: CharacterSheet) => ArcaneSectionDefaults.createDefaultInputValues(sheet);

const getWarnings = (sheet: CharacterSheet, changes: Partial<ArcaneSectionInputValues> = {}): string[] => {
	const inputValues = { ...getDefaults(sheet), ...changes };
	return ArcaneSection.create({ characterId: 'wizard', sheet, inputValues }).componentWarnings;
};

describe('ArcaneSection', () => {
	it('allows as much FP as the AP used, at +1 for each extra one', () => {
		expect(focusCosts('1 AP')).toEqual(['1 FP: +0']);
		expect(focusCosts('2 AP')).toEqual(['1 FP: +0', '2 FP: +1']);
		expect(focusCosts('4 AP')).toEqual(['1 FP: +0', '2 FP: +1', '3 FP: +2', '4 FP: +3']);
	});

	it('allows all the FP of the character for a Ritual', () => {
		expect(wizard.getResource(Resource.FocusPoint).max).toBe(6);
		expect(focusCosts('Ritual')).toHaveLength(6);
		expect(focusCosts('Ritual').at(-1)).toBe('6 FP: +5');
	});

	it('starts with the best components that the caster can use', () => {
		const { PuzzleGearBox, Wand } = BasicEquipmentType;
		const { selectedSomaticComponent, selectedFocalComponent } = getDefaults(withItems(PuzzleGearBox, Wand));
		expect(selectedSomaticComponent!.name).toBe('Basic Gesturing');
		expect(selectedFocalComponent!.name).toBe('Wand');
	});

	it('warns about components meant for other casters', () => {
		const sheet = withItems(BasicEquipmentType.PuzzleGearBox);
		const gearBox = ArcaneSection.getComponentsForFlavor(sheet).Somatic!.at(-1)!;
		expect(getWarnings(sheet)).toEqual([]);
		expect(getWarnings(sheet, { selectedSomaticComponent: gearBox })).toEqual([
			'Puzzle Gear Box: only Mechanists can use tools',
		]);
	});

	it('has a DC for all spells but the attacks', () => {
		const { spells } = ArcaneSection.create({ characterId: 'wizard', sheet: wizard, inputValues: getDefaults(wizard) });
		const getDC = (name: PredefinedArcaneSpell): number | undefined => {
			const { data } = spells.find(({ title }) => title === name)!.boxes.at(-1)!;
			return (data as ActionRowCheckBox).targetDC;
		};
		expect(getDC(PredefinedArcaneSpell.MageHand)).toBe(15);
		expect(getDC(PredefinedArcaneSpell.MagicShove)).toBeUndefined();
		expect(getDC(PredefinedArcaneSpell.RockSmash)).toBeUndefined();
	});

	it('warns about spells without any component', () => {
		const noComponents = {
			selectedSomaticComponent: ArcaneSection.getComponentsForFlavor(wizard).Somatic![0]!,
			selectedVerbalComponent: null,
			selectedFocalComponent: null,
		};
		expect(getWarnings(wizard, noComponents)).toEqual(['Every spell needs at least one component']);
	});
});
