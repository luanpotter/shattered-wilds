// Encounter import/export share string utility
// Format: base64 encoded JSON

import { z } from 'zod';

import { Encounter, GameMapSchema, createNewEncounter } from '../types/ui';

// Version for future compatibility
const SHARE_VERSION = 1;

// Note: characterPositions are NOT exported as they reference local character IDs
const EncounterShareSchema = z.object({
	version: z.literal(SHARE_VERSION),
	name: z.string().trim().min(1),
	map: GameMapSchema,
});

type EncounterShareData = z.infer<typeof EncounterShareSchema>;

function encode(value: string): string {
	const bytes = new TextEncoder().encode(value);
	const bin = String.fromCodePoint(...bytes);
	return btoa(bin);
}

function decode(value: string): string {
	const bin = atob(value);
	const bytes = Uint8Array.from(bin, char => char.codePointAt(0)!);
	return new TextDecoder().decode(bytes);
}

export function encounterToShareString(encounter: Encounter): string {
	const data: EncounterShareData = {
		version: SHARE_VERSION,
		name: encounter.name,
		map: encounter.map,
	};
	return encode(JSON.stringify(data));
}

/** Throws an error meant for the user if the string is invalid. */
export function parseEncounterFromShareString(shareString: string): Encounter {
	const { success, data, error } = EncounterShareSchema.safeParse(parseJson(shareString));
	if (!success) {
		const { message, path } = error.issues[0];
		throw new Error(`${message} (at ${z.core.toDotPath(path) || 'root'})`);
	}

	const { name, map } = data;
	const encounter = createNewEncounter({ name, characterIds: [], mapSize: map.size });
	return { ...encounter, map };
}

function parseJson(shareString: string): unknown {
	try {
		return JSON.parse(decode(shareString));
	} catch {
		throw new Error('This is not an encounter share string');
	}
}

export function copyEncounterToClipboard(encounter: Encounter): void {
	const shareString = encounterToShareString(encounter);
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
