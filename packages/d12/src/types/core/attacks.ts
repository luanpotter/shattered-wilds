import { CharacterFeats } from '../character/character-sheet.js';
import { WeaponModeOption } from '../character/equipment.js';
import { Action, ActionDefinition, ACTIONS } from './actions.js';
import { Feat } from './feats.js';
import { Trait } from './traits.js';

/** Feats that allow a melee attack to be made with ranged weapons. */
const RANGED_ATTACK_FEATS: Partial<Record<Action, Feat>> = {
	[Action.Stun]: Feat.PinningShot,
};

export const Attacks = {
	/** Whether it targets someone, not counting the setups for it. */
	isAttack: ({ attackEffect }: ActionDefinition): boolean => attackEffect !== undefined,

	/** Attacks made with a weapon, which can have a setup. */
	isBodyAttack: ({ traits }: ActionDefinition): boolean => traits.includes(Trait.BodyAttack),

	/** Some actions only work with either melee or ranged weapons. */
	allowsRangeType: ({ traits }: ActionDefinition, { mode }: WeaponModeOption): boolean => {
		return !traits.includes(mode.rangeType === Trait.Melee ? Trait.Ranged : Trait.Melee);
	},

	/** The attacks that can be made while holding a weapon, even if they do not use it. */
	getOptions: (feats: CharacterFeats, weapon: WeaponModeOption): Action[] => {
		return Object.values(ACTIONS)
			.filter(action => Attacks.isAttack(action) && Attacks.canUseWeapon(feats, action, weapon))
			.map(({ key }) => key);
	},

	/** Whether the weapon works for an action, either by itself or because of a feat. */
	canUseWeapon: (feats: CharacterFeats, action: ActionDefinition, weapon: WeaponModeOption): boolean => {
		const feat = RANGED_ATTACK_FEATS[action.key];
		return Attacks.allowsRangeType(action, weapon) || (feat !== undefined && feats.hasFeat(feat));
	},
};
