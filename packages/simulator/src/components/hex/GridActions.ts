import { Action, ActionDefinition, ACTIONS, Attacks, AttackSetups, AttackStart } from '@shattered-wilds/d12';

import { Character } from '../../types/ui';

/** What the attack popup opens with, for the actions that need a target: attacks, and the setups for them. */
export const getAttackStart = (data: GridActionSelectionData): AttackStart | undefined => {
	const definition = findActionDefinition(data);
	if (!definition) return undefined;

	const { key } = definition;
	const weaponIndex = data.selectedWeaponModeIndex;
	// The attack to follow a setup is picked in the popup
	if (AttackSetups.isSetup(definition)) return { weaponIndex, setup: key };
	return Attacks.isAttack(definition) ? { weaponIndex, action: key } : undefined;
};

/** Tools are not actions, so they have no definition. */
export const findActionDefinition = ({ action }: GridActionSelectionData): ActionDefinition | undefined => {
	return Object.values(ACTIONS).find(({ key }) => key === action);
};

export enum GridActionTool {
	OpenCharacterSheet = 'Open Character Sheet',
	MeasureDistance = 'Measure Distance',
	EndTurn = 'End Turn',
}

export interface GridActionSelectionData {
	action: Action | GridActionTool;
	// for actions that use a weapon, the selected weapon mode index; the first equipped weapon by default
	selectedWeaponModeIndex?: number;
}

type GridActionHandler = (character: Character, data: GridActionSelectionData) => void;

/**
 * Global registry for the grid action handler.
 * This allows the OmniBox to trigger grid actions.
 * The HexGrid registers its handler when mounted and clears it when unmounted.
 */
class GridActionRegistry {
	private handler: GridActionHandler | null = null;

	register(handler: GridActionHandler): void {
		this.handler = handler;
	}

	unregister(): void {
		this.handler = null;
	}

	isRegistered(): boolean {
		return this.handler !== null;
	}

	triggerAction(character: Character, data: GridActionSelectionData) {
		this.handler?.(character, data);
	}
}

export const gridActionRegistry = new GridActionRegistry();
