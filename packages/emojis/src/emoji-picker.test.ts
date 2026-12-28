import { describe, expect, it } from 'vitest';

import { EmojiPicker } from './emoji-picker.js';

const suggest = (picker: EmojiPicker, query: string): string[] => picker.suggest(query).map(({ emoji }) => emoji);

describe('EmojiPicker', () => {
	it('finds emojis, including by our own keywords', () => {
		const picker = new EmojiPicker();
		expect(suggest(picker, 'tree')).toContain('🌲');
		expect(suggest(picker, 'kiwi')).toContain('🦤');
		expect(suggest(picker, 'not an emoji')).toEqual([]);
	});

	it('suggests the recent ones first if there is no query, without repeating them', () => {
		const picker = new EmojiPicker();
		const defaults = suggest(picker, ' ');
		expect(defaults).toEqual(['🌳', '🌲', '🌿', '☠️', '💀']);

		const [dodo] = picker.suggest('dodo');
		picker.recordUsage(dodo!);
		picker.recordUsage(picker.suggest('🌲')[0]!);
		expect(suggest(picker, '')).toEqual(['🌲', '🦤', '🌳', '🌿', '☠️']);
	});
});
