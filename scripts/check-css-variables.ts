/**
 * Checks that every CSS variable used by the simulator (e.g. `var(--accent)`) is defined, as browsers silently ignore
 * the ones that are not. Run by check.ts, but can also be used directly: bun scripts/check-css-variables.ts
 */

import { Glob } from 'bun';
import { join } from 'path';

import { Comparing } from 'comparrot';

import { ROOT } from './tasks';

const SOURCE_DIR = join(ROOT, 'packages/simulator/src');

/** The stylesheet imported in main.tsx, which has variables of its own. */
const LIBRARY_STYLESHEET = Bun.resolveSync('water.css/out/dark.css', SOURCE_DIR);

/** Matches the name in `--accent: #ffb300;`. */
const DEFINITIONS = /^\s*(--[\w-]+)\s*:/gm;

/** Matches the name in `var(--accent)`, with or without a fallback. */
const USES = /var\(\s*(--[\w-]+)/g;

const findNames = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map(match => match[1]!);

const defined = new Set(findNames(await Bun.file(LIBRARY_STYLESHEET).text(), DEFINITIONS));
const usesByFile = new Map<string, Set<string>>();
for (const file of [...new Glob('**/*.{css,ts,tsx}').scanSync(SOURCE_DIR)].sort(Comparing.asc())) {
	const text = await Bun.file(join(SOURCE_DIR, file)).text();
	usesByFile.set(file, new Set(findNames(text, USES)));
	if (file.endsWith('.css')) {
		findNames(text, DEFINITIONS).forEach(name => defined.add(name));
	}
}

const problems = [...usesByFile].flatMap(([file, names]) => {
	return [...names].filter(name => !defined.has(name)).map(name => `${file}: ${name} is not defined`);
});
if (problems.length > 0) {
	console.error(problems.join('\n'));
	process.exit(1);
}
console.log(`All CSS variables used in ${usesByFile.size} files are defined`);
