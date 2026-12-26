import { type Emoji, EmojiLens } from 'emoji-lens';

const MAX_RECENTS = 10;
const DEFAULT_EMOJIS = ['🌲', '🌳', '🔥', '💀', '🐉'];

const lens = new EmojiLens({ extraKeywords: { '🦤': ['kiwi'] } });

/** Most recently used first, starting from the defaults. */
let recentEmojis: Emoji[] = DEFAULT_EMOJIS.map(emoji => lens.findByEmoji(emoji)).filter(emoji => emoji !== undefined);

/** Looks up a single emoji, if it is one that can be stamped. */
export const findEmoji = (value: string): Emoji | undefined => lens.findByEmoji(value);

/** Finds emojis for the query, or the recent ones if it is empty. */
export const getEmojiSuggestions = (query: string, limit = 5): Emoji[] => {
	if (!query.trim()) {
		return recentEmojis.slice(0, limit);
	}
	return lens.search(query, { limit });
};

/** Moves the emoji to the front of the recent ones. */
export const recordEmojiUsage = (used: Emoji): void => {
	const others = recentEmojis.filter(({ emoji }) => emoji !== used.emoji);
	recentEmojis = [used, ...others].slice(0, MAX_RECENTS);
};
