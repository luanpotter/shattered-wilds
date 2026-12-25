import { describe, expect, it } from 'vitest';

import { replaceWikiLinks } from './wiki-links.js';

const replace = (text: string) => replaceWikiLinks(text, ({ label, path }) => `<${label}: ${path}>`);

describe('replaceWikiLinks', () => {
	it.each([
		['[[Check]]', '<Check: /wiki/check>'],
		['[[Luck Die]]', '<Luck Die: /wiki/luck-die>'],
		['[[Luck Die | Luck]]', '<Luck: /wiki/luck-die>'],
		['[[Luck Die|Luck]]', '<Luck: /wiki/luck-die>'],
		['[[Bow & Arrows | bows]]', '<bows: /wiki/bow-and-arrows>'],
		['1 [[Action Points | AP]] / 1 [[Focus Points | FP]]', '1 <AP: /wiki/action-points> / 1 <FP: /wiki/focus-points>'],
	])('replaces %s', (text, expected) => {
		expect(replace(text)).toBe(expected);
	});

	it.each(['[Check](/wiki/check)', '[[]]', '[[Check]', '[[Luck\nDie]]'])('ignores %j', text => {
		expect(replace(text)).toBe(text);
	});

	it('takes names with spaces, not underscores', () => {
		expect(() => replace('[[Luck_Die | Luck]]')).toThrow('Invalid entry name: Luck_Die');
	});
});
