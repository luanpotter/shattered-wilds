import { CharacterSheet } from '@shattered-wilds/d12';

import { Character, createNewCharacter } from '../types/ui';

export const copyCharacterDataToClipboard = (character: Character) => {
	const shareString = CharacterSheet.toShareString(character.props);
	exportDataToClipboard(shareString);
};

/** Returns either the text or an error message. */
export const readClipboard = async (): Promise<{ text: string } | string> => {
	try {
		const text = await window.navigator.clipboard.readText();
		return text.trim() ? { text } : 'Clipboard is empty';
	} catch {
		return 'Failed to read the clipboard. Make sure you have clipboard permissions.';
	}
};

/** Returns either the character or an error message. */
export const importCharacterDataFromClipboard = async (): Promise<Character | string> => {
	const clipboard = await readClipboard();
	if (typeof clipboard === 'string') return clipboard;

	try {
		const props = CharacterSheet.parsePropsFromShareString(clipboard.text);
		return createNewCharacter({ props });
	} catch (error) {
		return `Failed to import character: ${(error as Error).message}`;
	}
};

export const exportDataToClipboard = (value: string) => {
	void window.navigator.clipboard.writeText(value).catch(() => {
		// Ignore clipboard errors
	});
};
