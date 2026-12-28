import { Prose } from '@shattered-wilds/commons';
import {
	AppliedCircumstance,
	Circumstances,
	Condition,
	CONDITIONS,
	Consequence,
	CONSEQUENCES,
} from '@shattered-wilds/d12';
import { ActorLike } from '../foundry-shim.js';
import { parseCharacterProps } from './character.js';
import { updateActorProps } from './resources.js';

export interface CircumstanceDefinition<T extends string> {
	name: T;
	ranked: boolean;
	description: Prose;
}

/** A family of circumstances that can be applied to a character. */
export interface CircumstanceKind<T extends string> {
	label: string;
	prop: 'conditions' | 'consequences';
	definitions: Record<T, CircumstanceDefinition<T>>;
	getFrom: (circumstances: Circumstances) => AppliedCircumstance<T>[];
}

export const CONDITION_KIND: CircumstanceKind<Condition> = {
	label: 'Condition',
	prop: 'conditions',
	definitions: CONDITIONS,
	getFrom: ({ conditions }) => conditions,
};

export const CONSEQUENCE_KIND: CircumstanceKind<Consequence> = {
	label: 'Consequence',
	prop: 'consequences',
	definitions: CONSEQUENCES,
	getFrom: ({ consequences }) => consequences,
};

export const getCircumstances = <T extends string>(
	actor: ActorLike,
	kind: CircumstanceKind<T>,
): AppliedCircumstance<T>[] => {
	return kind.getFrom(Circumstances.from(parseCharacterProps(actor)));
};

/** Saves the result of `update` to the actor and returns it. */
export const updateCircumstances = async <T extends string>(
	actor: ActorLike,
	kind: CircumstanceKind<T>,
	update: (current: AppliedCircumstance<T>[]) => AppliedCircumstance<T>[],
): Promise<AppliedCircumstance<T>[]> => {
	const updated = update(getCircumstances(actor, kind));
	await updateActorProps(actor, {
		...parseCharacterProps(actor),
		[kind.prop]: Circumstances.serialize(updated),
	});
	return updated;
};

/** Saves the result of `update` to the actor. */
export const updateOtherCircumstances = async (
	actor: ActorLike,
	update: (current: string[]) => string[],
): Promise<void> => {
	const props = parseCharacterProps(actor);
	const updated = update(Circumstances.from(props).otherCircumstances);
	await updateActorProps(actor, {
		...props,
		otherCircumstances: Circumstances.serializeOthers(updated),
	});
};

/** Clears all conditions and adjusts the Exhaustion rank. */
export const applyRestToProps = (props: Record<string, string>, exhaustionDelta: number) => {
	const { consequences } = Circumstances.from(props);
	return {
		...props,
		conditions: undefined,
		consequences: Circumstances.serialize(
			Circumstances.adjustRank(consequences, Consequence.Exhaustion, exhaustionDelta),
		),
	};
};
