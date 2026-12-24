const PARAGRAPH_BREAK = /\n\s*\n/;
const LINE_INDENT = /\n([\t ]*)(?!\s)/g;

/** Rich text written by us, in markdown. Created with the `prose` tag. */
export class Prose {
	constructor(private readonly text: string) {}

	firstParagraph(): Prose {
		const [first = ''] = this.text.trim().split(PARAGRAPH_BREAK);
		return new Prose(first.trim());
	}

	toString(): string {
		return this.text;
	}
}

/** Creates a `Prose` from a template, which can be indented to match the code around it. */
export const prose = (template: TemplateStringsArray, ...values: (string | number | Prose)[]): Prose => {
	const text = String.raw({ raw: dedent(template) }, ...values);
	return new Prose(text.trim());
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
