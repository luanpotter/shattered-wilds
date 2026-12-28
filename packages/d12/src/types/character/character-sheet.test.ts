import { describe, expect, it } from 'vitest';

import { CharacterClass } from '../core/classes.js';
import { Feat, FEATS } from '../core/feats.js';
import { DivineSection } from '../sections/divine/divine-section.js';
import { CharacterSheet } from './character-sheet.js';

const villager = CharacterSheet.from({ name: 'Villager' });
const wizard = CharacterSheet.from({ name: 'Wizard', class: CharacterClass.Wizard });

describe('CharacterSheet', () => {
	it('allows characters without a class', () => {
		expect(villager.raceAndClass).toBe('Human');
		expect(villager.toProps()).not.toHaveProperty('class');
		expect(CharacterSheet.from(villager.toProps()).characterClass).toBeUndefined();
	});

	it('only gives class feats to those with a class', () => {
		expect(wizard.feats.hasFeat(Feat.ClassSpecialization)).toBe(true);
		expect(villager.feats.hasFeat(Feat.ClassSpecialization)).toBe(false);
		expect(villager.feats.hasFeat(Feat.RacialModifier)).toBe(true);
		expect(villager.fitsFeat(FEATS[Feat.KnowThyEnemy])).toBe(false);
		expect(villager.fitsFeat(FEATS[Feat.LipReading])).toBe(true);
	});

	it('only gives magic to the right classes', () => {
		const cleric = CharacterSheet.from({ name: 'Cleric', class: CharacterClass.Cleric });
		const magic = [villager, wizard, cleric].map(({ isCaster, isMystic }) => ({ isCaster, isMystic }));
		expect(magic).toEqual([
			{ isCaster: false, isMystic: false },
			{ isCaster: true, isMystic: false },
			{ isCaster: false, isMystic: true },
		]);
		expect(DivineSection.create({ characterId: 'villager', characterSheet: villager })).toBeUndefined();
	});
});
