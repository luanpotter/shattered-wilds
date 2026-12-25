import { slugify, WIKI_NAME } from '@shattered-wilds/commons';

import { wikiPath } from './wiki-path.js';

/** Matches `[[Page]]` and `[[Page | Label]]`. */
const WIKI_LINKS = /\[\[([^|\]\n]+)(?:\|([^\]\n]+))?\]\]/g;

interface WikiLink {
	label: string;
	path: string;
}

/** Replaces each `[[Page]]` or `[[Page | Label]]` in a text, using the given function to render the link. */
export const replaceWikiLinks = (text: string, render: (link: WikiLink) => string): string => {
	return text.replace(WIKI_LINKS, (_, page: string, label: string = page) => {
		const name = page.trim();
		if (!WIKI_NAME.test(name)) {
			throw new Error(`Invalid entry name: ${name}`);
		}
		return render({ label: label.trim(), path: wikiPath(slugify(name)) });
	});
};
