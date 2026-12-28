/**
 * What is needed to validate anything that comes from outside, such as share strings and saved characters.
 * Not exported from the package, as each class knows how to parse itself.
 */

import { StatType, StatTypeName } from './types/stats/stat-type.js';
import { z } from './zod.js';

const WHOLE_NUMBER = /^\d+$/;

/** The default errors would list every possible value, and there can be dozens. */
const describeError = ({ input }: { input?: unknown }): string => {
	return input === undefined ? 'Missing value' : `Unknown value: ${JSON.stringify(input)}`;
};

const enumOf = <T extends Record<string, string>>(values: T) => z.enum(values, { error: describeError });

type OptionalKey<T extends z.ZodMiniObject> = {
	[K in keyof z.output<T>]: K extends keyof z.input<T> ? (undefined extends z.input<T>[K] ? K : never) : never;
}[keyof z.output<T>];

/** The fields of the schema, where the ones that are optional or have a default can be left out. */
export type ClassData<T extends z.ZodMiniObject> = Omit<z.output<T>, OptionalKey<T>> & {
	[K in OptionalKey<T>]?: z.output<T>[K] | undefined;
};

interface Copyable<D> {
	/** Creates another one with some of the fields changed. */
	copyWith(changes: Partial<D>): this;
}

export interface DataClass<T extends z.ZodMiniObject> {
	new (data: ClassData<T>): z.output<T> & Copyable<ClassData<T>>;
	readonly schema: T;
}

const JsonSchema = z.pipe(
	z.string(),
	z.transform((value: string, context): unknown => {
		try {
			return JSON.parse(value);
		} catch {
			context.issues.push({ code: 'custom', message: 'Invalid JSON', input: value });
			return z.NEVER;
		}
	}),
);

export const Schemas = {
	/** Any value of an enum. */
	enumOf,

	/** Any of the values, for when they are not an enum. */
	oneOf: (values: readonly unknown[]) => {
		const isKnown = z.refine(value => values.includes(value), { error: describeError });
		return z.string({ error: describeError }).check(isKnown);
	},

	/** A string with JSON that matches the schema. */
	jsonOf: <T extends z.ZodMiniType>(schema: T) => z.pipe(JsonSchema, schema),

	/**
	 * A class to extend, with all the fields of the schema and a constructor that takes them, so that they are only defined
	 * once. The constructor does not validate, as its types already do; use `instanceOf` for data that comes from outside.
	 */
	classOf: <T extends z.ZodMiniObject>(schema: T): DataClass<T> => {
		class Data {
			static readonly schema = schema;

			constructor(data: Record<string, unknown>) {
				const fields = Object.entries(schema.shape).map(([key, field]) => {
					return [key, data[key] === undefined ? Schemas.parse(field, undefined, key) : data[key]];
				});
				Object.assign(this, Object.fromEntries(fields));
			}

			copyWith(changes: Record<string, unknown>): Data {
				const ctor = this.constructor as typeof Data;
				return new ctor({ ...this, ...changes });
			}
		}
		return Data as unknown as DataClass<T>; // TypeScript cannot tell which fields were assigned
	},

	/** Data that matches the schema of the class, turned into an instance of it. */
	instanceOf: <T extends z.ZodMiniObject, R>(ctor: { new (data: ClassData<T>): R; readonly schema: T }) => {
		return z.pipe(
			ctor.schema,
			z.transform((data: z.output<T>) => new ctor(data as ClassData<T>)),
		);
	},

	/** A string with a whole number, which cannot be negative. */
	Int: z.pipe(
		z.string().check(z.regex(WHOLE_NUMBER, 'Expected a whole number')),
		z.transform((value: string) => Number(value)),
	),

	StatType: z.pipe(
		enumOf(StatTypeName),
		z.transform((name: StatTypeName) => StatType.fromName(name)),
	),

	/** Throws an error meant for the user if the data is invalid. The key is where the data itself came from, if known. */
	parse: <T extends z.core.$ZodType>(schema: T, data: unknown, key?: string): z.output<T> => {
		const result = z.safeParse(schema, data);
		if (result.success) return result.data;

		const { message, path } = result.error.issues[0]!;
		const location = describePath(key === undefined ? path : [key, ...path]);
		throw new Error(`${message} (at ${location || 'root'})`);
	},
};

/** Such as `equipment[0].name`. Unlike the one from zod, it does not quote props that have dots in their names. */
const describePath = (path: PropertyKey[]): string => {
	const parts = path.map(part => (typeof part === 'number' ? `[${part}]` : `.${String(part)}`));
	return parts.join('').replace(/^\./, '');
};
