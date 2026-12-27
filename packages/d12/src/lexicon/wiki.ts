import { getEnumKeys, Prose, prose, slugify } from '@shattered-wilds/commons';
import { Comparing, Ordering } from 'comparrot';

import { CONDITIONS, COVER_TYPES, LEXICON, UPBRINGING_DEFINITIONS } from '../generated/index.js';
import {
	ActionType,
	ArcaneSpellSchool,
	BASIC_EQUIPMENT,
	Bonus,
	getItemType,
	Item,
	MODE_TYPE_LABELS,
	ACTIONS,
	ARCANE_SCHOOLS,
	PREDEFINED_ARCANE_SPELLS,
	CLASS_DEFINITIONS,
	CLASS_FLAVORS,
	CLASS_REALMS,
	CLASS_ROLES,
	ClassFlavor,
	ClassRealm,
	ClassRole,
	CONSEQUENCES,
	FEATS,
	FeatSource,
	FeatType,
	Trait,
	TRAITS,
	TraitTarget,
	DERIVED_STATS,
	Resource,
	RESOURCES,
	StatHierarchy,
	StatType,
} from '../types/types.js';
import { MetadataClass, WikiMetadata, WikiMetadataFrom } from './metadata.js';
import { wikiPath } from './wiki-path.js';

/** A link to another entry. */
export interface WikiRef {
	name: string;
	slug: string;
}

/** What every entry has. */
interface WikiPage {
	slug: string;
	url: string;
	/** Top-level entries have none. */
	group: WikiRef | undefined;
	title: string;
	content: Prose;
	metadata: WikiMetadata[];
}

/** What each kind of entry has besides its page. */
type WikiData =
	| { kind: 'action'; type: ActionType; traits: Trait[] }
	| {
			kind: 'spell';
			order: number;
			school: ArcaneSpellSchool;
			augmentations: { description: string }[];
			traits: Trait[];
	  }
	| { kind: 'class'; realm: ClassRealm; role: ClassRole; flavor: ClassFlavor }
	| { kind: 'class-realm'; name: ClassRealm; hasFeats: boolean }
	| { kind: 'class-role'; order: number; name: ClassRole; realm: ClassRealm; hasFeats: boolean }
	| { kind: 'class-flavor'; order: number; name: ClassFlavor; realm: ClassRealm; hasFeats: boolean }
	| { kind: 'cover'; order: number }
	| {
			kind: 'equipment';
			order: number;
			type: string;
			traits: Trait[];
			alternativeNames: string[];
			modes: { description: string }[];
	  }
	| { kind: 'feat'; type: FeatType; level: number; sources: FeatSource[] }
	| {
			kind: 'stat';
			hierarchy: StatHierarchy;
			parent: WikiRef | undefined;
			children: WikiRef[];
			childHierarchy: StatHierarchy | undefined;
			longDescription: Prose | undefined;
			exampleUsages: Prose[];
	  }
	| { kind: 'trait'; target: TraitTarget }
	| { kind: 'condition' | 'consequence' | 'derived-stat' | 'lexicon' | 'resource' | 'school' | 'upbringing' };

export type WikiDatum = WikiPage & WikiData;

/** An entry of a specific kind. */
export type WikiDatumOf<Kind extends WikiData['kind']> = Extract<WikiDatum, { kind: Kind }>;

export const refTo = (name: string, page = name): WikiRef => ({ name, slug: slugify(page) });

interface PageParameters {
	slug: string;
	group: WikiRef | undefined;
	title: string;
	content: Prose;
	metadata?: (WikiMetadata | undefined)[];
}

const buildWiki = ({ slug, group, title, content, metadata = [] }: PageParameters, data: WikiData): WikiDatum => {
	return {
		slug,
		url: wikiPath(slug),
		group,
		title,
		content,
		metadata: metadata.filter(m => m !== undefined),
		...data,
	};
};

const actions = Object.values(ACTIONS).map(def => {
	const addCostMetadata = (resource: Resource, force: boolean): WikiMetadata | undefined => {
		const cost = def.costs.find(c => c.resource === resource);
		if (!cost) {
			return undefined;
		}
		return WikiMetadataFrom.cost(cost, { force });
	};

	return buildWiki(
		{
			group: refTo('Action'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
			metadata: [
				WikiMetadataFrom.type(def.type),
				...def.traits.map(WikiMetadataFrom.trait),
				...getEnumKeys(Resource).map(resource => addCostMetadata(resource, resource === Resource.ActionPoint)),
			],
		},
		{ kind: 'action', type: def.type, traits: def.traits },
	);
});

const arcane = Object.values(PREDEFINED_ARCANE_SPELLS).map((def, idx) => {
	const basicModifier = Bonus.add(def.augmentations.map(augmentation => augmentation.computeBonus(1)));
	const hasVariableModifier = def.augmentations.some(augmentation => augmentation.variable);

	return buildWiki(
		{
			group: refTo('Predefined Arcane Spells'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
			metadata: [
				WikiMetadataFrom.school(def.school),
				WikiMetadataFrom.numeric({
					key: 'CM',
					value: -basicModifier.value,
					variable: hasVariableModifier,
				}),
				...def.traits.map(WikiMetadataFrom.trait),
			],
		},
		{
			kind: 'spell',
			order: idx,
			school: def.school,
			augmentations: def.augmentations.map(({ description }) => ({ description })),
			traits: def.traits,
		},
	);
});

const classes = Object.values(CLASS_DEFINITIONS).map(def => {
	return buildWiki(
		{
			group: refTo('Classes'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
			metadata: [
				WikiMetadataFrom.realm(def.realm),
				WikiMetadataFrom.role(def.role),
				WikiMetadataFrom.flavor(def.flavor),
			],
		},
		{ kind: 'class', realm: def.realm, role: def.role, flavor: def.flavor },
	);
});

const conditions = Object.values(CONDITIONS).map(def => {
	return buildWiki(
		{
			group: refTo('Condition'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
		},
		{ kind: 'condition' },
	);
});

const consequences = Object.values(CONSEQUENCES).map(def => {
	return buildWiki(
		{
			group: refTo('Consequence'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
		},
		{ kind: 'consequence' },
	);
});

const covers = Object.values(COVER_TYPES).map(def => {
	return buildWiki(
		{
			group: refTo('Cover'),
			slug: slugify(`Cover ${def.type}`),
			title: `Passive Cover - ${def.type}`,
			content: prose`${def.bonus.description} (${def.examples})`,
		},
		{ kind: 'cover', order: -def.bonus.value },
	);
});

const derivedStats = Object.values(DERIVED_STATS).map(stat => {
	return buildWiki(
		{
			group: refTo('Derived Stat'),
			slug: slugify(stat.name),
			title: stat.name,
			content: stat.description,
		},
		{ kind: 'derived-stat' },
	);
});

const computeTypeLabel = (item: Item): string => {
	const itemType = getItemType(item);
	return itemType ? MODE_TYPE_LABELS[itemType] : 'Other';
};

const equipment = Object.values(BASIC_EQUIPMENT).map(def => {
	const item = def.generator();
	const type = computeTypeLabel(item);
	const bonusForSorting = item.modes.length > 0 ? Math.min(...item.modes.map(mode => mode.bonus.value)) : 0;

	return buildWiki(
		{
			group: refTo('Equipment'),
			slug: slugify(item.name),
			title: item.name,
			content: prose`${item.modesSummary}`,
			metadata: [
				{
					metadataClass: MetadataClass.Type,
					key: { text: 'Type' },
					value: { text: type },
				},
				...item.traits.map(WikiMetadataFrom.trait),
			],
		},
		{
			kind: 'equipment',
			order: bonusForSorting,
			type,
			traits: item.traits,
			alternativeNames: def.alternativeNames,
			modes: item.modes.map(({ description }) => ({ description })),
		},
	);
});

const feats = Object.values(FEATS).map(feat => {
	return buildWiki(
		{
			group: refTo('Feat'),
			slug: slugify(feat.name),
			title: feat.name,
			content: feat.description,
			metadata: [
				WikiMetadataFrom.type(feat.type),
				WikiMetadataFrom.numeric({ key: 'Level', value: feat.level }),
				...feat.sources.map(WikiMetadataFrom.source),
			],
		},
		{ kind: 'feat', type: feat.type, level: feat.level, sources: feat.sources },
	);
});

const hasFeats = (source: FeatSource): boolean => {
	return Object.values(FEATS).some(feat => feat.sources.includes(source));
};

const flavors = Object.values(CLASS_FLAVORS).map((def, idx) => {
	const title = `${def.name} ${def.realm}`;
	return buildWiki(
		{
			group: refTo('Class Flavors', 'Classes'),
			slug: slugify(title),
			title,
			content: def.description,
			metadata: [WikiMetadataFrom.realm(def.realm)],
		},
		{ kind: 'class-flavor', order: idx, name: def.name, realm: def.realm, hasFeats: hasFeats(def.name) },
	);
});

const realms = Object.values(CLASS_REALMS).map(def => {
	return buildWiki(
		{
			group: refTo('Class Realms', 'Classes'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
			metadata: [
				{
					metadataClass: MetadataClass.Type,
					key: { text: 'Realm' },
					value: { text: def.realm.name, slug: slugify(def.realm.name) },
				},
			],
		},
		{ kind: 'class-realm', name: def.name, hasFeats: hasFeats(def.name) },
	);
});

const resources = Object.values(RESOURCES).map(resource => {
	return buildWiki(
		{
			group: refTo('Resource'),
			slug: slugify(resource.fullName),
			title: resource.fullName,
			content: resource.description,
		},
		{ kind: 'resource' },
	);
});

const roles = Object.values(CLASS_ROLES).map((def, idx) => {
	const title = `${def.name} ${def.realm}`;
	return buildWiki(
		{
			group: refTo('Class Roles', 'Classes'),
			slug: slugify(title),
			title,
			content: def.description,
			metadata: [WikiMetadataFrom.realm(def.realm), WikiMetadataFrom.attribute(def.primaryAttribute)],
		},
		{ kind: 'class-role', order: idx, name: def.name, realm: def.realm, hasFeats: hasFeats(def.name) },
	);
});

const schools = Object.values(ARCANE_SCHOOLS).map(def => {
	return buildWiki(
		{
			group: refTo('Arcane Schools'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
		},
		{ kind: 'school' },
	);
});

const stats = StatType.values
	.filter(stat => stat.name)
	.map(stat => {
		const children = StatType.childrenOf(stat);
		return buildWiki(
			{
				group: refTo('Stat'),
				slug: slugify(stat.name),
				title: stat.name,
				content: stat.description,
			},
			{
				kind: 'stat',
				hierarchy: stat.hierarchy,
				parent: stat.parent && refTo(stat.parent.name),
				children: children.map(child => refTo(child.name)),
				childHierarchy: children[0]?.hierarchy,
				longDescription: stat.longDescription,
				exampleUsages: stat.exampleUsages,
			},
		);
	});

const traits = Object.values(TRAITS).map(def => {
	return buildWiki(
		{
			group: refTo('Trait'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
			metadata: [
				{
					metadataClass: MetadataClass.Trait,
					key: { text: def.target, slug: slugify(def.target) },
				},
			],
		},
		{ kind: 'trait', target: def.target },
	);
});

const upbringings = Object.values(UPBRINGING_DEFINITIONS).map(def => {
	return buildWiki(
		{
			group: refTo('Upbringings'),
			slug: slugify(def.name),
			title: def.name,
			content: def.description,
		},
		{ kind: 'upbringing' },
	);
});

// Lexicon entries from generated markdown files
const lexicon = Object.entries(LEXICON).map(([title, { parent, content }]) => {
	return buildWiki(
		{
			group: parent ? refTo(parent) : undefined,
			slug: slugify(title),
			title,
			content,
		},
		{ kind: 'lexicon' },
	);
});

export const WIKI: WikiDatum[] = [
	...actions,
	...arcane,
	...classes,
	...conditions,
	...consequences,
	...covers,
	...derivedStats,
	...equipment,
	...feats,
	...flavors,
	...lexicon,
	...realms,
	...resources,
	...roles,
	...schools,
	...stats,
	...traits,
	...upbringings,
]

	.filter(e => e.slug)
	.sort(Comparing.asc(e => e.title, Ordering.text()));
