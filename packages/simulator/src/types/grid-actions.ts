import {
	Action,
	ActionCheckParameter,
	ACTIONS,
	ActionTabInputValues,
	ActionTabParameterCalculator,
	ActionType,
	CharacterSheet,
	Check,
	CheckFactory,
	DEFENSE_TRAITS,
	DefenseTrait,
	Distance,
	PassiveCoverType,
	RangeAdjustments,
	StatType,
	WeaponModeOption,
} from '@shattered-wilds/d12';

export interface BasicAttack {
	weaponModeOption: WeaponModeOption;
	check: Check;
	range: Distance;
}

export interface BasicDefense {
	action: Action;
	name: string;
	check: Check;
}

export const getBasicAttacksFor = (character: CharacterSheet): BasicAttack[] => {
	const checkFactory = new CheckFactory({ characterSheet: character });
	return character.equipment.weaponOptions().map(weaponMode => ({
		weaponModeOption: weaponMode,
		check: checkFactory.weapon({ weaponMode }),
		range: weaponMode.mode.range,
	}));
};

/** The attack roll of an action, before the modifiers of the current situation (range, cover and height). */
export const getAttackCheck = (
	character: CharacterSheet,
	action: Action,
	weaponMode: WeaponModeOption,
): { check: Check; rangeAdjustments: RangeAdjustments } => {
	const definition = ACTIONS[action];
	const parameter = definition.parameters.find(param => param instanceof ActionCheckParameter);
	if (!parameter) {
		throw new Error(`Attack action ${definition.name} is missing a check parameter`);
	}
	const check = ActionTabParameterCalculator.computeCheck({
		checkFactory: new CheckFactory({ characterSheet: character }),
		action: definition,
		parameter,
		inputValues: defaultInputValues(character).copyWith({ selectedWeapon: weaponMode }),
	});
	const rangeAdjustments = ActionTabParameterCalculator.computeRangeAdjustments({
		characterSheet: character,
		action: definition,
		parameter,
	});
	return { check, rangeAdjustments };
};

export const getBasicDefensesForRealm = (character: CharacterSheet, realm: DefenseTrait): BasicDefense[] => {
	const checkFactory = new CheckFactory({ characterSheet: character });
	const inputValues = defaultInputValues(character).copyWith({ selectedDefenseRealm: DEFENSE_TRAITS[realm] });
	return Object.values(ACTIONS)
		.filter(action => action.type === ActionType.Defense)
		.filter(action => action.traits.some(trait => trait === realm))
		.map(action => {
			const defenseCheckParameter = action.parameters.findLast(param => param instanceof ActionCheckParameter);
			if (!defenseCheckParameter) {
				throw `Defense action ${action.name} is missing a check parameter`;
			}
			const check = ActionTabParameterCalculator.computeCheck({
				checkFactory,
				action,
				parameter: defenseCheckParameter,
				inputValues,
			});
			return { action: action.key, name: action.name, check };
		});
};

/** The default equipment, with no modifiers for range, cover or height. */
const defaultInputValues = ({ equipment }: CharacterSheet): ActionTabInputValues => {
	return new ActionTabInputValues({
		selectedWeaponMode: equipment.defaultWeaponMode(),
		selectedRangeValue: 0,
		selectedDefenseRealm: StatType.Body,
		selectedPassiveCover: PassiveCoverType.None,
		heightIncrements: 0,
		selectedArmor: equipment.defaultArmor(),
		selectedShield: equipment.defaultShield(),
	});
};
