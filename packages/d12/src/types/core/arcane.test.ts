import { describe, expect, it } from 'vitest';

import { Bonus } from '../stats/value.js';
import { PREDEFINED_ARCANE_SPELLS, PredefinedArcaneSpell } from './arcane.js';

const spellBonus = (spell: PredefinedArcaneSpell, hexes: number): string => {
	const { augmentations } = PREDEFINED_ARCANE_SPELLS[spell];
	const bonuses = augmentations.map(aug => aug.computeBonus(aug.variable ? hexes : 1));
	return Bonus.add(bonuses).description;
};

describe('ArcaneSpellAugmentation', () => {
	it('only charges for the Hexes after the first', () => {
		expect(spellBonus(PredefinedArcaneSpell.ConjureDebris, 1)).toBe('+0');
		expect(spellBonus(PredefinedArcaneSpell.ConjureDebris, 2)).toBe('-3');
		expect(spellBonus(PredefinedArcaneSpell.ConjureDebris, 3)).toBe('-6');
	});

	it('matches the Poison Cloud example in the Arcane rules', () => {
		expect(spellBonus(PredefinedArcaneSpell.PoisonCloud, 1)).toBe('-6');
		expect(spellBonus(PredefinedArcaneSpell.PoisonCloud, 2)).toBe('-9');
	});

	it('describes the cost per extra Hex', () => {
		const [area] = PREDEFINED_ARCANE_SPELLS[PredefinedArcaneSpell.PoisonCloud].augmentations;
		expect(area?.description).toBe('Area: -3 per extra Hex');
		expect(area?.getTooltip(3)).toBe('Area: -3 per extra Hex (2 x -3 = -6)');
	});
});
