import { type Emoji, EmojiLens } from 'emoji-lens';

const MAX_SUGGESTIONS = 5;

const DEFAULT_EMOJIS = ['🌳', '🌲', '🌿', '☠️', '💀', '⭐', '🔥', '⚡', '🛡️', '🐉', '🎯'];

const lens = new EmojiLens({
	defaultLimit: MAX_SUGGESTIONS,
	extraKeywords: { '🦤': ['kiwi'] },
});

/** Suggests emojis as the user types, and remembers the ones that were picked until the page is closed. */
export class EmojiPicker {
	/** Most recently used first, starting from the defaults. */
	private recent: Emoji[] = DEFAULT_EMOJIS.map(emoji => lens.findByEmoji(emoji)!);

	/** Finds emojis for the query, or the recent ones if it is empty. */
	suggest(query: string): Emoji[] {
		return query.trim() ? lens.search(query) : this.recent.slice(0, MAX_SUGGESTIONS);
	}

	/** Moves the emoji to the front of the recent ones. */
	recordUsage(used: Emoji): void {
		const others = this.recent.filter(({ emoji }) => emoji !== used.emoji);
		this.recent = [used, ...others].slice(0, DEFAULT_EMOJIS.length);
	}
}
