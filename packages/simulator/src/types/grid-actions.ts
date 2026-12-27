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
	CheckNature,
	DEFENSE_TRAITS,
	DefenseTrait,
	ResourceCost,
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
}

export interface Defense {
	name: string;
	costs: ResourceCost[];
	check: Check;
}

export const getBasicAttacksFor = (character: CharacterSheet): BasicAttack[] => {
	const checkFactory = new CheckFactory({ characterSheet: character });
	return character.equipment.weaponOptions().map(weaponMode => ({
		weaponModeOption: weaponMode,
		check: checkFactory.weapon({ weaponMode }),
	}));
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

const defaultInputValues = ({ equipment }: CharacterSheet): ActionTabInputValues => {
	return new ActionTabInputValues({
		selectedWeaponMode: equipment.defaultWeaponMode(),
		selectedArmor: equipment.defaultArmor(),
		selectedShield: equipment.defaultShield(),
	});
};
