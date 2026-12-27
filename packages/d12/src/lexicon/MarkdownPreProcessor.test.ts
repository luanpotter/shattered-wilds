import { describe, expect, it } from 'vitest';
import { MarkdownPreProcessor } from './MarkdownPreProcessor.js';

describe('MarkdownPreProcessor', () => {
	const processor = new MarkdownPreProcessor({
		shortcodes: {
			link: name => `[[${name}]]`,
			args: (...args) => `(${args.join()})`,
		},
	});

	it('converts wiki links to markdown, including the ones from shortcodes', () => {
		expect(processor.process('[[Luck Die | Luck]], {% link "Strike" %}')).toBe(
			'[Luck](/wiki/luck-die), [Strike](/wiki/strike)',
		);
	});

	it('supports shortcodes with any number of arguments', () => {
		expect(processor.process('{% args %}')).toBe('()');
		expect(processor.process('{% args "Core Rule" order %}')).toBe('(Core Rule,order)');
	});

	it('rejects unknown and malformed shortcodes', () => {
		expect(() => processor.process('{% nope "Strike" %}')).toThrow('Unknown shortcode: {% nope "Strike" %}');
		expect(() => processor.process('{% args "Strike" }')).toThrow('Malformed shortcode');
	});
});
