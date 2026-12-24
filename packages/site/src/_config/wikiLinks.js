const WIKI_LINK = /^\[\[([^|\]\n]+)(?:\|([^\]\n]+))?\]\]/;

/**
 * markdown-it plugin that renders `[[Page]]` and `[[Page | Label]]` as links to `/wiki/Page`.
 */
export const wikiLinks = md => {
	md.inline.ruler.push('wiki_link', (state, silent) => {
		const match = state.src.slice(state.pos).match(WIKI_LINK);
		if (!match) {
			return false;
		}

		if (!silent) {
			const [, page, label = page] = match;
			const slug = page.trim().replace(/\s+/g, '_');
			const token = state.push('wiki_link', '', 0);
			token.meta = { href: `/wiki/${encodeURI(slug)}`, label: label.trim() };
		}

		state.pos += match[0].length;
		return true;
	});

	md.renderer.rules.wiki_link = (tokens, idx) => {
		const { href, label } = tokens[idx].meta;
		return `<a href="${md.utils.escapeHtml(href)}">${md.utils.escapeHtml(label)}</a>`;
	};
};
