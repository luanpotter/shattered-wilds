/**
 * Checks that every CSS variable used by the simulator and the VTT (e.g. `var(--accent)`) is defined, as browsers
 * silently ignore the ones that are not. Run by check.ts, but can also be used directly:
 * bun scripts/check-css-variables.ts
 */

import { Glob } from 'bun';
import { join } from 'path';

import { Comparing } from 'comparrot';

import { ROOT } from './tasks';

interface App {
	dir: string;
	files: string;
	/** Stylesheets from libraries, which have variables of their own. */
	libraries: string[];
}

const SIMULATOR_DIR = join(ROOT, 'packages/simulator');

const APPS: App[] = [
	{
		dir: SIMULATOR_DIR,
		files: 'src/**/*.{css,ts,tsx}',
		libraries: [Bun.resolveSync('water.css/out/dark.css', SIMULATOR_DIR)], // imported in main.tsx
	},
	{
		dir: join(ROOT, 'packages/vtt'),
		files: '{src,styles}/**/*.{css,ts,tsx}',
		libraries: [],
	},
];

/** Matches the name in `--accent: #ffb300;`. */
const DEFINITIONS = /^\s*(--[\w-]+)\s*:/gm;

/** Matches the name in `var(--accent)`, with or without a fallback. */
const USES = /var\(\s*(--[\w-]+)/g;

const findNames = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map(match => match[1]!);

const findProblems = async ({ dir, files, libraries }: App): Promise<string[]> => {
	const paths = [...new Glob(files).scanSync({ cwd: dir, absolute: true })].sort(Comparing.asc());
	const read = async (path: string) => ({ path, text: await Bun.file(path).text() });
	const sources = await Promise.all(paths.map(read));
	const stylesheets = [
		...sources.filter(({ path }) => path.endsWith('.css')),
		...(await Promise.all(libraries.map(read))),
	];

	const defined = new Set(stylesheets.flatMap(({ text }) => findNames(text, DEFINITIONS)));
	return sources.flatMap(({ path, text }) => {
		const missing = [...new Set(findNames(text, USES))].filter(name => !defined.has(name));
		return missing.map(name => `${path}: ${name} is not defined`);
	});
};

const problems = (await Promise.all(APPS.map(findProblems))).flat();
if (problems.length > 0) {
	console.error(problems.join('\n'));
	process.exit(1);
}
console.log('All CSS variables are defined');
