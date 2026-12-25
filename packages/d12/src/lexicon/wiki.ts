import { Comparing, getEnumKeys, Prose, prose, slugify } from '@shattered-wilds/commons';

import { CONDITIONS, COVER_TYPES, LEXICON, UPBRINGING_DEFINITIONS } from '../generated/index.js';
import {
	BASIC_EQUIPMENT,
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
	CONSEQUENCES,
	FEATS,
	FeatSource,
	TRAITS,
	DERIVED_STATS,
	Resource,
	RESOURCES,
	StatType,
} from '../types/types.js';
import { MetadataClass, WikiMetadata, WikiMetadataFrom } from './metadata.js';

/** A link to another entry. */
export interface WikiRef {
	name: string;
	slug: string;
}

export interface WikiDatum {
	slug: string;
	url: string;
	/** Top-level entries have none. */
	group: WikiRef | undefined;
	title: string;
	content: Prose;
	metadata: Array<WikiMetadata>;
	[key: string]: unknown;
}

export const refTo = (name: string, page = name): WikiRef => ({ name, slug: slugify(page) });

const buildWiki = ({
	slug,
	group,
	title,
	content,
	metadata = [],
	...other
}: {
	slug: string;
	group: WikiRef | undefined;
	title: string;
	content: Prose;
	metadata?: Array<WikiMetadata | undefined>;
	[key: string]: unknown;
}): WikiDatum => {
	return {
		slug,
		url: `/wiki/${slug}/`,
		group,
		title,
		content,
		metadata: metadata.filter((m): m is WikiMetadata => m !== undefined),
		...other,
	};
};

const actions = Object.values(ACTIONS).map(def => {
	const slug = slugify(def.name);
	const addCostMetadata = (resource: Resource, force: boolean): WikiMetadata | undefined => {
		const cost = def.costs.find(c => c.resource === resource);
		if (!cost) {
			return undefined;
		}
		return WikiMetadataFrom.cost(cost, { force });
	};

	return buildWiki({
		// wiki parameters
		group: refTo('Action'),
		slug,
		title: `${def.name}`,
		content: def.description,
		metadata: [
			WikiMetadataFrom.type(def.type),
			...def.traits.map(WikiMetadataFrom.trait),
			...getEnumKeys(Resource).map(resource => addCostMetadata(resource, resource === Resource.ActionPoint)),
		],

		// other data
		type: def.type,
		traits: def.traits,
	});
});

const arcane = Object.values(PREDEFINED_ARCANE_SPELLS).map((def, idx) => {
	const slug = `${slugify(def.name)}`;

	const combinedModifier = def.augmentations.reduce((acc, augmentation) => acc + augmentation.bonus.value, 0);
	const hasVariableModifier = def.augmentations.some(augmentation => augmentation.variable);

	return buildWiki({
		// wiki parameters
		group: refTo('Predefined Arcane Spells'),
		slug,
		title: `${def.name}`,
		content: def.description,
		order: idx,
		metadata: [
			WikiMetadataFrom.school(def.school),
			WikiMetadataFrom.numeric({
				key: 'CM',
				value: -combinedModifier,
				variable: hasVariableModifier,
			}),
			...def.traits.map(WikiMetadataFrom.trait),
		],

		// other parameters
		school: def.school,
		augmentations: def.augmentations.map(augmentation => ({
			...augmentation,
			description: augmentation.description,
		})),
		traits: def.traits,
	});
});

const classes = Object.values(CLASS_DEFINITIONS).map(def => {
	const slug = slugify(def.name);
	return buildWiki({
		// wiki parameters
		group: refTo('Classes'),
		slug,
		title: `${def.name}`,
		content: def.description,
		metadata: [WikiMetadataFrom.realm(def.realm), WikiMetadataFrom.role(def.role), WikiMetadataFrom.flavor(def.flavor)],

		// other parameters
		name: def.name,
		realm: def.realm,
		primaryAttribute: def.primaryAttribute,
		role: def.role,
		flavor: def.flavor,
	});
});

const conditions = Object.values(CONDITIONS).map(def => {
	const slug = `${slugify(def.name)}`;
	return buildWiki({
		// wiki parameters
		group: refTo('Condition'),
		slug,
		title: `${def.name}`,
		content: def.description,
	});
});

const consequences = Object.values(CONSEQUENCES).map(def => {
	const slug = `${slugify(def.name)}`;
	return buildWiki({
		// wiki parameters
		group: refTo('Consequence'),
		slug,
		title: `${def.name}`,
		content: def.description,
	});
});

const covers = Object.values(COVER_TYPES).map(def => {
	const slug = slugify(`Cover ${def.type}`);
	return buildWiki({
		// wiki parameters
		group: refTo('Cover'),
		slug,
		title: `Passive Cover - ${def.type}`,
		content: prose`${def.bonus.description} (${def.examples})`,
		order: -def.bonus.value,
	});
});

const derivedStats = Object.values(DERIVED_STATS).map(stat => {
	const slug = slugify(stat.name);
	return buildWiki({
		// wiki parameters
		group: refTo('Derived Stat'),
		slug,
		title: stat.name,
		content: stat.description,
		metadata: [],

		// other parameters
		name: stat.name,
		description: stat.description,
		formula: stat.formula,
	});
});

const computeTypeLabel = (item: Item): string => {
	const itemType = getItemType(item);
	return itemType ? MODE_TYPE_LABELS[itemType] : 'Other';
};

export const equipment = Object.values(BASIC_EQUIPMENT).map(def => {
	const item = def.generator();
	const slug = slugify(item.name);

	const type = computeTypeLabel(item);
	const bonusForSorting = item.modes.length > 0 ? Math.min(...item.modes.map(mode => mode.bonus.value)) : 0;

	return buildWiki({
		// wiki parameters
		group: refTo('Equipment'),
		slug,
		title: `${item.name}`,
		content: prose`${item.description}`,
		metadata: [
			{
				metadataClass: MetadataClass.Type,
				key: { text: 'Type' },
				value: { text: type },
			},
			...item.traits.map(WikiMetadataFrom.trait),
		],
		order: bonusForSorting,

		// other data
		type,
		traits: item.traits,
		alternativeNames: def.alternativeNames,
		modes: item.modes.map(mode => ({ description: mode.description })),
	});
});

const feats = Object.values(FEATS).map(feat => {
	const slug = slugify(feat.name);

	return buildWiki({
		// wiki parameters
		slug,
		group: refTo('Feat'),
		title: feat.name,
		content: feat.description,
		metadata: [
			WikiMetadataFrom.type(feat.type),
			WikiMetadataFrom.numeric({ key: 'Level', value: feat.level }),
			...feat.sources.map(WikiMetadataFrom.source),
		],

		// other parameters
		name: feat.name,
		type: feat.type,
		sources: feat.sources,
		level: feat.level,
		description: feat.description,
		isCore: feat.type === 'Core',
		isMajor: feat.type === 'Major',
		isMinor: feat.type === 'Minor',
		isNotCore: feat.type !== 'Core',
		isNotMajor: feat.type !== 'Major',
		isNotMinor: feat.type !== 'Minor',
	});
});

const hasFeats = (source: FeatSource): boolean => {
	return Object.values(FEATS).some(feat => feat.sources.includes(source));
};

const flavors = Object.values(CLASS_FLAVORS).map((def, idx) => {
	const title = `${def.name} ${def.realm}`;
	const slug = slugify(title);

	return buildWiki({
		// wiki parameters
		group: refTo('Class Flavors', 'Classes'),
		slug,
		title,
		content: def.description,
		metadata: [WikiMetadataFrom.realm(def.realm)],
		order: idx,

		// other parameters
		name: def.name,
		realm: def.realm,
		hasFeats: hasFeats(def.name),
	});
});

const realms = Object.values(CLASS_REALMS).map(def => {
	const slug = slugify(def.name);
	return buildWiki({
		// wiki parameters
		group: refTo('Class Realms', 'Classes'),
		slug,
		title: def.name,
		content: def.description,
		metadata: [
			{
				metadataClass: MetadataClass.Type,
				key: { text: 'Realm' },
				value: { text: def.realm.name, slug: slugify(def.realm.name) },
			},
		],

		// other parameters
		name: def.name,
		hasFeats: hasFeats(def.name),
	});
});

const resources = Object.values(RESOURCES).map(resource => {
	const slug = slugify(resource.fullName);
	return buildWiki({
		// wiki parameters
		group: refTo('Resource'),
		slug,
		title: resource.fullName,
		content: resource.description,
		metadata: [],

		// other parameters
		name: resource.fullName,
		description: resource.description,
		formula: resource.formula,
	});
});

const roles = Object.values(CLASS_ROLES).map((def, idx) => {
	const title = `${def.name} ${def.realm}`;
	const slug = slugify(title);

	return buildWiki({
		// wiki parameters
		group: refTo('Class Roles', 'Classes'),
		slug,
		title,
		content: def.description,
		metadata: [WikiMetadataFrom.realm(def.realm), WikiMetadataFrom.attribute(def.primaryAttribute)],
		order: idx,

		// other parameters
		name: def.name,
		realm: def.realm,
		primaryAttribute: def.primaryAttribute,
		hasFeats: hasFeats(def.name),
	});
});

const schools = Object.values(ARCANE_SCHOOLS).map(def => {
	const slug = `${slugify(def.name)}`;
	return buildWiki({
		// wiki parameters
		group: refTo('Arcane Schools'),
		slug,
		title: `${def.name}`,
		content: def.description,
	});
});

const stats = StatType.values
	.filter(stat => stat.name)
	.map(stat => {
		const children = StatType.childrenOf(stat);
		const slug = slugify(stat.name);
		return buildWiki({
			// wiki parameters
			group: refTo('Stat'),
			slug,
			title: stat.name,
			content: stat.description,

			// other parameters
			name: stat.name,
			hierarchy: stat.hierarchy,
			parent: stat.parent && refTo(stat.parent.name),
			description: stat.description,
			longDescription: stat.longDescription,
			exampleUsages: stat.exampleUsages,
			children: children.map(child => refTo(child.name)),
			childHierarchy: children[0]?.hierarchy ?? null,
		});
	});

const traits = Object.values(TRAITS).map(def => {
	const slug = slugify(def.name);
	return buildWiki({
		// wiki parameters
		group: refTo('Trait'),
		slug,
		title: `${def.name}`,
		content: def.description,
		metadata: [
			{
				metadataClass: MetadataClass.Trait,
				key: { text: def.target, slug: slugify(def.target) },
			},
		],

		// other data
		target: def.target,
	});
});

const upbringings = Object.values(UPBRINGING_DEFINITIONS).map(def => {
	const slug = slugify(def.name);
	return buildWiki({
		// wiki parameters
		group: refTo('Upbringings'),
		slug,
		title: `${def.name}`,
		content: def.description,
	});
});

// Lexicon entries from generated markdown files
const lexicon = Object.entries(LEXICON).map(([title, { parent, content }]) => {
	return buildWiki({
		group: parent ? refTo(parent) : undefined,
		slug: slugify(title),
		title,
		content,
	});
});

export const WIKI = [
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
	.sort(Comparing.asc(e => e.title, Comparing.text));
