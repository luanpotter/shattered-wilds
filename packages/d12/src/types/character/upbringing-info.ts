import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';
import { FeatInfo, FEATS, FeatType } from '../core/feats.js';
import { Upbringing } from '../core/races.js';
import { StatType } from '../stats/stat-type.js';

const UpbringingPropsSchema = z.object({
	upbringing: z.optional(Schemas.enumOf(Upbringing)),
	'upbringing.plus': z.optional(Schemas.StatType),
	'upbringing.minus': z.optional(Schemas.StatType),
});

export class UpbringingInfo {
	static readonly propKeys = Object.keys(UpbringingPropsSchema.shape);

	upbringing: Upbringing;
	/** The attributes that get a +1 and a -1, chosen by the player, and so they might not be set yet. */
	plusModifier: StatType | undefined;
	minusModifier: StatType | undefined;

	constructor({
		upbringing,
		plusModifier,
		minusModifier,
	}: {
		upbringing: Upbringing;
		plusModifier?: StatType | undefined;
		minusModifier?: StatType | undefined;
	}) {
		this.upbringing = upbringing;
		this.plusModifier = plusModifier;
		this.minusModifier = minusModifier;
	}

	static from(props: Record<string, string>): UpbringingInfo | undefined {
		const data = Schemas.parse(UpbringingPropsSchema, props);
		if (!data.upbringing) return undefined;
		return new UpbringingInfo({
			upbringing: data.upbringing,
			plusModifier: data['upbringing.plus'],
			minusModifier: data['upbringing.minus'],
		});
	}

	getCoreFeats(customCoreFeatParameters: Record<string, string>): FeatInfo<string | void>[] {
		const parameters = {
			upbringing: this.upbringing,
			...(this.plusModifier ? { 'upbringing-favored-modifier': this.plusModifier.name } : {}),
			...(this.minusModifier ? { 'upbringing-disfavored-modifier': this.minusModifier.name } : {}),
			...customCoreFeatParameters,
		};
		const feats = Object.values(FEATS)
			.filter(feat => feat.fits({ upbringing: this.upbringing }))
			.filter(feat => feat.type === FeatType.Core)
			// there is no feat for a modifier until its attribute is chosen
			.filter(({ parameter }) => !parameter || parameter.id in parameters);
		return FeatInfo.hydrateFeatDefinitions(feats, parameters);
	}

	toString(): string {
		return this.upbringing;
	}

	toProps(): Record<string, string> {
		return {
			upbringing: this.upbringing,
			...(this.plusModifier ? { 'upbringing.plus': this.plusModifier.name } : {}),
			...(this.minusModifier ? { 'upbringing.minus': this.minusModifier.name } : {}),
		};
	}
}
