import { isEnumValue } from '@shattered-wilds/commons';

import {
	CLASS_DEFINITIONS,
	CLASS_FLAVORS,
	CLASS_ROLES,
	ClassFlavorDefinition,
	ClassRealm,
	ClassRoleDefinition,
	PRIMARY_WEAPON_TYPES,
	RACE_DEFINITIONS,
	RacialStatModifier,
	SIZES,
} from '../types/types.js';

/** What to show in each column, by its title. Both can have wiki links. */
type Columns<T> = Record<string, (row: T) => string | number>;

/** Creates one of the `TABLES`, in Markdown. */
export const createTable = (name: string, ...args: string[]): string => {
	const table = TABLES[name];
	if (!table) throw new Error(`Unknown table: ${name}`);
	return table(...args);
};

const toMarkdown = <T>(rows: T[], columns: Columns<T>): string => {
	const titles = Object.keys(columns);
	const getters = Object.values(columns);

	const toLine = (cells: (string | number)[]) => `| ${cells.join(' | ')} |`;
	const lines = rows.map(row => toLine(getters.map(getCell => getCell(row))));
	return [toLine(titles), toLine(titles.map(() => '---')), ...lines].join('\n');
};

/** The classes of a realm, by role and flavor. */
const createClassTable = (realm: string): string => {
	if (!isEnumValue(ClassRealm)(realm)) throw new Error(`Unknown class realm: ${realm}`);

	const isInRealm = (def: { realm: ClassRealm }) => def.realm === realm;
	const roles = Object.values(CLASS_ROLES).filter(isInRealm);
	const flavors = Object.values(CLASS_FLAVORS).filter(isInRealm);

	const link = (name: string) => `[[${name} ${realm} | ${name}]]`;
	const toFlavorColumn = (flavor: ClassFlavorDefinition) => {
		return [link(flavor.name), (role: ClassRoleDefinition) => findClasses(role, flavor)] as const;
	};

	return toMarkdown(roles, {
		'Role / Flavor': role => `${link(role.name)} ([[${role.primaryAttribute.name}]])`,
		...Object.fromEntries(flavors.map(toFlavorColumn)),
	});
};

const findClasses = (role: ClassRoleDefinition, flavor: ClassFlavorDefinition): string => {
	const classes = Object.values(CLASS_DEFINITIONS).filter(def => def.role === role.name && def.flavor === flavor.name);
	return classes.map(def => `[[${def.name}]]`).join(', ');
};

const describeRacialModifiers = (modifiers: RacialStatModifier[]): string => {
	if (modifiers.length === 0) return 'Neutral';
	return modifiers.map(({ statType, value }) => `${value.description} [[${statType.name}]]`).join(', ');
};

const TABLES: Record<string, (...args: string[]) => string> = {
	Class: createClassTable,
	'Primary Weapon Type': () => {
		return toMarkdown(Object.entries(PRIMARY_WEAPON_TYPES), {
			'Primary Weapon Type': ([type]) => type,
			'Base Attribute': ([, def]) => `[[${def.statType.name}]]`,
			'Power Tier': ([, def]) => `T${def.powerTier}`,
		});
	},
	Race: () => {
		return toMarkdown(Object.values(RACE_DEFINITIONS), {
			Race: race => race.name,
			'Racial Modifiers': race => describeRacialModifiers(race.modifiers),
			Size: race => race.size,
			'Typical Upbringings': race => race.typicalUpbringings.join(', '),
		});
	},
	Size: () => {
		return toMarkdown(Object.values(SIZES), {
			Size: size => size.name,
			'Hex Grid Size': size => size.hexGridSize,
		});
	},
};
