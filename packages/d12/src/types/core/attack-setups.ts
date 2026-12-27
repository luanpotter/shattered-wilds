import { WeaponModeOption } from '../character/equipment.js';
import { ResourceCost } from '../stats/resources.js';
import { CircumstanceModifier, ModifierSource } from '../stats/stat-tree.js';
import { Action, ActionDefinition, ACTIONS, SetupEffect } from './actions.js';
import { Attacks } from './attacks.js';
import { Trait } from './traits.js';

/** An action with the Setup trait, if any. */
export type SelectedSetup = Action | 'None';

export const AttackSetups = {
	isSetup: ({ traits }: ActionDefinition): boolean => traits.includes(Trait.Setup),

	/** The setups that can be used with a weapon. */
	getOptions: (weapon: WeaponModeOption): SelectedSetup[] => {
		const setups = Object.values(ACTIONS).filter(AttackSetups.isSetup);
		const usable = setups.filter(setup => Attacks.allowsRangeType(setup, weapon));
		return ['None', ...usable.map(({ key }) => key)];
	},

	/** Clears the setup if it cannot be used with the weapon. */
	forWeapon: (setup: SelectedSetup, weapon: WeaponModeOption): SelectedSetup => {
		return AttackSetups.getOptions(weapon).includes(setup) ? setup : 'None';
	},

	getEffect: (setup: SelectedSetup): SetupEffect => {
		if (setup === 'None') return {};
		return ACTIONS[setup].setupEffect ?? {};
	},

	getModifier: (setup: SelectedSetup, attack: Action): CircumstanceModifier | undefined => {
		if (setup === 'None') return undefined;

		const { bonus, bonusOnlyFor = attack } = AttackSetups.getEffect(setup);
		if (!bonus || bonusOnlyFor !== attack) return undefined;
		return new CircumstanceModifier({
			source: ModifierSource.Circumstance,
			name: ACTIONS[setup].name,
			value: bonus,
		});
	},

	/** The costs of both, as they are paid together. Only Body Attacks can be set up. */
	getCosts: (setup: SelectedSetup, action: ActionDefinition): ResourceCost[] => {
		if (setup === 'None' || !Attacks.isBodyAttack(action)) return action.costs;
		return ResourceCost.combine([...ACTIONS[setup].costs, ...action.costs]);
	},

	/** For example, "Charge + Shove". Only Body Attacks can be set up. */
	getName: (setup: SelectedSetup, action: ActionDefinition): string => {
		if (setup === 'None' || !Attacks.isBodyAttack(action)) return action.name;
		return `${ACTIONS[setup].name} + ${action.name}`;
	},

	describe: (setup: SelectedSetup): string => {
		if (setup === 'None') return 'None';
		const { name, costs } = ACTIONS[setup];
		return `${name} [${costs.map(cost => cost.shortDescription).join(', ')}]`;
	},
};
