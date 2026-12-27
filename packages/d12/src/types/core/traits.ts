import { Prose, prose } from '@shattered-wilds/commons';
import { StatType } from '../stats/stat-type.js';

export enum TraitTarget {
	Action = 'Action',
	Equipment = 'Equipment',
}

export enum Trait {
	// Action Traits
	Reaction = 'Reaction',
	Melee = 'Melee',
	Ranged = 'Ranged',
	Concentrate = 'Concentrate',
	Channel = 'Channel',
	Setup = 'Setup',
	BodyAttack = 'Body Attack',
	MindAttack = 'Mind Attack',
	SoulAttack = 'Soul Attack',
	BasicAttack = 'Basic Attack',
	SpecialAttack = 'Special Attack',
	BodyDefense = 'Body Defense',
	MindDefense = 'Mind Defense',
	SoulDefense = 'Soul Defense',

	// Equipment Traits
	Concealable = 'Concealable',
	Reloadable = 'Reloadable',
	TwoHanded = 'Two-Handed',
	Polearm = 'Polearm',
}

export const DEFENSE_TRAITS = {
	[Trait.BodyDefense]: StatType.Body,
	[Trait.MindDefense]: StatType.Mind,
	[Trait.SoulDefense]: StatType.Soul,
} as const;

export type DefenseTrait = keyof typeof DEFENSE_TRAITS;

export class TraitDefinition {
	key: Trait;
	name: string;
	description: Prose;
	target: TraitTarget;

	constructor({
		key,
		name,
		description,
		target,
	}: {
		key: Trait;
		name: string;
		description: Prose;
		target: TraitTarget;
	}) {
		this.key = key;
		this.name = name;
		this.description = description;
		this.target = target;
	}
}

export const TRAITS: Record<Trait, TraitDefinition> = {
	// Action Traits
	[Trait.Reaction]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.Reaction,
		name: 'Reaction',
		description: prose`
			These are actions that can be taken at any time in combat, often in response to a specific event or situation. Unlike other systems, a character can take as many Reactions as they want, as long as they have the [[Action Points | AP]] to afford them.

			Since your **AP** is replenished at the end of your turn, you do not need to decide whether to "save" **AP** for reactions.
		`,
	}),
	[Trait.Melee]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.Melee,
		name: 'Melee',
		description: prose`
			Attack Actions that can only be used through a Melee attack.
		`,
	}),
	[Trait.Ranged]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.Ranged,
		name: 'Ranged',
		description: prose`
			Attack Actions that can only be used through a Ranged attack, or Defense Actions that can only be used against one.
		`,
	}),
	[Trait.Concentrate]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.Concentrate,
		name: 'Concentrate',
		description: prose`
			Cannot be performed while [[Distracted]]. Performing this action while in the threat area of an enemy grants them the chance to respond with an [[Opportunity Attack]] (which could be the [[Feint]] action). You cannot perform any other [[Concentrate]] actions while concentrating.

			Some weapons also have this trait, such as a [[Bow & Arrows | Bow]]: any **Body Attack** made with them gains it, even if the action itself does not have it.
		`,
	}),
	[Trait.Channel]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.Channel,
		name: 'Channel',
		description: prose`
			Cannot be performed while [[Distraught]].
		`,
	}),
	[Trait.Setup]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.Setup,
		name: 'Setup',
		description: prose`
			This action sets up a [[Body Attack]], which must follow immediately. You declare and pay for both together, and each attack can have at most one **Setup**.

			For example, you can [[Aim]] and then [[Strike]], for a total of 3 [[Action Points | AP]] and 1 [[Focus Points | FP]].
		`,
	}),
	[Trait.BodyAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.BodyAttack,
		name: 'Body Attack',
		description: prose`
			This action is considered a **Body Attack**; the attacker performs it with a [[Body]] Attribute or Skill (typically [[STR]] or [[DEX]], with an appropriate weapon).

			This does not determine how the target resists it: see [[Basic Attack]] and [[Special Attack]].
		`,
	}),
	[Trait.MindAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.MindAttack,
		name: 'Mind Attack',
		description: prose`
			This action is considered a **Mind Attack**; the attacker performs it with a [[Mind]] Attribute or Skill (for spells, the Caster's primary attribute: [[INT]], [[WIS]], or [[CHA]]).

			This does not determine how the target resists it: see [[Basic Attack]] and [[Special Attack]].
		`,
	}),
	[Trait.SoulAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.SoulAttack,
		name: 'Soul Attack',
		description: prose`
			This action is considered a **Soul Attack**; the attacker performs it with a [[Soul]] Attribute or Skill.

			This does not determine how the target resists it: see [[Basic Attack]] and [[Special Attack]].
		`,
	}),
	[Trait.BasicAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.BasicAttack,
		name: 'Basic Attack',
		description: prose`
			This action is considered a **Basic Attack**, meaning the target resists it with one of their Realms: a [[Body Defense]], [[Mind Defense]] or [[Soul Defense]] (the action will specify which one).
		`,
	}),
	[Trait.SpecialAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.SpecialAttack,
		name: 'Special Attack',
		description: prose`
			This action is considered a **Special Attack**, meaning the target resists it with a specific Skill (the action will specify which one).
		`,
	}),
	[Trait.BodyDefense]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.BodyDefense,
		name: 'Body Defense',
		description: prose`
			This action can be used as a **Body Defense**, to resist a [[Basic Attack]] against your [[Body]], whether it is a Body, Mind or Soul Attack.
		`,
	}),
	[Trait.MindDefense]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.MindDefense,
		name: 'Mind Defense',
		description: prose`
			This action can be used as a **Mind Defense**, to resist a [[Basic Attack]] against your [[Mind]], whether it is a Body, Mind or Soul Attack.
		`,
	}),
	[Trait.SoulDefense]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.SoulDefense,
		name: 'Soul Defense',
		description: prose`
			This action can be used as a **Soul Defense**, to resist a [[Basic Attack]] against your [[Soul]], whether it is a Body, Mind or Soul Attack.
		`,
	}),

	// Weapon Traits
	[Trait.Concealable]: new TraitDefinition({
		target: TraitTarget.Equipment,
		key: Trait.Concealable,
		name: 'Concealable',
		description: prose`
			You can conceal this piece of equipment in your body without arousing suspicion.
		`,
	}),
	[Trait.Reloadable]: new TraitDefinition({
		target: TraitTarget.Equipment,
		key: Trait.Reloadable,
		name: 'Reloadable',
		description: prose`
			You must use a [[Reload]] action to reload this equipment after each use.
		`,
	}),
	[Trait.TwoHanded]: new TraitDefinition({
		target: TraitTarget.Equipment,
		key: Trait.TwoHanded,
		name: 'Two-Handed',
		description: prose`
			This equipment must be wielded with both hands.
		`,
	}),
	[Trait.Polearm]: new TraitDefinition({
		target: TraitTarget.Equipment,
		key: Trait.Polearm,
		name: 'Polearm',
		description: prose`
			The **Melee Reach** of this equipment is \`2\` Hexes.
		`,
	}),
};

/** Action traits that a weapon can give to the attacks made with it. */
export const WEAPON_MODE_TRAITS: Trait[] = [Trait.Concentrate];

export const EQUIPMENT_TRAITS: Trait[] = Object.values(TRAITS)
	.filter(({ target }) => target === TraitTarget.Equipment)
	.map(({ key }) => key);
