import { describe, expect, it } from 'vitest';
import { MarkdownPreProcessor } from './MarkdownPreProcessor.js';

describe('MarkdownPreProcessor wiki links', () => {
	const processor = new MarkdownPreProcessor({ renderer: () => null });

	it.each([
		['[[Check]]', '[Check](/wiki/check)'],
		['[[Luck Die]]', '[Luck Die](/wiki/luck-die)'],
		['[[Luck Die | Luck]]', '[Luck](/wiki/luck-die)'],
		['[[Luck Die|Luck]]', '[Luck](/wiki/luck-die)'],
		['[[Predefined Arcane Spells | Spells]]', '[Spells](/wiki/predefined-arcane-spells)'],
		['1 [[Action Points | AP]] / 1 [[Focus Points | FP]]', '1 [AP](/wiki/action-points) / 1 [FP](/wiki/focus-points)'],
	])('converts %s', (input, expected) => {
		expect(processor.process(input)).toBe(expected);
	});
});
