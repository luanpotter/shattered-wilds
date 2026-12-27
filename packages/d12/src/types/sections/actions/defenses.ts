import { filterInstanceOf } from '@shattered-wilds/commons';
import { CharacterSheet } from '../../character/character-sheet.js';
import {
	ActionCheckParameter,
	ActionDefinition,
	ACTIONS,
	ActionType,
	IncludeEquipmentModifier,
} from '../../core/actions.js';
import { Trait } from '../../core/traits.js';
import { CheckFactory } from '../../engine/check-factory.js';
import { Check, CheckNature } from '../../stats/check.js';
import { ResourceCost } from '../../stats/resources.js';
import { StatType } from '../../stats/stat-type.js';
import { ActionTabInputValues, ActionTabParameterCalculator } from './actions-section.js';
import { AttackPlan } from './attack-plan.js';

/** What needs to be known about an attack to defend against it. */
export type IncomingAttack = Pick<AttackPlan, 'action' | 'traits'>;

/** A way to resist an attack. */
export interface Defense {
	name: string;
	costs: ResourceCost[];
	check: Check;
}

export const Defenses = {
	/** Special Attacks are resisted with specific Skills, and all others with any Body Defense. */
	getOptions: (sheet: CharacterSheet, attack: IncomingAttack): Defense[] => {
		const definition = ACTIONS[attack.action];
		if (attack.traits.includes(Trait.SpecialAttack)) {
			return getCheckParameters(definition)
				.filter(({ nature }) => nature === CheckNature.Resisted)
				.map(parameter => {
					return { name: `${parameter}`, costs: [], check: computeCheck(sheet, definition, parameter) };
				});
		}
		return Object.values(ACTIONS)
			.filter(defense => canDefend(sheet, defense, attack))
			.map(defense => {
				const check = computeCheck(sheet, defense, getCheckParameters(defense)[0]!);
				return { name: defense.name, costs: defense.costs, check };
			});
	},
};

const canDefend = (sheet: CharacterSheet, defense: ActionDefinition, attack: IncomingAttack): boolean => {
	const { type, traits } = defense;
	if (type !== ActionType.Defense || !traits.includes(Trait.BodyDefense)) return false;
	if (traits.includes(Trait.Ranged) && !attack.traits.includes(Trait.Ranged)) return false;

	const needsShield = getCheckParameters(defense).some(({ includeEquipmentModifiers }) => {
		return includeEquipmentModifiers.includes(IncludeEquipmentModifier.Shield);
	});
	return !needsShield || sheet.equipment.shieldModes().length > 0;
};

const getCheckParameters = ({ parameters }: ActionDefinition): ActionCheckParameter[] => {
	return filterInstanceOf(parameters, ActionCheckParameter);
};

const computeCheck = (
	characterSheet: CharacterSheet,
	action: ActionDefinition,
	parameter: ActionCheckParameter,
): Check => {
	const { equipment } = characterSheet;
	return ActionTabParameterCalculator.computeCheck({
		checkFactory: new CheckFactory({ characterSheet }),
		action,
		parameter,
		inputValues: new ActionTabInputValues({
			selectedWeaponMode: equipment.defaultWeaponMode(),
			selectedDefenseRealm: StatType.Body,
			selectedArmor: equipment.defaultArmor(),
			selectedShield: equipment.defaultShield(),
		}),
	});
};
