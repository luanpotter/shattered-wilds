import { Comparing } from '@shattered-wilds/commons';

import { Character } from './types/ui';

/** Captures the number of names like "Character 12". */
const DEFAULT_CHARACTER_NAME = /^Character (\d+)$/;

/**
 * Find the next available character number
 * Skips numbers that are already used in existing character names
 */
export const findNextCharacterNumber = (characters: Character[]): number => {
	// Extract numbers from existing character names
	const usedNumbers = characters
		.map(c => {
			const digits = DEFAULT_CHARACTER_NAME.exec(c.props.name)?.[1];
			return digits ? parseInt(digits, 10) : null;
		})
		.filter((num): num is number => num !== null) // Filter out non-matches
		.sort(Comparing.asc());

	// Find the first gap in the sequence starting from 1
	let nextNumber = 1;
	for (const num of usedNumbers) {
		if (num > nextNumber) {
			// Found a gap
			break;
		}
		if (num === nextNumber) {
			// This number is used, try next one
			nextNumber++;
		}
	}

	return nextNumber;
};

export const semanticClick = (
	role: string,
	onClick: (e: React.SyntheticEvent) => void,
): {
	tabIndex: 0;
	role: string;
	onClick: (e: React.MouseEvent) => void;
	onKeyDown: (e: React.KeyboardEvent) => void;
} => {
	return {
		tabIndex: 0,
		role,
		onClick,
		onKeyDown: e => {
			if (e.key === 'Enter' || e.key === ' ') {
				onClick(e);
			}
		},
	};
};
