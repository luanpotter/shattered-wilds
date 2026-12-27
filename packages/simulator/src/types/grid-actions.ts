import {
	Action,
	ActionCheckParameter,
	ACTIONS,
	ActionTabInputValues,
	ActionTabParameterCalculator,
	ActionType,
	AttackSetups,
	CharacterSheet,
	Check,
	CheckFactory,
	CheckNature,
	Condition,
	DEFENSE_TRAITS,
	DefenseTrait,
	Distance,
	PassiveCoverType,
	RangeAdjustments,
	Resource,
	ResourceCost,
	SelectedSetup,
	StatType,
	Trait,
	WeaponModeOption,
} from '@shattered-wilds/d12';

/** Describes a distance measured on the grid, which can be 0, unlike a `Distance`. */
export const describeHexes = (hexes: number): string => {
	return hexes === 1 ? '1 Hex' : `${hexes} Hexes`;
};

export interface BasicAttack {
	weaponModeOption: WeaponModeOption;
	check: Check;
	range: Distance;
}

export interface Defense {
	name: string;
	costs: ResourceCost[];
	check: Check;
}

/** What an attack does to its target when it hits. */
export interface AttackEffect {
	resource: Resource;
	/** How much damage it deals before Shifts, which deal 1 more each. */
	baseDamage: number;
	condition?: Condition;
}

export const getAttackEffect = (action: Action): AttackEffect => {
	switch (action) {
		case Action.Strike:
			return { resource: Resource.VitalityPoint, baseDamage: 1 };
		case Action.Stun:
			return { resource: Resource.VitalityPoint, baseDamage: 0, condition: Condition.OffGuard };
		case Action.Feint:
			return { resource: Resource.FocusPoint, baseDamage: 0, condition: Condition.Distracted };
		default:
			throw new Error(`Missing the effect of attack action ${action}`);
	}
};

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
	setup: SelectedSetup,
	weaponMode: WeaponModeOption,
): { check: Check; rangeAdjustments: RangeAdjustments } => {
	const definition = ACTIONS[action];
	const parameter = definition.parameters.find(param => param instanceof ActionCheckParameter);
	if (!parameter) {
		throw new Error(`Attack action ${definition.name} is missing a check parameter`);
	}
	const inputValues = defaultInputValues(character).copyWith({ selectedWeapon: weaponMode, selectedSetup: setup });
	const check = ActionTabParameterCalculator.computeCheck({
		checkFactory: new CheckFactory({ characterSheet: character }),
		action: definition,
		parameter,
		inputValues,
	});
	return { check, rangeAdjustments: inputValues.rangeAdjustments(character) };
};

/** The costs of the action and its setup, plus any that the weapon has. */
export const getAttackCosts = (action: Action, setup: SelectedSetup, { mode }: WeaponModeOption): ResourceCost[] => {
	return ResourceCost.combine([...AttackSetups.getCosts(setup, ACTIONS[action]), ...mode.costs]);
};

/** Special Attacks are resisted with specific Skills, and all others with any Body Defense. */
export const getDefensesAgainst = (character: CharacterSheet, attack: Action): Defense[] => {
	const definition = ACTIONS[attack];
	if (!definition.traits.includes(Trait.SpecialAttack)) {
		return getDefensesForRealm(character, Trait.BodyDefense);
	}
	return definition.parameters
		.filter(param => param instanceof ActionCheckParameter)
		.filter(param => param.nature === CheckNature.Resisted)
		.map(parameter => {
			const check = ActionTabParameterCalculator.computeCheck({
				checkFactory: new CheckFactory({ characterSheet: character }),
				action: definition,
				parameter,
				inputValues: defaultInputValues(character),
			});
			return { name: parameter.toString(), costs: [], check };
		});
};

const getDefensesForRealm = (character: CharacterSheet, realm: DefenseTrait): Defense[] => {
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
			return { name: action.name, costs: action.costs, check };
		});
};

/** The default equipment, with no modifiers for range, cover or height. */
const defaultInputValues = ({ equipment }: CharacterSheet): ActionTabInputValues => {
	return new ActionTabInputValues({
		selectedWeaponMode: equipment.defaultWeaponMode(),
		selectedSetup: 'None',
		selectedRangeValue: 0,
		selectedDefenseRealm: StatType.Body,
		selectedPassiveCover: PassiveCoverType.None,
		heightIncrements: 0,
		selectedArmor: equipment.defaultArmor(),
		selectedShield: equipment.defaultShield(),
	});
};
