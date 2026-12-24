/** Tells `sort` and `toSorted` which of two items goes first. */
export type Comparator<T> = (a: T, b: T) => number;

/** Values with a natural order. */
export type Comparable = string | number | boolean | Date;

/** A way to compare values in both directions. */
export interface Order<V> {
	readonly asc: Comparator<V>;
	readonly desc: Comparator<V>;
}

type Missing = null | undefined;

interface Direction {
	/** Compares the items themselves. */
	<T extends Comparable>(): Comparator<T>;
	/** Compares a value selected from each item by its natural order. */
	<T>(select: (item: T) => Comparable): Comparator<T>;
	/** Compares a value selected from each item by the given order. */
	<T, V>(select: (item: T) => V, order: Order<V>): Comparator<T>;
}

interface MissingPlacement {
	/** Compares the other values by their natural order. */
	(): Order<Comparable | Missing>;
	/** Compares the other values by the given order. */
	<V>(order: Order<V>): Order<V | Missing>;
}

const createOrder = <V>(compare: Comparator<V>): Order<V> => {
	return { asc: compare, desc: (a, b) => compare(b, a) };
};

const natural = createOrder<Comparable>((a, b) => {
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
});

const createDirection = (direction: keyof Order<unknown>): Direction => {
	return <T, V>(select?: (item: T) => V, order?: Order<V>): Comparator<T> => {
		// without a `select` or `order`, the values are always `Comparable` (see `Direction`)
		const getValue = select ?? ((item: T) => item as unknown as V);
		const compare = (order ?? natural)[direction] as Comparator<V>;
		return (a, b) => compare(getValue(a), getValue(b));
	};
};

const isMissing = (value: unknown): value is Missing => value === null || value === undefined;

const createMissingPlacement = (missingFirst: boolean): MissingPlacement => {
	const place = <V>(compare: Comparator<V>): Comparator<V | Missing> => {
		return (a, b) => {
			if (isMissing(a) && isMissing(b)) return 0;
			if (isMissing(a)) return missingFirst ? -1 : 1;
			if (isMissing(b)) return missingFirst ? 1 : -1;
			return compare(a, b);
		};
	};
	return <V>(order?: Order<V>): Order<V | Missing> => {
		// without an `order`, the values are always `Comparable` (see `MissingPlacement`)
		const { asc, desc } = (order ?? natural) as Order<V>;
		return { asc: place(asc), desc: place(desc) };
	};
};

const collator = new Intl.Collator();

/**
 * Type-safe comparators for `sort` and `toSorted`.
 *
 * @example
 * feats.sort(Comparing.asc(feat => feat.level));
 * feats.sort(Comparing.by(
 *   Comparing.desc(feat => feat.level),
 *   Comparing.asc(feat => feat.name, Comparing.text),
 * ));
 * characters.sort(Comparing.desc(character => character.initiative, Comparing.nullsLast()));
 */
export const Comparing = {
	/** Smallest first. */
	asc: createDirection('asc'),

	/** Largest first. */
	desc: createDirection('desc'),

	/** Uses each comparator in turn, until one of them tells the items apart. */
	by: <T>(...comparators: Comparator<T>[]): Comparator<T> => {
		return (a, b) => {
			for (const comparator of comparators) {
				const result = comparator(a, b);
				if (result !== 0) return result;
			}
			return 0;
		};
	},

	/** Creates an order from a function that compares two values, smallest first. */
	order: createOrder,

	/** Alphabetical order, regardless of case and accents. */
	text: createOrder<string>((a, b) => collator.compare(a, b)),

	/** Accepts missing values and puts them first in both directions. */
	nullsFirst: createMissingPlacement(true),

	/** Accepts missing values and puts them last in both directions. */
	nullsLast: createMissingPlacement(false),
};
