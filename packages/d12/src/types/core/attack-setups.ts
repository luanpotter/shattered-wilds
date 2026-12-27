import { getRecordKeys } from '@shattered-wilds/commons';
import { WeaponModeOption } from '../character/equipment.js';
import { ResourceCost } from '../stats/resources.js';
import { CircumstanceModifier, ModifierSource } from '../stats/stat-tree.js';
import { StatType } from '../stats/stat-type.js';
import { Bonus } from '../stats/value.js';
import { Action, ActionDefinition, ACTIONS } from './actions.js';
import { Trait } from './traits.js';

/** The actions with the Setup trait. */
export type SetupAction = Action.Charge | Action.Aim | Action.Steady | Action.OpportunityAttack;

export type SelectedSetup = SetupAction | 'None';

/** How a setup changes the Body Attack that follows it. */
export interface AttackSetup {
	/** The kind of weapon that it can be used with. */
	rangeType: Trait.Melee | Trait.Ranged;
	/** Rolled instead of the attribute of the weapon. */
	statType?: StatType;
	bonus?: Bonus;
	/** The only attack that gets the bonus, if not all of them. */
	bonusOnlyFor?: Action;
	/** How many range increments past the base range have no penalty. */
	ignoredRangeIncrements?: number;
}

export const ATTACK_SETUPS: Record<SetupAction, AttackSetup> = {
	[Action.Charge]: {
		rangeType: Trait.Melee,
		statType: StatType.Muscles,
		bonus: Bonus.of(3),
		bonusOnlyFor: Action.Shove,
	},
	[Action.Aim]: { rangeType: Trait.Ranged, statType: StatType.Finesse, ignoredRangeIncrements: 1 },
	[Action.Steady]: { rangeType: Trait.Melee, bonus: Bonus.of(3) },
	[Action.OpportunityAttack]: { rangeType: Trait.Melee },
};

export const isSetupAction = (action: string): action is SetupAction => Object.hasOwn(ATTACK_SETUPS, action);

export const AttackSetups = {
	/** The setups that can be used with a weapon. */
	getOptions: ({ mode }: WeaponModeOption): SelectedSetup[] => {
		return ['None', ...getRecordKeys(ATTACK_SETUPS).filter(setup => ATTACK_SETUPS[setup].rangeType === mode.rangeType)];
	},

	/** Clears the setup if it cannot be used with the weapon. */
	forWeapon: (setup: SelectedSetup, weapon: WeaponModeOption): SelectedSetup => {
		return AttackSetups.getOptions(weapon).includes(setup) ? setup : 'None';
	},

	getModifier: (setup: SelectedSetup, attack: Action): CircumstanceModifier | undefined => {
		if (setup === 'None') return undefined;

		const { bonus, bonusOnlyFor = attack } = ATTACK_SETUPS[setup];
		if (!bonus || bonusOnlyFor !== attack) return undefined;
		return new CircumstanceModifier({
			source: ModifierSource.Circumstance,
			name: ACTIONS[setup].name,
			value: bonus,
		});
	},

	/** The costs of both, as they are paid together. Only Body Attacks can be set up. */
	getCosts: (setup: SelectedSetup, action: ActionDefinition): ResourceCost[] => {
		if (setup === 'None' || !isBodyAttack(action)) return action.costs;
		return ResourceCost.combine([...ACTIONS[setup].costs, ...action.costs]);
	},

	/** For example, "Charge + Shove". Only Body Attacks can be set up. */
	getName: (setup: SelectedSetup, action: ActionDefinition): string => {
		if (setup === 'None' || !isBodyAttack(action)) return action.name;
		return `${ACTIONS[setup].name} + ${action.name}`;
	},

	describe: (setup: SelectedSetup): string => {
		if (setup === 'None') return 'None';
		const { name, costs } = ACTIONS[setup];
		return `${name} [${costs.map(cost => cost.shortDescription).join(', ')}]`;
	},
};

const isBodyAttack = (action: ActionDefinition): boolean => action.traits.includes(Trait.BodyAttack);
