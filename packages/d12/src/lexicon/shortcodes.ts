import { Comparable, Comparing, isEnumValue, slugify } from '@shattered-wilds/commons';

import {
	CLASS_DEFINITIONS,
	CLASS_FLAVORS,
	CLASS_ROLES,
	ClassDefinition,
	ClassRealm,
	FeatSource,
} from '../types/types.js';
import { WikiMetadata, WikiMetadataComponent } from './metadata.js';
import { WikiDatum } from './wiki.js';

/** The Role x Flavor matrix of classes for a given realm. */
export interface ClassTable {
	flavors: WikiMetadataComponent[];
	rows: {
		role: WikiMetadataComponent;
		primaryAttribute: WikiMetadataComponent;
		/** The classes for each of the flavors. */
		cells: WikiMetadataComponent[][];
	}[];
}

/** Defines how the content of each shortcode looks. */
export interface ShortcodeRenderer {
	/** A one-line summary of an entry. */
	item: (entry: WikiDatum, metadata: WikiMetadata[]) => string;
	/** The full content of an entry. */
	text: (entry: WikiDatum) => string;
	/** A list of rendered items. */
	list: (items: string[]) => string;
	classTable: (table: ClassTable) => string;
}

export type Shortcode = (...args: string[]) => string;

/** Creates the shortcodes that can be used in the lexicon, such as `{% item "Dodge" %}`. */
export const createShortcodes = (wiki: WikiDatum[], renderer: ShortcodeRenderer) => {
	const entries = new Map(wiki.map(e => [e.slug, e]));

	const getEntry = (name: string): WikiDatum => {
		const entry = entries.get(slugify(name));
		if (!entry) {
			throw new Error(`Missing lexicon entry: ${name}`);
		}
		return entry;
	};

	const renderItem = (entry: WikiDatum, excludedTags: string[]): string => {
		if (!`${entry.content}`) {
			throw new Error(`Missing content for entry: ${entry.title}`);
		}
		const excluded = excludedTags.map(tag => tag.toLowerCase());
		const metadata = entry.metadata.filter(tag => !excluded.includes(tag.key.text.toLowerCase()));
		return renderer.item(entry, metadata);
	};

	const renderList = ({
		description,
		group,
		sortKeys,
		filter,
		excludedTags = [],
	}: {
		/** What is being listed, for error messages. */
		description: string;
		group: string;
		sortKeys: string[];
		filter: (entry: WikiDatum) => boolean;
		excludedTags?: string[];
	}): string => {
		const items = wiki
			.filter(e => e.group?.name === group)
			.filter(filter)
			.sort(Comparing.by(...sortKeys.map(sortKey => Comparing.asc((e: WikiDatum) => e[sortKey] as Comparable))))
			.map(e => renderItem(e, excludedTags));
		if (items.length === 0) {
			throw new Error(`Empty list: ${description}`);
		}
		return renderer.list(items);
	};

	const hasSource = (feat: WikiDatum, ...sources: unknown[]): boolean => {
		return (feat.sources as FeatSource[]).some(source => sources.includes(source));
	};

	return {
		item: (name, excludedTags = '') => {
			return renderItem(
				getEntry(name),
				excludedTags.split(',').map(tag => tag.trim()),
			);
		},
		text: name => renderer.text(getEntry(name)),
		list: (group, sortKey, ...filters) => {
			const pairs = toPairs(filters);
			return renderList({
				description: [group, ...filters].join(' '),
				group,
				sortKeys: [sortKey],
				filter: e => matches(e, pairs),
				excludedTags: pairs.map(([key]) => key),
			});
		},
		list_feats_for_class: className => {
			const { role, flavor, realm } = getEntry(className);
			return renderList({
				description: `Feats for class ${className}`,
				group: 'Feat',
				sortKeys: ['level', 'isMinor'],
				filter: feat => hasSource(feat, role, flavor, realm),
			});
		},
		list_feats_for_source: (source, ...filters) => {
			const pairs = toPairs(filters);
			return renderList({
				description: ['Feats for source', source, ...filters].join(' '),
				group: 'Feat',
				sortKeys: ['level', 'isNotCore'],
				filter: feat => hasSource(feat, source) && matches(feat, pairs),
				excludedTags: ['source', ...pairs.map(([key]) => key)],
			});
		},
		class_table: realm => {
			if (!isEnumValue(ClassRealm)(realm)) {
				throw new Error(`Unknown class realm: ${realm}`);
			}
			return renderer.classTable(createClassTable(realm));
		},
	} satisfies Record<string, Shortcode>;
};

const toPairs = (filters: string[]): [string, string][] => {
	const keys = filters.filter((_, index) => index % 2 === 0);
	return keys.map((key, index) => [key, filters[index * 2 + 1]!]);
};

const matches = (entry: WikiDatum, pairs: [string, string][]): boolean => {
	return pairs.every(([key, value]) => entry[key] === value);
};

const createClassTable = (realm: ClassRealm): ClassTable => {
	const isInRealm = (def: { realm: ClassRealm }) => def.realm === realm;
	const flavors = Object.values(CLASS_FLAVORS).filter(isInRealm);
	const roles = Object.values(CLASS_ROLES).filter(isInRealm);
	const classes = Object.values(CLASS_DEFINITIONS).filter(isInRealm);

	const link = (text: string, page = text): WikiMetadataComponent => ({ text, slug: slugify(page) });
	const linkClass = (def: ClassDefinition) => link(def.name);

	return {
		flavors: flavors.map(({ name }) => link(name, `${name} ${realm}`)),
		rows: roles.map(role => ({
			role: link(role.name, `${role.name} ${realm}`),
			primaryAttribute: link(role.primaryAttribute.name),
			cells: flavors.map(flavor => {
				return classes.filter(def => def.role === role.name && def.flavor === flavor.name).map(linkClass);
			}),
		})),
	};
};
