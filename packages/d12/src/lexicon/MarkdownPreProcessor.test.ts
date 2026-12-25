import { describe, expect, it } from 'vitest';
import { MarkdownPreProcessor } from './MarkdownPreProcessor.js';

describe('MarkdownPreProcessor', () => {
	it('converts wiki links to markdown, including the ones from shortcodes', () => {
		const processor = new MarkdownPreProcessor({ renderer: (tagName, ...args) => `${tagName}: [[${args.join()}]]` });
		expect(processor.process('[[Luck Die | Luck]], {% item "Strike" %}')).toBe(
			'[Luck](/wiki/luck-die), item: [Strike](/wiki/strike)',
		);
	});
});
