import { getRecordValues } from '@shattered-wilds/commons';
import { CharacterSheet } from '@shattered-wilds/d12';

import { Character, createNewCharacter, Encounter } from '../types/ui';
import { parseEncounterFromShareString } from '../utils/encounterShare';

import { PREDEFINED_CHARACTERS } from './predefined-characters';
import { PREDEFINED_ENCOUNTERS } from './predefined-encounters';

/** Creates new copies of the predefined data. */
export const Predefined = {
	createCharacters(): Character[] {
		return getRecordValues(PREDEFINED_CHARACTERS).map(shareString => {
			const props = CharacterSheet.parsePropsFromShareString(shareString);
			return createNewCharacter({ props });
		});
	},

	createEncounters(): Encounter[] {
		return getRecordValues(PREDEFINED_ENCOUNTERS).map(parseEncounterFromShareString);
	},
};
