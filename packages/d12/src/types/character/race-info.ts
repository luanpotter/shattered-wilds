import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';
import { FeatInfo, FEATS, FeatType } from '../core/feats.js';
import { Race, RACE_DEFINITIONS } from '../core/races.js';
import { Size } from '../core/size.js';

const RacePropsSchema = z.object({
	race: z.optional(Schemas.enumOf(Race)),
	'race.half': z.optional(Schemas.enumOf(Race)),
	'race.half.combinedStats': z.optional(z.literal('true')),
});

export class RaceInfo {
	static readonly propKeys = Object.keys(RacePropsSchema.shape);

	primaryRace: Race;
	halfRace: Race | undefined;
	combineHalfRaceStats: boolean;

	constructor({
		primaryRace,
		halfRace,
		combineHalfRaceStats = false,
	}: {
		primaryRace: Race;
		halfRace?: Race | undefined;
		combineHalfRaceStats?: boolean;
	}) {
		this.primaryRace = primaryRace;
		this.halfRace = halfRace;
		this.combineHalfRaceStats = combineHalfRaceStats;
	}

	static from(props: Record<string, string>): RaceInfo | undefined {
		const data = Schemas.parse(RacePropsSchema, props);
		if (!data.race) return undefined;
		return new RaceInfo({
			primaryRace: data.race,
			halfRace: data['race.half'],
			combineHalfRaceStats: data['race.half.combinedStats'] === 'true',
		});
	}

	get size(): Size {
		return RACE_DEFINITIONS[this.primaryRace].size;
	}

	getCoreFeats(customCoreFeatParameters: Record<string, string>): FeatInfo<string | void>[] {
		const feats = Object.values(FEATS)
			.filter(feat => feat.fits({ race: this.primaryRace }))
			.filter(feat => feat.type === FeatType.Core);
		return FeatInfo.hydrateFeatDefinitions(feats, { race: this.primaryRace, ...customCoreFeatParameters });
	}

	toString(): string {
		if (this.halfRace) {
			return `Half ${this.primaryRace} / Half ${this.halfRace}`;
		}
		return this.primaryRace;
	}

	toProps(): Record<string, string> {
		return {
			race: this.primaryRace,
			...(this.halfRace ? { 'race.half': this.halfRace } : {}),
			...(this.combineHalfRaceStats ? { 'race.half.combinedStats': 'true' } : {}),
		};
	}
}
