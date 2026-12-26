import { PREDEFINED_CHARACTERS, PREDEFINED_MAPS } from '@shattered-wilds/d12/predefined';

import { Character, createNewCharacter, Encounter } from '../types/ui';

import { createEncounterFromMap } from './encounterShare';

/** Creates new copies of the predefined data. */
export const Predefined = {
	createCharacters(): Character[] {
		return PREDEFINED_CHARACTERS.map(character => createNewCharacter({ props: character.toProps() }));
	},

	createEncounters(): Encounter[] {
		return PREDEFINED_MAPS.map(createEncounterFromMap);
	},
};
