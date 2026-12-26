// Encounters are shared as just their name and map, as character positions reference local character IDs

import { NamedMap } from '@shattered-wilds/d12';

import { Encounter, SUPPORTED_MAP_LAYOUT, createNewEncounter } from '../types/ui';

/** Throws an error meant for the user if the string is invalid. */
export function parseEncounterFromShareString(shareString: string): Encounter {
	const { name, map } = NamedMap.fromShareString(shareString);
	if (map.layout !== SUPPORTED_MAP_LAYOUT) {
		throw new Error(`The simulator only supports ${SUPPORTED_MAP_LAYOUT} maps for now, and this one is ${map.layout}`);
	}
	const encounter = createNewEncounter({ name, characterIds: [], mapSize: map.size });
	return { ...encounter, map };
}

export function copyEncounterToClipboard(encounter: Encounter): void {
	const shareString = NamedMap.toShareString(encounter);
	void window.navigator.clipboard.writeText(shareString).catch(() => {
		// Ignore clipboard errors
	});
}

/** Returns either the encounter or an error message. */
export async function importEncounterFromClipboard(): Promise<Encounter | string> {
	let clipboardText: string;
	try {
		clipboardText = await window.navigator.clipboard.readText();
	} catch {
		return 'Failed to read the clipboard. Make sure you have clipboard permissions.';
	}
	if (!clipboardText.trim()) {
		return 'Clipboard is empty';
	}

	try {
		return parseEncounterFromShareString(clipboardText);
	} catch (error) {
		return `Failed to import encounter: ${(error as Error).message}`;
	}
}
