/**
 * Checks that every internal link of the site assembled into build/ leads to a page or file that exists.
 * Run by check.ts, but can also be used directly on an existing build: bun scripts/check-links.ts
 */

import { Glob } from 'bun';
import { existsSync, statSync } from 'fs';
import { join } from 'path';

import { BUILD_DIR } from './assemble';

/** Internal links should all be relative to it (e.g. `/wiki/strike`), so that they work wherever it is served from. */
const BASE_DEPLOY_URL = /^(https?:)?\/\/(www\.)?d12\.nexus/i;

/** Placeholder used to resolve relative links, as `URL` requires a full address. */
const BASE = 'http://build';

/** Foundry templates, which are not pages of the site. */
const IGNORED_DIR = 'vtt/';

const MAX_PAGES_LISTED = 5;

const isFile = (path: string): boolean => existsSync(path) && statSync(path).isFile();

/** Follows how GitHub Pages finds the file for an address. */
const isServed = (pathname: string): boolean => {
	const path = join(BUILD_DIR, decodeURIComponent(pathname));
	if (isFile(join(path, 'index.html'))) return true;
	return !pathname.endsWith('/') && (isFile(path) || isFile(`${path}.html`));
};

const findLinks = async (page: string): Promise<Set<string>> => {
	const links = new Set<string>();
	const collect = (attribute: string) => ({
		element: (element: HTMLRewriterTypes.Element) => {
			links.add((element.getAttribute(attribute) ?? '').replaceAll('&amp;', '&'));
		},
	});
	const rewriter = new HTMLRewriter().on('[href]', collect('href')).on('[src]', collect('src'));
	await rewriter.transform(new Response(Bun.file(join(BUILD_DIR, page)))).text();
	return links;
};

const findProblem = (link: string, page: string): string | undefined => {
	if (BASE_DEPLOY_URL.test(link)) return `${link} must not include the domain`;

	const { origin, pathname } = new URL(link, `${BASE}/${page}`);
	const isExternal = origin !== BASE;
	return isExternal || isServed(pathname) ? undefined : `${pathname} does not exist`;
};

const pages = [...new Glob('**/*.html').scanSync(BUILD_DIR)].filter(page => !page.startsWith(IGNORED_DIR)).sort();
if (pages.length === 0) {
	console.error(`No pages found in ${BUILD_DIR}`);
	process.exit(1);
}

const pagesByProblem = new Map<string, Set<string>>();
for (const page of pages) {
	for (const link of await findLinks(page)) {
		const problem = findProblem(link, page);
		if (problem) {
			pagesByProblem.set(problem, (pagesByProblem.get(problem) ?? new Set()).add(page));
		}
	}
}

for (const [problem, usedBy] of pagesByProblem) {
	const others = usedBy.size > MAX_PAGES_LISTED ? `, and ${usedBy.size - MAX_PAGES_LISTED} more` : '';
	console.error(`${problem}, linked from: ${[...usedBy].slice(0, MAX_PAGES_LISTED).join(', ')}${others}`);
}
if (pagesByProblem.size > 0) {
	process.exit(1);
}
console.log(`No dead links in ${pages.length} pages`);
