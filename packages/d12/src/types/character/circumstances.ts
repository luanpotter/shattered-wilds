import { mapEnumToRecord } from '@shattered-wilds/commons';
import { PropFormat } from '../../prop-format.js';
import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';
import { Condition } from '../core/conditions.js';
import { Consequence, Exhaustion } from '../core/consequences.js';
import { Resource, ResourceValue } from '../stats/resources.js';
import { CircumstanceModifier, ModifierSource, StatModifier, StatTree } from '../stats/stat-tree.js';

/** Stands for whatever the maximum is, so that it does not have to be updated along with it. */
const MAX_VALUE = -1;

const CurrentResourcesSchema = z.object(mapEnumToRecord(Resource, () => z._default(Schemas.Int, MAX_VALUE)));

export class CurrentResources extends Schemas.classOf(CurrentResourcesSchema) {
	static from(props: Record<string, string>): CurrentResources {
		return Schemas.parse(Schemas.instanceOf(CurrentResources), props);
	}

	toProps(): Record<string, string> {
		const props: Record<string, string> = {};
		for (const resource of Object.values(Resource)) {
			const value = this[resource];
			if (value !== MAX_VALUE) {
				props[resource] = String(value);
			}
		}
		return props;
	}

	get(statTree: StatTree, resource: Resource): ResourceValue {
		const max = statTree.computeResource(resource).value;
		const current = this[resource];
		return {
			resource,
			current: current === MAX_VALUE ? max : current,
			max,
		};
	}
}

export type AppliedCircumstance<T> = {
	name: T;
	rank: number;
};

const readRank = (value: string): unknown => {
	const { name, detail: rank } = PropFormat.detail.read(value);
	return { name, rank };
};

/** Such as `Prone, Exhaustion#2`. */
const rankedListOf = <T extends Record<string, string>>(names: T) => {
	const RankedSchema = z.object({ name: Schemas.enumOf(names), rank: z._default(Schemas.Int, 0) });
	return PropFormat.names.schemaOf(z.pipe(z.transform(readRank), RankedSchema));
};

const CircumstancePropsSchema = z.object({
	conditions: z._default(rankedListOf(Condition), () => []),
	consequences: z._default(rankedListOf(Consequence), () => []),
	otherCircumstances: z._default(PropFormat.lines.schemaOf(z.string().check(z.minLength(1))), () => []),
});

const CircumstancesSchema = z.extend(CircumstancePropsSchema, { currentResources: z.instanceof(CurrentResources) });

export class Circumstances extends Schemas.classOf(CircumstancesSchema) {
	static readonly propKeys = Object.keys(CircumstancePropsSchema.shape);

	applyCircumstanceModifiers(statModifier: StatModifier): StatModifier {
		// TODO: implement other circumstances; for now, we will only consider Exhaustion
		const exhaustionRank = this.consequences.find(c => c.name === Consequence.Exhaustion)?.rank ?? 0;
		const exhaustionBonus = Exhaustion.fromRank(exhaustionRank).bonus;

		if (exhaustionBonus == null || exhaustionBonus.isZero) {
			return statModifier;
		}

		const exhaustionModifier = new CircumstanceModifier({
			source: ModifierSource.Circumstance,
			name: `Exhaustion (${exhaustionRank})`,
			value: exhaustionBonus,
		});

		return statModifier.withAdditionalCM(exhaustionModifier);
	}

	toProps(): Record<string, string> {
		const props = {} as Record<string, string>;
		const conditions = Circumstances.serialize(this.conditions);
		if (conditions) {
			props.conditions = conditions;
		}
		const consequences = Circumstances.serialize(this.consequences);
		if (consequences) {
			props.consequences = consequences;
		}
		const otherCircumstances = Circumstances.serializeOthers(this.otherCircumstances);
		if (otherCircumstances) {
			props.otherCircumstances = otherCircumstances;
		}
		Object.assign(props, this.currentResources.toProps());
		return props;
	}

	/** Returns undefined if there are none, as then the prop must not exist. */
	static serialize<T extends string>(circumstances: AppliedCircumstance<T>[]): string | undefined {
		return PropFormat.names.write(circumstances.map(c => PropFormat.detail.write(c.name, c.rank || undefined)));
	}

	/** Leaves out the blank ones, as deleting the text of a circumstance removes it. */
	static serializeOthers(circumstances: string[]): string | undefined {
		return PropFormat.lines.write(circumstances.map(text => text.trim()).filter(text => text !== ''));
	}

	/** Changes the rank of a single circumstance, adding or removing it as needed. */
	static adjustRank<T>(circumstances: AppliedCircumstance<T>[], name: T, delta: number): AppliedCircumstance<T>[] {
		const current = circumstances.find(c => c.name === name);
		const others = circumstances.filter(c => c.name !== name);
		const rank = (current?.rank ?? 0) + delta;
		return rank > 0 ? [...others, { name, rank }] : others;
	}

	static from(props: Record<string, string>): Circumstances {
		const data = { ...props, currentResources: CurrentResources.from(props) };
		return Schemas.parse(Schemas.instanceOf(Circumstances), data);
	}

	static empty(): Circumstances {
		return this.from({});
	}
}
