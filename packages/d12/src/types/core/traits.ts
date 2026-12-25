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
			Attack Actions that can only be used through a Ranged attack.
		`,
	}),
	[Trait.Concentrate]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.Concentrate,
		name: 'Concentrate',
		description: prose`
			Cannot be performed while [[Distracted]]. Performing this action while in the threat area of an enemy grants them the chance to respond with an [[Opportunity Attack]] (which could be the [[Feint]] action). You cannot perform any other [[Concentrate]] actions while concentrating.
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
	[Trait.BodyAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.BodyAttack,
		name: 'Body Attack',
		description: prose`
			This action is considered a **Body Attack**; it can be performed with an appropriate weapon using either [[STR]] or [[DEX]].\n\nTypically **Body Attacks** are resisted with a **Body Defense** Check.
		`,
	}),
	[Trait.MindAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.MindAttack,
		name: 'Mind Attack',
		description: prose`
			This action is considered a **Mind Attack**; it is performed with a [[Mind]] Attribute or Skill (for spells, the Caster's primary attribute: [[INT]], [[WIS]], or [[CHA]]).
		`,
	}),
	[Trait.SoulAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.SoulAttack,
		name: 'Soul Attack',
		description: prose`
			This action is considered a **Soul Attack**; it is performed with a [[Soul]] Attribute or Skill.
		`,
	}),
	[Trait.BasicAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.BasicAttack,
		name: 'Basic Attack',
		description: prose`
			This action is considered a **Basic Attack**, meaning it is contested by one of the target's Realms: a [[Body Defense]], [[Mind Defense]] or [[Soul Defense]].
		`,
	}),
	[Trait.SpecialAttack]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.SpecialAttack,
		name: 'Special Attack',
		description: prose`
			This action is considered a **Special Attack**, meaning it is contested by a specific Skill of the target (the action will specify which Skills are involved).
		`,
	}),
	[Trait.BodyDefense]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.BodyDefense,
		name: 'Body Defense',
		description: prose`
			This action can be used as a **Body Defense**.
		`,
	}),
	[Trait.MindDefense]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.MindDefense,
		name: 'Mind Defense',
		description: prose`
			This action can be used as a **Mind Defense**.
		`,
	}),
	[Trait.SoulDefense]: new TraitDefinition({
		target: TraitTarget.Action,
		key: Trait.SoulDefense,
		name: 'Soul Defense',
		description: prose`
			This action can be used as a **Soul Defense**.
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
