import { Shortcode } from './shortcodes.js';
import { replaceWikiLinks } from './wiki-links.js';

/** The name of the shortcode, then its arguments. */
const SHORTCODE = /\{%\s*(\w+)([^%]*)%\}/g;

/** Expands shortcodes and wiki links. Any shortcode that cannot be expanded is an error, so that it never gets to a page. */
export class MarkdownPreProcessor {
	private shortcodes: Record<string, Shortcode>;

	constructor({ shortcodes }: { shortcodes: Record<string, Shortcode> }) {
		this.shortcodes = shortcodes;
	}

	private processShortcodes = (value: string): string => {
		const result = value.replace(SHORTCODE, (match, name, args) => {
			const shortcode = this.shortcodes[name];
			if (!shortcode) throw new Error(`Unknown shortcode: ${match}`);
			return shortcode(...parseLiquidArgs(args));
		});
		if (result.includes('{%')) throw new Error(`Malformed shortcode in: ${result}`);
		return result;
	};

	process = (value: string): string => {
		return replaceWikiLinks(this.processShortcodes(value), ({ label, path }) => `[${label}](${path})`);
	};
}

const parseLiquidArgs = (args: string): string[] => {
	const result: string[] = [];
	let current = '';
	let inQuotes = false;
	let escapeNext = false;

	const maybeAdd = () => {
		const value = current.trim().replace(/,$/g, '');
		if (value) {
			result.push(value);
		}
	};

	for (let i = 0; i < args.length; i++) {
		const char = args[i];

		if (escapeNext) {
			current += char;
			escapeNext = false;
			continue;
		}

		if (char === '\\') {
			escapeNext = true;
			continue;
		}

		if (char === '"') {
			inQuotes = !inQuotes;
			continue;
		}

		if (char === ' ' && !inQuotes) {
			maybeAdd();
			current = '';
			continue;
		}

		current += char;
	}
	maybeAdd();

	return result;
};
