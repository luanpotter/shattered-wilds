import { describe, it, expect } from 'vitest';
import { Feat, FEATS, FeatInfo } from './feats.js';

describe('FEATS parameter binding and hydration', () => {
	it('every feat can be hydrated', () => {
		for (const def of Object.values(FEATS)) {
			const param = def.parameter;

			if (param) {
				expect(param.id).not.toBe('');
				expect(param.values).not.toEqual([]);

				for (const value of param.values) {
					const info = FeatInfo.hydrateFeatDefinition(def, { [param.id]: value });
					expect(info.parameter).toBe(value);
					expect(info.feat).toBe(def);
				}
			} else {
				const info = FeatInfo.hydrateFeatDefinition(def, {});
				expect(info.parameter).toBeUndefined();
				expect(info.feat).toBe(def);
			}
		}
	});

	it('has modifiers and a description that depend on the parameter', () => {
		const info = FeatInfo.hydrateFeatDefinition(FEATS.SkillSpecialization, { skill: 'Finesse' });
		expect(info.modifiers.map(({ statType, value }) => `${statType}: ${value.description}`)).toEqual([
			'Finesse: +1',
			'Evasiveness: -1',
			'Agility: -1',
		]);
		expect(`${info.description}`).toContain('* Evasiveness: -1');
	});

	it('only accepts other values if the parameter can be any text', () => {
		const trade = FeatInfo.hydrateFeatDefinition(FEATS.TradeSpecialization, { trade: 'Herbalist' });
		expect(trade.name).toBe('Trade Specialization (Other: Herbalist)');
		expect(`${trade.description}`).toContain('**Herbalist**');

		const hydrateRace = (parameters: Record<string, string>) => {
			return () => FeatInfo.hydrateFeatDefinition(FEATS.RacialModifier, parameters);
		};
		expect(hydrateRace({ race: 'Banana' })).toThrow('Unknown value: "Banana" (at race)');
		expect(hydrateRace({})).toThrow('Racial Modifier needs a Race (at race)');
	});

	it('uses the general description until the parameter is chosen', () => {
		const def = FEATS[Feat.SignatureSpell];
		const describeFeat = (parameters: Record<string, string>) => {
			return `${FeatInfo.hydrateFeatDefinition(def, parameters).description}`;
		};
		expect(describeFeat({})).toBe(`${def.description}`);
		expect(describeFeat({ [FeatInfo.coreFeatPropKey(Feat.SignatureSpell)]: 'Fireball' })).toContain('**Fireball**');
	});
});
