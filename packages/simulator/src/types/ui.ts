import { Point, HexCoord } from '@shattered-wilds/commons';
import {
	Check,
	FeatSlot,
	FeatDefinition,
	Condition,
	Consequence,
	ResourceCost,
	Action,
	Distance,
} from '@shattered-wilds/d12';
import { z } from 'zod';

import { OmniBoxContext } from '../components/omni/OmniBoxContext';

import { DrawingSchema } from './drawings';

export type MapMode = 'map' | 'encounter';
export type MapTool = 'select' | 'line' | 'area' | 'stamp';

const MapSideSchema = z.int().min(1).max(50);

export const GameMapSchema = z.object({
	size: z.object({ width: MapSideSchema, height: MapSideSchema }),
	drawings: z.array(DrawingSchema),
});

export type GameMap = z.infer<typeof GameMapSchema>;

export interface LineToolState {
	startVertex: Point;
	currentEndVertex: Point;
	pathVertices: Point[];
}

export interface AreaToolState {
	centerHex: HexCoord;
	radius: number;
	previewHexes: HexCoord[];
}

export interface SelectionBox {
	start: Point;
	end: Point;
}

export interface SelectToolState {
	selectedIndices: Set<number>;
	selectionBox: SelectionBox | null;
	dragStart: Point | null;
	dragCurrent: Point | null;
}

export type DragType = 'none' | 'modal' | 'grid' | 'character';

export interface DragState {
	type: DragType;
	objectId?: string;
	startPosition?: Point;
	offset?: Point;
}

export interface GridState {
	scale: number;
	offset: Point;
}

export enum ModalPositionType {
	MousePosition,
	ScreenCenter,
}

export interface AttackActionInitialConfig {
	attackAction: Action;
	weaponModeIndex: number;
	range: Distance;
}

interface BaseModal {
	id: string;
	title: string;
	positionType?: ModalPositionType;
	position: Point;
	widthPixels?: number;
	heightPixels?: number;
}

type SimpleValues = Record<string, string | number | boolean>;

/** A modal that reopens after a refresh, using what it `saved`. */
interface SavedModal<Type extends string, Saved extends SimpleValues = Record<string, never>> {
	type: Type;
	saved: Saved;
}

/** A modal that closes on refresh. */
type TransientModal<Type extends string, Data> = Data & {
	type: Type;
	saved?: never;
};

export type Modal = BaseModal &
	(
		| SavedModal<'character-list'>
		| SavedModal<'character-sheet', { characterId: string }>
		| SavedModal<'race-setup', { characterId: string }>
		| SavedModal<'class-setup', { characterId: string }>
		| SavedModal<'feats-setup', { characterId: string }>
		| SavedModal<'encounter-config', { encounterId: string }>
		| SavedModal<'turn-tracker', { encounterId: string }>
		| SavedModal<'lexicon', { slug: string }>
		| TransientModal<'character-creation', { hexPosition?: HexCoord }>
		| TransientModal<
				'dice-roll',
				{
					characterId: string;
					check: Check;
					onDiceRollComplete?: (result: { total: number; shifts: number }) => void;
					initialTargetDC?: number;
				}
		  >
		| TransientModal<
				'attack-action',
				{
					attackerId: string;
					defenderId: string;
					initialConfig: AttackActionInitialConfig;
					onClose: () => void;
				}
		  >
		| TransientModal<
				'measure',
				{
					fromCharacterId: string;
					toPosition: HexCoord;
					distance: number;
					onMove: () => void;
					onClose: () => void;
				}
		  >
		| TransientModal<'consume-resource', { characterId: string; costs: ResourceCost[] }>
		| TransientModal<'feat-selection', { characterId: string; slot: FeatSlot }>
		| TransientModal<
				'feat-parameter-setup',
				{
					characterId: string;
					slot: FeatSlot | undefined;
					baseFeat: FeatDefinition<string | void>;
				}
		  >
		| TransientModal<
				'item',
				{
					characterId: string;
					itemIndex?: number; // if provided, edit/view existing; else create new
				}
		  >
		| TransientModal<
				'add-condition',
				{
					characterId: string;
					onConfirm: (condition: Condition, rank: number) => void;
				}
		  >
		| TransientModal<
				'add-consequence',
				{
					characterId: string;
					onConfirm: (consequence: Consequence, rank: number) => void;
				}
		  >
		| TransientModal<'error', { message: string }>
		| TransientModal<'color-picker', { currentColor: string; onColorChange: (color: string) => void }>
		| TransientModal<'icon-selection', { currentIcon: string | null; onSelect: (icon: string) => void }>
		| TransientModal<'omni-box', { context: OmniBoxContext }>
	);

export interface Character {
	id: string;
	automaticMode?: boolean;
	props: { name: string } & Record<string, string>;
}

export interface TurnTracker {
	initiatives: Record<string, number | null>; // characterId -> initiative value (null = not rolled)
	currentTurnCharacterId: string | undefined; // characterId of whose turn it is
}

export interface Encounter {
	id: string;
	name: string;
	characterPositions: Record<string, HexCoord>;
	map: GameMap;
	turnTracker: TurnTracker | null;
}

export const createNewCharacter = ({ props }: { props: Record<string, string> }): Character => {
	return {
		id: window.crypto.randomUUID(),
		props: props as { name: string } & Record<string, string>,
		automaticMode: false,
	};
};

export const createNewEncounter = ({
	name,
	characterIds,
	existingCharacterPositions,
	mapSize = { width: 10, height: 10 },
}: {
	name: string;
	characterIds: string[];
	existingCharacterPositions?: Record<string, HexCoord>;
	mapSize?: { width: number; height: number };
}): Encounter => {
	const characterPositions: Record<string, HexCoord> = {};
	const usedPositions: HexCoord[] = [];

	characterIds.forEach(id => {
		const existingPos = existingCharacterPositions?.[id];
		if (existingPos && !usedPositions.some(p => p.q === existingPos.q && p.r === existingPos.r)) {
			characterPositions[id] = existingPos;
			usedPositions.push(existingPos);
		} else {
			const pos = findNextEmptyHexCoordFromList(usedPositions);
			characterPositions[id] = pos;
			usedPositions.push(pos);
		}
	});

	return {
		id: window.crypto.randomUUID(),
		name,
		characterPositions,
		map: {
			size: mapSize,
			drawings: [],
		},
		turnTracker: null,
	};
};

const findNextEmptyHexCoordFromList = (usedPositions: HexCoord[]): HexCoord => {
	const isOccupied = ({ q, r }: HexCoord) => usedPositions.some(p => p.q === q && p.r === r);
	const directions = [
		{ q: 1, r: 0 },
		{ q: 0, r: 1 },
		{ q: -1, r: 1 },
		{ q: -1, r: 0 },
		{ q: 0, r: -1 },
		{ q: 1, r: -1 },
	];

	const currentHex = { q: 0, r: 0 };
	if (!isOccupied(currentHex)) {
		return currentHex;
	}

	let radius = 1;
	while (radius < 20) {
		for (let side = 0; side < 6; side++) {
			for (let step = 0; step < radius; step++) {
				currentHex.q += directions[side].q;
				currentHex.r += directions[side].r;
				if (!isOccupied(currentHex)) {
					return currentHex;
				}
			}
		}
		radius++;
	}

	return { q: 0, r: 0 };
};

export const getCharacterInitials = (character: { props: { name: string } }): string => {
	const words = character.props.name.split(' ');
	if (words.length === 1) {
		// Single word, return up to first 2 characters, uppercased
		return words[0].slice(0, 2).toUpperCase();
	} else {
		// Multiple words, return first letter of each word, uppercased
		return words
			.slice(0, 2) // Take first 2 words max
			.map(word => word.charAt(0))
			.join('')
			.toUpperCase();
	}
};
