import {
	ActionType,
	ArcaneSectionAttackOption,
	ArcaneSectionCastingTimeOption,
	ArcaneSectionDefaults,
	ArcaneSectionSchoolOption,
	ArcaneSpellComponentType,
	CharacterSheet,
	PassiveCoverType,
	SelectedSetup,
	StatType,
} from '@shattered-wilds/d12';
import { createContext, useContext } from 'react';

import { ActorLike, ApplicationV2Instance } from '../foundry-shim.js';

export type SheetTab =
	| 'stats'
	| 'circumstances'
	| 'feats'
	| 'equipment'
	| 'actions'
	| 'arcane'
	| 'divine'
	| 'personality'
	| 'misc'
	| 'debug';

/** Equipment is selected by position, as the items are created again each time that the character changes. */
export interface EquipmentSelection {
	weaponIndex: number;
	armorIndex: number;
	shieldIndex: number;
}

export interface ActionsState extends EquipmentSelection {
	tab: ActionType;
	showAll: boolean;
	setup: SelectedSetup;
	range: number;
	defenseRealm: StatType;
	passiveCover: PassiveCoverType;
	heightIncrements: number;
}

export interface ArcaneState {
	range: number;
	school: ArcaneSectionSchoolOption;
	attackOption: ArcaneSectionAttackOption;
	castingTime: ArcaneSectionCastingTimeOption;
	focusCostIndex: number;
	componentIndexes: Partial<Record<ArcaneSpellComponentType, number>>;
	/** By spell, and then by augmentation. */
	augmentationValues: Record<string, Record<string, number>>;
}

/** What is selected in the sheet, which is not part of the character. */
export interface SheetState {
	tab: SheetTab;
	/** The positions of the equipment items that are expanded. */
	expandedItems: ReadonlySet<number>;
	actions: ActionsState;
	arcane: ArcaneState;
}

export const INITIAL_EQUIPMENT_SELECTION: EquipmentSelection = { weaponIndex: 0, armorIndex: 0, shieldIndex: 0 };

export const INITIAL_SHEET_STATE: SheetState = {
	tab: 'stats',
	expandedItems: new Set(),
	actions: {
		...INITIAL_EQUIPMENT_SELECTION,
		tab: ActionType.Movement,
		showAll: true,
		setup: 'None',
		range: 0,
		defenseRealm: StatType.Body,
		passiveCover: PassiveCoverType.None,
		heightIncrements: 0,
	},
	arcane: {
		range: 0,
		school: ArcaneSectionDefaults.INITIAL_SCHOOL,
		attackOption: ArcaneSectionDefaults.INITIAL_ATTACK_OPTION,
		castingTime: ArcaneSectionDefaults.INITIAL_CASTING_TIME,
		focusCostIndex: ArcaneSectionDefaults.INITIAL_FOCUS_COST_INDEX,
		componentIndexes: {},
		augmentationValues: {},
	},
};

export interface SheetTarget {
	/** The window of the sheet, which popups are opened from. */
	parent: ApplicationV2Instance;
	actor: ActorLike;
}

export interface Sheet extends SheetTarget {
	characterSheet: CharacterSheet;
	state: SheetState;
	updateState: (changes: Partial<SheetState>) => void;
}

export const SheetContext = createContext<Sheet | undefined>(undefined);

export const useSheet = (): Sheet => {
	const sheet = useContext(SheetContext);
	if (!sheet) {
		throw new Error('This can only be used inside of the actor sheet');
	}
	return sheet;
};
