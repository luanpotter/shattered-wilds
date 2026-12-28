import { z } from './zod.js';

/**
 * How the values of the props of a character are written. Most are a single text, number or name. For the others:
 *
 * - A name can have a detail after a `#`, such as `Exhaustion#2`.
 * - Lists of known names are separated by commas, such as `Prone, Exhaustion#2`.
 * - Lists with anything typed by the player have one entry per line, so that they can use any character.
 *
 * There is nothing to escape. An empty list has no prop at all, so writing it returns undefined.
 */
export const PropFormat = {
	detail: {
		write(name: string, detail?: string | number): string {
			if (name.includes('#')) {
				throw new Error(`Names cannot have a #: ${name}`);
			}
			return detail === undefined ? name : `${name}#${detail}`;
		},

		/** Only the first `#` counts, so the detail itself can have more of them. */
		read(value: string): { name: string; detail: string | undefined } {
			const [name = '', ...rest] = value.split('#');
			return { name, detail: rest.length > 0 ? rest.join('#') : undefined };
		},
	},

	names: {
		write: (names: string[]): string | undefined => writeList(names, ', '),
		schemaOf: <T extends z.ZodMiniType>(entry: T) => listOf(entry, ','),
	},

	lines: {
		write(entries: string[]): string | undefined {
			const invalid = entries.find(entry => entry.includes('\n'));
			if (invalid !== undefined) {
				throw new Error(`Entries of a list cannot have line breaks: ${invalid}`);
			}
			return writeList(entries, '\n');
		},
		schemaOf: <T extends z.ZodMiniType>(entry: T) => listOf(entry, '\n'),
	},
};

const writeList = (entries: string[], separator: string): string | undefined => {
	return entries.length > 0 ? entries.join(separator) : undefined;
};

const listOf = <T extends z.ZodMiniType>(entry: T, separator: string) => {
	const split = (value: string): unknown => value.split(separator).map(part => part.trim());
	return z.pipe(z.pipe(z.string(), z.transform(split)), z.array(entry));
};
