import { describe, expect, it } from 'vitest';

import { CharacterSheet } from '../types/character/character-sheet.js';
import { NamedMap } from '../types/map/game-map.js';
import { PREDEFINED_CHARACTERS, PREDEFINED_MAPS } from './index.js';

describe('predefined data', () => {
	it.each(PREDEFINED_CHARACTERS.map(character => [character.name, character]))('can share %s', (_, character) => {
		const props = CharacterSheet.parsePropsFromShareString(CharacterSheet.toShareString(character.toProps()));
		expect(CharacterSheet.from(props).toProps()).toEqual(CharacterSheet.from(character.toProps()).toProps());
	});

	it.each(PREDEFINED_MAPS.map(map => [map.name, map]))('can share %s', (_, map) => {
		expect(NamedMap.fromShareString(NamedMap.toShareString(map))).toEqual(map);
	});
});
