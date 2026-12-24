import { describe, expect, it } from 'vitest';
import { MarkdownPreProcessor } from './MarkdownPreProcessor.js';

describe('MarkdownPreProcessor wiki links', () => {
	const processor = new MarkdownPreProcessor({ renderer: () => null });

	it.each([
		['[[Check]]', '[Check](/wiki/Check)'],
		['[[Luck Die]]', '[Luck Die](/wiki/Luck_Die)'],
		['[[Luck Die | Luck]]', '[Luck](/wiki/Luck_Die)'],
		['[[Luck Die|Luck]]', '[Luck](/wiki/Luck_Die)'],
		['[[Predefined Arcane Spells | Spells]]', '[Spells](/wiki/Predefined_Arcane_Spells)'],
		['1 [[Action Points | AP]] / 1 [[Focus Points | FP]]', '1 [AP](/wiki/Action_Points) / 1 [FP](/wiki/Focus_Points)'],
	])('converts %s', (input, expected) => {
		expect(processor.process(input)).toBe(expected);
	});
});
