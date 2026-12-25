import { WIKI_NAME } from '@shattered-wilds/commons';
import { describe, expect, it } from 'vitest';

import { WIKI } from './wiki.js';

describe('WIKI', () => {
	it('only uses allowed characters in names', () => {
		const invalid = WIKI.map(e => e.title).filter(title => !WIKI_NAME.test(title));
		expect(invalid).toEqual([]);
	});
});
