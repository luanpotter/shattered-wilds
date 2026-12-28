const PARAGRAPH_BREAK = /\n\s*\n/;
const LINE_INDENT = /\n([\t ]*)(?!\s)/g;
const LINE_BREAK = /\r?\n/g;
const TRAILING_SPACES = /[^\S\n]+$/gm;

/**
 * Matches the characters that can have a meaning in HTML or markdown. Some only do at the start of a line: spaces (code),
 * `-`, `+` and `=` (lists and headings, but not numbers such as `+3`), and the first digit of `1.` or `1)` (lists).
 */
const SPECIAL_CHARACTERS = /[&<>*_`~[\]{}|#\\]|^[ \t]|^[-+=](?!\d)|^\d(?=\d*[.)])/gm;

type ProseValue = string | number | Prose | Prose[];

/** Rich text that is safe to render, in markdown with some HTML. Any other `string` is not, and must be escaped. */
export class Prose {
	private constructor(private readonly text: string) {}

	/** Use the `prose` tag instead. */
	static fromTemplate(template: TemplateStringsArray, ...values: ProseValue[]): Prose {
		const text = String.raw({ raw: dedent(template) }, ...values.map(toSafeText));
		return new Prose(text.trim());
	}

	/** Text typed by a player, which is shown exactly as it was typed. */
	static fromPlayer(text: string): Prose {
		return new Prose(escape(text.replace(TRAILING_SPACES, '').trim()));
	}

	firstParagraph(): Prose {
		const [first = ''] = this.text.trim().split(PARAGRAPH_BREAK);
		return new Prose(first.trim());
	}

	hasMoreParagraphs(): boolean {
		return this.firstParagraph().text !== this.text.trim();
	}

	toString(): string {
		return this.text;
	}
}

/**
 * Creates a `Prose` from a template, which can be indented to match the code around it.
 * Strings inserted in the template are escaped; to insert rich text, use another `Prose`, or a list with one per line.
 */
export const prose = (template: TemplateStringsArray, ...values: ProseValue[]): Prose => {
	return Prose.fromTemplate(template, ...values);
};

const toSafeText = (value: ProseValue): string => {
	if (Array.isArray(value)) return value.join('\n');
	if (typeof value === 'string') return escape(value);
	return `${value}`;
};

/** Uses HTML entities, as they are never read as markdown. Two spaces at the end of a line keep its line break. */
const escape = (text: string): string => {
	return text.replace(SPECIAL_CHARACTERS, char => `&#${char.charCodeAt(0)};`).replace(LINE_BREAK, '  \n');
};

/** Removes the indentation shared by all lines, other than the one that opens the template. */
const dedent = (template: readonly string[]): string[] => {
	const lastIndex = template.length - 1;
	const parts = template.map((part, index) => (index === lastIndex ? part.trimEnd() : part));

	const indents = parts.flatMap(part => [...part.matchAll(LINE_INDENT)].map(([, indent = '']) => indent.length));
	if (indents.length === 0) return parts;

	const sharedIndent = new RegExp(`\\n[\\t ]{0,${Math.min(...indents)}}`, 'g');
	return parts.map(part => part.replace(sharedIndent, '\n'));
};
