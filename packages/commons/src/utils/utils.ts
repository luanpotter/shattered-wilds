/**
 * Maps all values of an enum to a Record<Enum, T> in a type-safe manner.
 * Ensures that all enum values are mapped by requiring a mapper function
 * that takes each enum value and returns the corresponding mapped value.
 *
 * @param enumObject The enum object (e.g., ActionType)
 * @param mapper Function that maps each enum value to the desired type T
 * @returns Record<EnumType, T> with all enum values mapped
 */
export const mapEnumToRecord = <E extends string | number, T>(
	enumObject: Record<string, E>,
	mapper: (enumValue: E) => T,
): Record<E, T> => {
	const result = {} as Record<E, T>;

	for (const enumValue of Object.values(enumObject)) {
		result[enumValue] = mapper(enumValue);
	}

	return result;
};

/**
 * Type-safe equivalent to Object.keys() for Records with enum keys.
 * Returns the keys with their proper enum type instead of string[].
 *
 * @param record A Record<K, T> where K is an enum type
 * @returns Array of keys with type K[] (instead of string[])
 */
export const getRecordKeys = <K extends string | number, T>(record: Record<K, T>): K[] => {
	return Object.keys(record) as K[];
};

/**
 * Type-safe equivalent to Object.values() for Records.
 * Returns the values with their proper type instead of unknown[].
 *
 * @param record A Record<K, T>
 * @returns Array of values with type T[]
 */
export const getRecordValues = <K extends string | number, T>(record: Record<K, T>): T[] => {
	return Object.values<T>(record);
};

/**
 * Type-safe function to get all keys of an enum as an array.
 * @param enumObject the enum object
 * @returns array of enum keys with proper type of E[] (not string[])
 */
export const getEnumKeys = <E extends string | number>(enumObject: Record<string, E>): E[] => {
	return Object.values(enumObject);
};

/**
 * Filters a list to only include instances of a specific class/constructor.
 * @param list - The list to filter
 * @param ctor - The class/constructor to filter by
 * @returns A new list containing only instances of the specified class
 */
export const filterInstanceOf = <T>(list: unknown[], ctor: new (...args: never[]) => T): T[] => {
	return list.filter(item => item instanceof ctor) as T[];
};

/**
 * Convert a number to an ordinal string, for example 1 -> "1st", 7 -> "7th" or 22 -> "22nd".
 * @param number - The number to convert
 * @returns The ordinal string
 */
export const numberToOrdinal = (number: number): string => {
	const suffix =
		number % 100 === 11 || number % 100 === 12 || number % 100 === 13
			? 'th'
			: {
					1: 'st',
					2: 'nd',
					3: 'rd',
				}[number % 10] || 'th';
	return `${number}${suffix}`;
};

/** The names that wiki entries can have: letters, digits, and the symbols that `slugify` replaces. */
export const WIKI_NAME = /^[a-z0-9 &'/-]+$/i;

/** Slugs only keep letters and digits; anything else separates words. */
const SLUG_SEPARATOR = /[^a-z0-9]+/;

/**
 * Converts arbitrary names to wiki page urls, e.g. `Bow & Arrows` to `bow-and-arrows`.
 * @param str - The string to convert
 * @returns The slugified string
 */
export const slugify = (str: string): string => {
	const words = str.toLowerCase().replace(/'/g, '').replace(/&/g, ' and ').split(SLUG_SEPARATOR);
	return words.filter(word => word).join('-');
};

/**
 * Type guard to check if a value is a valid enum value.
 * Usage:
 * const myValues = array.filter(isEnumValue(MyEnum));
 */
export const isEnumValue = <T extends Record<string, string | number>>(
	enumObj: T,
): ((value: unknown) => value is T[keyof T]) => {
	return (value: unknown): value is T[keyof T] => {
		return Object.values(enumObj).includes(value as T[keyof T]);
	};
};

/**
 * Returns the last element of an array, or null if the array is empty.
 */
export const lastOrNull = <T>(array?: readonly T[]): T | null => {
	if (!array) {
		return null;
	}
	if (array.length === 0) {
		return null;
	}
	return array[array.length - 1] ?? null;
};

/**
 * Joins a list of strings into a human-readable list in the format "A, B, and C".
 * @param items - The list of strings to join
 * @returns The human-readable list
 */
export const joinHumanReadableList = (items: string[]): string => {
	return items
		.map((str, idx, arr) => {
			if (arr.length === 1) {
				return str;
			} else if (idx === 0) {
				return str;
			} else if (idx === arr.length - 1 && arr.length === 2) {
				return ` and ${str}`;
			} else if (idx === arr.length - 1) {
				return `, and ${str}`;
			} else {
				return `, ${str}`;
			}
		})
		.join('');
};
