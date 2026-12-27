import { filterInstanceOf } from '@shattered-wilds/commons';
import { CharacterSheet } from '../../character/character-sheet.js';
import { WeaponModeOption } from '../../character/equipment.js';
import {
	Action,
	ActionCheckParameter,
	ActionDefinition,
	ACTIONS,
	ActionValueParameter,
	ActionValueUnit,
	AttackEffect,
	StandardCheck,
} from '../../core/actions.js';
import { AttackSetups, SelectedSetup } from '../../core/attack-setups.js';
import { Attacks } from '../../core/attacks.js';
import { PassiveCoverType } from '../../core/cover.js';
import { Trait } from '../../core/traits.js';
import { CheckFactory } from '../../engine/check-factory.js';
import { Check } from '../../stats/check.js';
import { ResourceCost, RESOURCES } from '../../stats/resources.js';
import { AttackPick } from '../common/action-row.js';
import { ActionTabInputValues, ActionTabParameterCalculator } from './actions-section.js';

/** Everything that a player picks for an attack. */
export interface AttackChoices extends AttackPick {
	/** A position in the list of weapons, as they are created again each time that the character changes. */
	weaponIndex: number;
	/** In hexes. If it is not known, the target is assumed to be within the range of the weapon. */
	range?: number | undefined;
	cover: PassiveCoverType;
	heightIncrements: number;
}

/** What an attack popup is opened with, based on what was clicked. */
export interface AttackStart extends Partial<AttackPick> {
	/** The first equipped weapon by default. */
	weaponIndex?: number | undefined;
	range?: number | undefined;
}

/** Everything that can be picked; the setups and actions depend on the weapon. */
export interface AttackOptions {
	weapons: WeaponModeOption[];
	setups: SelectedSetup[];
	actions: Action[];
}

/** An attack as it would be made with the current choices. */
export class AttackPlan {
	readonly options: AttackOptions;
	readonly weapon: WeaponModeOption;
	readonly setup: SelectedSetup;
	readonly action: Action;
	readonly range: number;
	/** How far it can be used without penalties, unless it does not use the weapon. */
	readonly reach: number | undefined;
	readonly check: Check;
	/** The costs of the setup, the attack and the weapon. */
	readonly costs: ResourceCost[];
	/** The costs that the character does not have enough points for. */
	readonly missingCosts: ResourceCost[];
	/** Why the target cannot be attacked, if that is the case. */
	readonly error: string | undefined;

	/** Choices that cannot be used with the weapon are ignored. */
	constructor(sheet: CharacterSheet, choices: AttackChoices) {
		const weapons = sheet.equipment.weaponOptions();
		this.weapon = weapons[choices.weaponIndex] ?? weapons[0];
		const actions = Attacks.getOptions(sheet.feats, this.weapon);
		this.action = actions.includes(choices.action) ? choices.action : Action.Strike;
		const setups: SelectedSetup[] = this.usesWeapon ? AttackSetups.getOptions(this.weapon) : ['None'];
		this.setup = setups.includes(choices.setup) ? choices.setup : 'None';
		this.options = { weapons, setups, actions };

		const { mode } = this.weapon;
		this.range = choices.range ?? mode.range.value;
		const movement = findMovement(this.setup)?.compute(sheet.getStatTree()).value ?? 0;
		this.reach = this.usesWeapon ? mode.range.value + movement : undefined;

		this.check = computeCheck(sheet, this, choices);
		this.costs = ResourceCost.combine([
			...AttackSetups.getCosts(this.setup, this.definition),
			...(this.usesWeapon ? mode.costs : []),
		]);
		this.missingCosts = this.costs.filter(({ resource, amount }) => sheet.getResource(resource).current < amount);
		this.error = getReachError(this) ?? getMovementError(this.setup, choices.range);
	}

	get definition(): ActionDefinition {
		return ACTIONS[this.action];
	}

	get usesWeapon(): boolean {
		return Attacks.isBodyAttack(this.definition);
	}

	/** Whether the range, cover and height matter. */
	get isRanged(): boolean {
		return this.usesWeapon && this.weapon.mode.rangeType === Trait.Ranged;
	}

	get name(): string {
		return AttackSetups.getName(this.setup, this.definition);
	}

	/** Of the setup, the attack and the weapon together. */
	get traits(): Trait[] {
		return this.usesWeapon ? combineTraits(this) : this.definition.traits;
	}

	/** What happens to the target if it hits. */
	get effect(): AttackEffect {
		return this.definition.attackEffect!; // the options are only the actions that have one
	}

	get canAfford(): boolean {
		return this.missingCosts.length === 0;
	}

	/** For example, "Pay 3 AP, 1 FP". */
	get payment(): string {
		return `Pay ${this.costs.map(cost => cost.shortDescription).join(', ')}`;
	}

	/** Which points are missing to pay for it, such as "Only has 2 AP". */
	describeMissing(sheet: CharacterSheet): string | undefined {
		if (this.canAfford) return undefined;
		const available = this.missingCosts.map(({ resource }) => {
			return `${sheet.getResource(resource).current} ${RESOURCES[resource].shortCode}`;
		});
		return `Only has ${available.join(', ')}`;
	}

	/** If the weapon cannot be used for what was clicked, switches to one that can, preferably an equipped one. */
	static start(sheet: CharacterSheet, start: AttackStart): AttackChoices {
		const { equipment } = sheet;
		const weapons = equipment.weaponOptions();
		const defaultItem = equipment.defaultWeaponMode().item;
		const defaultIndex = weapons.findIndex(({ item }) => item === defaultItem);
		const { weaponIndex = defaultIndex, action = Action.Strike, setup = 'None', range } = start;

		const usable = [...weapons.keys()].filter(index => {
			const weapon = weapons[index]!;
			const canAttack = Attacks.canUseWeapon(sheet.feats, ACTIONS[action], weapon);
			return canAttack && AttackSetups.getOptions(weapon).includes(setup);
		});
		const isUsable = usable.length === 0 || usable.includes(weaponIndex);
		const firstUsable = usable.find(index => index >= defaultIndex) ?? usable[0]!; // equipped ones are the last ones

		return {
			weaponIndex: isUsable ? weaponIndex : firstUsable,
			action,
			setup,
			range,
			cover: PassiveCoverType.None,
			heightIncrements: 0,
		};
	}
}

const computeCheck = (
	sheet: CharacterSheet,
	{ weapon, setup, definition, range }: AttackPlan,
	{ cover, heightIncrements }: AttackChoices,
): Check => {
	const parameter = filterInstanceOf(definition.parameters, ActionCheckParameter)[0]!; // the attack; others are defenses
	return ActionTabParameterCalculator.computeCheck({
		checkFactory: new CheckFactory({ characterSheet: sheet }),
		action: definition,
		parameter,
		inputValues: new ActionTabInputValues({
			selectedWeaponMode: weapon,
			selectedSetup: parameter.statType === StandardCheck.BodyAttack ? setup : 'None',
			selectedRangeValue: range,
			selectedPassiveCover: cover,
			heightIncrements,
		}),
	});
};

/** Melee weapons cannot be used past their reach, not even with a penalty. */
const getReachError = ({ isRanged, range, reach }: AttackPlan): string | undefined => {
	if (isRanged || reach === undefined || range <= reach) return undefined;
	return `Out of reach: ${range} hexes away, but can only reach ${reach}`;
};

/** Setups such as a Charge need some room to move, even if the weapon already reaches the target. */
const getMovementError = (setup: SelectedSetup, range: number | undefined): string | undefined => {
	const min = findMovement(setup)?.min;
	if (setup === 'None' || min === undefined || range === undefined) return undefined;
	const closest = min + 1; // moving can get as close as the hex next to the target
	return range < closest ? `Too close to ${ACTIONS[setup].name}: must be at least ${closest} hexes away` : undefined;
};

/** How much closer a setup gets before the attack, if it moves at all. */
const findMovement = (setup: SelectedSetup): ActionValueParameter | undefined => {
	if (setup === 'None') return undefined;
	return filterInstanceOf(ACTIONS[setup].parameters, ActionValueParameter).find(parameter => {
		return parameter.unit === ActionValueUnit.Hex;
	});
};

/** Whether it is melee or ranged depends only on the weapon, as feats can change what an action allows. */
const combineTraits = ({ setup, definition, weapon: { mode } }: AttackPlan): Trait[] => {
	const setupTraits = setup === 'None' ? [] : ACTIONS[setup].traits;
	const replaced = [Trait.Setup, Trait.Melee, Trait.Ranged];
	const actionTraits = [...definition.traits, ...setupTraits].filter(trait => !replaced.includes(trait));
	return [...new Set([mode.rangeType, ...actionTraits, ...mode.traits])];
};
