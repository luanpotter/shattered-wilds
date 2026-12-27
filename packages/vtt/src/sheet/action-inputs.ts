import { ActionTabInputValues, Equipment, ItemModeOption } from '@shattered-wilds/d12';

import type { ActionsState } from './sheet-state.js';

/** The options for equipment are created each time they are listed, so they are compared by what they refer to. */
export const isSameOption = (a: unknown, b: unknown): boolean => {
	if (a instanceof ItemModeOption && b instanceof ItemModeOption) {
		return a.item === b.item && a.mode === b.mode;
	}
	return a === b;
};

/** Converts what is selected in the sheet to what the actions need, and back. */
export const ActionInputs = {
	toValues: (state: ActionsState, equipment: Equipment): ActionTabInputValues => {
		const weapons = equipment.weaponOptions();
		return new ActionTabInputValues({
			selectedWeaponMode: weapons[state.weaponIndex] ?? weapons[0],
			selectedSetup: state.setup,
			selectedRangeValue: state.range,
			selectedDefenseRealm: state.defenseRealm,
			selectedPassiveCover: state.passiveCover,
			heightIncrements: state.heightIncrements,
			selectedArmor: equipment.armorOptions()[state.armorIndex] ?? 'None',
			selectedShield: equipment.shieldOptions()[state.shieldIndex] ?? 'None',
		});
	},

	fromValues: (values: ActionTabInputValues, equipment: Equipment): Omit<ActionsState, 'tab' | 'showAll'> => {
		return {
			weaponIndex: findOptionIndex(equipment.weaponOptions(), values.selectedWeaponMode),
			setup: values.selectedSetup,
			range: values.selectedRangeValue,
			defenseRealm: values.selectedDefenseRealm,
			passiveCover: values.selectedPassiveCover,
			heightIncrements: values.heightIncrements,
			armorIndex: findOptionIndex(equipment.armorOptions(), values.selectedArmor),
			shieldIndex: findOptionIndex(equipment.shieldOptions(), values.selectedShield),
		};
	},
};

const findOptionIndex = <T>(options: T[], selected: T): number => {
	return options.findIndex(option => isSameOption(option, selected));
};
