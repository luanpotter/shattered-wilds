/** What the address of every wiki entry starts with. */
export const WIKI_ROOT = '/wiki/';

/** The address of a wiki entry, like `/wiki/strike`. */
export const wikiPath = (slug: string): string => `${WIKI_ROOT}${slug}`;
