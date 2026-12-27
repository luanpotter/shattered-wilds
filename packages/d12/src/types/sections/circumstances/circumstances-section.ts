import { AppliedCircumstance } from '../../character/circumstances.js';
import { CharacterSheet } from '../../character/character-sheet.js';
import { Condition } from '../../core/conditions.js';
import { Consequence } from '../../core/consequences.js';
import { Resource, ResourceValue } from '../../stats/resources.js';
import { mapEnumToRecord } from '@shattered-wilds/commons';
import { Comparing, Ordering } from 'comparrot';

export class CircumstancesSection {
	resources: Record<Resource, ResourceValue>;
	conditions: AppliedCircumstance<Condition>[];
	consequences: AppliedCircumstance<Consequence>[];
	otherCircumstances: string[];

	constructor({
		resources,
		conditions,
		consequences,
		otherCircumstances,
	}: {
		resources: Record<Resource, ResourceValue>;
		conditions: AppliedCircumstance<Condition>[];
		consequences: AppliedCircumstance<Consequence>[];
		otherCircumstances: string[];
	}) {
		this.resources = resources;
		this.conditions = conditions;
		this.consequences = consequences;
		this.otherCircumstances = otherCircumstances;
	}

	static create({ characterSheet }: { characterSheet: CharacterSheet }): CircumstancesSection {
		const { currentResources, conditions, consequences, otherCircumstances } = characterSheet.circumstances;
		const statTree = characterSheet.getStatTree();

		return new CircumstancesSection({
			resources: mapEnumToRecord(Resource, resource => currentResources.get(statTree, resource)),
			conditions: conditions.toSorted(Comparing.asc(c => c.name, Ordering.text())),
			consequences: consequences.toSorted(Comparing.asc(c => c.name, Ordering.text())),
			otherCircumstances,
		});
	}

	static serializeOtherCircumstances(circumstances: string[]): string {
		return circumstances.join('\n');
	}
}
