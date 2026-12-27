import { isEnumValue, slugify, WIKI_NAME } from '@shattered-wilds/commons';
import { Comparing } from 'comparrot';

import {
	CLASS_DEFINITIONS,
	CLASS_FLAVORS,
	CLASS_ROLES,
	ClassDefinition,
	ClassRealm,
	FEAT_TYPE_ORDER,
	SIZES,
} from '../types/types.js';
import { WikiMetadata, WikiMetadataComponent } from './metadata.js';
import { WikiDatum, WikiDatumOf } from './wiki.js';

const BY_LEVEL_AND_TYPE = Comparing.by<WikiDatumOf<'feat'>>(
	Comparing.asc(feat => feat.level),
	Comparing.asc(feat => feat.type, FEAT_TYPE_ORDER),
);

/** The path of an entry's file, which has underscores instead of spaces. */
const LEXICON_FILE = /^docs\/lexicon\/(\w+)\.md$/;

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
	statTree: () => string;
	markdown: (text: string) => string;
}

export type Shortcode = (...args: string[]) => string;

/** Creates the shortcodes that can be used in the lexicon, such as `{% item "Dodge" %}`. */
export const createShortcodes = (wiki: WikiDatum[], renderer: ShortcodeRenderer) => {
	const entries = new Map(wiki.map(e => [e.slug, e]));

	const getEntry = (name: string): WikiDatum => {
		if (!WIKI_NAME.test(name)) {
			throw new Error(`Invalid entry name: ${name}`);
		}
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
		entries,
		excludedTags = [],
	}: {
		/** What is being listed, for error messages. */
		description: string;
		entries: WikiDatum[];
		/** Tags to hide, by the text they start with: `Type` for "Type: Attack", `Action` for "Action". */
		excludedTags?: string[];
	}): string => {
		if (entries.length === 0) {
			throw new Error(`Empty list: ${description}`);
		}
		return renderer.list(entries.map(e => renderItem(e, excludedTags)));
	};

	const findFeats = (...sources: string[]): WikiDatumOf<'feat'>[] => {
		return wiki.filter(e => e.kind === 'feat').filter(feat => feat.sources.some(source => sources.includes(source)));
	};

	return {
		item: (name, excludedTags = '') => {
			return renderItem(
				getEntry(name),
				excludedTags.split(',').map(tag => tag.trim()),
			);
		},
		text: name => renderer.text(getEntry(name)),
		include: path => {
			if (path === 'stat-tree.html') return renderer.statTree();

			const name = path.match(LEXICON_FILE)?.[1];
			if (!name) throw new Error(`Unknown include: ${path}`);
			return renderer.text(getEntry(name.replaceAll('_', ' ')));
		},
		list: (group, sortKey, ...filters) => {
			const pairs = toPairs(filters);
			return renderList({
				description: [group, ...filters].join(' '),
				entries: wiki
					.filter(e => e.group?.name === group)
					.filter(e => matches(e, pairs))
					.sort(Comparing.asc(e => getSortValue(e, sortKey))),
				excludedTags: filters,
			});
		},
		list_feats_for_class: className => {
			const entry = getEntry(className);
			if (entry.kind !== 'class') {
				throw new Error(`Not a class: ${className}`);
			}
			return renderList({
				description: `Feats for class ${className}`,
				entries: findFeats(entry.role, entry.flavor, entry.realm).sort(BY_LEVEL_AND_TYPE),
			});
		},
		list_feats_for_source: (source, ...filters) => {
			const pairs = toPairs(filters);
			return renderList({
				description: ['Feats for source', source, ...filters].join(' '),
				entries: findFeats(source)
					.filter(feat => matches(feat, pairs))
					.sort(BY_LEVEL_AND_TYPE),
				excludedTags: ['source', ...filters],
			});
		},
		class_table: realm => {
			if (!isEnumValue(ClassRealm)(realm)) {
				throw new Error(`Unknown class realm: ${realm}`);
			}
			return renderer.classTable(createClassTable(realm));
		},
		size_table: () => renderer.markdown(createSizeTable()),
	} satisfies Record<string, Shortcode>;
};

const toPairs = (filters: string[]): [string, string][] => {
	const keys = filters.filter((_, index) => index % 2 === 0);
	return keys.map((key, index) => [key, filters[index * 2 + 1]!]);
};

/** Reads a field by the name written in a shortcode. */
const getField = (entry: WikiDatum, name: string): unknown => {
	const fields: Record<string, unknown> = { ...entry };
	if (!(name in fields)) {
		throw new Error(`Unknown field ${name}: ${entry.title}`);
	}
	return fields[name];
};

const getSortValue = (entry: WikiDatum, name: string): string | number => {
	const value = getField(entry, name);
	if (typeof value !== 'string' && typeof value !== 'number') {
		throw new Error(`Cannot sort by ${name}: ${entry.title}`);
	}
	return value;
};

const matches = (entry: WikiDatum, pairs: [string, string][]): boolean => {
	return pairs.every(([key, value]) => getField(entry, key) === value);
};

const createSizeTable = (): string => {
	const rows = Object.values(SIZES).map(({ name, hexGridSize }) => `| ${name} | ${hexGridSize} |`);
	return ['| Size | Hex Grid Size |', '|------|---------------|', ...rows].join('\n');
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
