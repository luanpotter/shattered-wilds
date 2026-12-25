import { describe, expect, it } from 'vitest';

import { CharacterSheet } from '../../character/character-sheet.js';
import { CharacterClass } from '../../core/classes.js';
import { Resource } from '../../stats/resources.js';
import { ArcaneSection } from './arcane-section.js';

// Has a Mind of +2, and so 6 FP
const wizard = CharacterSheet.from({ name: 'Wizard', class: CharacterClass.Wizard, Level: '2', Mind: '1' });

const focusCosts = (castingTimeName: string): string[] => {
	const castingTime = ArcaneSection.allCastingTimeOptions.find(option => option.name === castingTimeName)!;
	const options = ArcaneSection.getFocusCostOptions({ sheet: wizard, castingTime });
	return options.map(option => `${option.name}: ${option.modifier.description}`);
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
});
