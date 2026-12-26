// Encounters are shared as just their name and map, as character positions reference local character IDs

import { NamedMap } from '@shattered-wilds/d12';

import { Encounter, createNewEncounter } from '../types/ui';

export function createEncounterFromMap({ name, map }: NamedMap): Encounter {
	return createNewEncounter({ name, characterIds: [], map });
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
		return createEncounterFromMap(NamedMap.fromShareString(clipboardText));
	} catch (error) {
		return `Failed to import encounter: ${(error as Error).message}`;
	}
}
