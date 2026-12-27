import { HexCoord } from '@shattered-wilds/commons';
import { CharacterSheet, Check, CheckFactory, MapGrid, WeaponModeOption } from '@shattered-wilds/d12';

import { Encounter } from './ui';

/** Describes a distance measured on the grid, which can be 0, unlike a `Distance`. */
export const describeHexes = (hexes: number): string => {
	return hexes === 1 ? '1 Hex' : `${hexes} Hexes`;
};

export interface BasicAttack {
	weaponModeOption: WeaponModeOption;
	check: Check;
}

export const getBasicAttacksFor = (character: CharacterSheet): BasicAttack[] => {
	const checkFactory = new CheckFactory({ characterSheet: character });
	return character.equipment.weaponOptions().map(weaponMode => ({
		weaponModeOption: weaponMode,
		check: checkFactory.weapon({ weaponMode }),
	}));
};

interface Push {
	attackerId: string;
	defenderId: string;
	hexes: number;
}

/** Where the defender ends up if pushed away from the attacker, or undefined if there is no free hex to move into. */
export const findPushDestination = (
	{ map, characterPositions }: Encounter,
	{ attackerId, defenderId, hexes }: Push,
): HexCoord | undefined => {
	const from = characterPositions[attackerId];
	const to = characterPositions[defenderId];
	if (!from || !to) return undefined;

	const grid = new MapGrid(map, 1); // the size of the hexes doesn't matter, as nothing is drawn
	const occupied = Object.values(characterPositions);
	const isFree = (hex: HexCoord) => {
		return grid.containsHex(hex) && !occupied.some(({ q, r }) => q === hex.q && r === hex.r);
	};

	const path = grid.getHexesBeyond(from, to, hexes);
	const blockedIndex = path.findIndex(hex => !isFree(hex));
	return blockedIndex === -1 ? path.at(-1) : path[blockedIndex - 1];
};
