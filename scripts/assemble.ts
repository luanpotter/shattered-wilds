/**
 * Assembles the deployable site into build/, from the output of the already built packages.
 */

import { cp, rm } from 'fs/promises';
import { join } from 'path';

import { ROOT } from './tasks';

export const BUILD_DIR = join(ROOT, 'build');

/** Maps the output of each deployed package to its location within build/. */
const OUTPUTS = [
	{ from: 'packages/site/_site', to: '.' },
	{ from: 'packages/simulator/dist', to: 'simulator' },
	{ from: 'packages/vtt/dist', to: 'vtt' },
];

export const clearAssembled = async (): Promise<void> => {
	await rm(BUILD_DIR, { recursive: true, force: true });
};

export const assemble = async (): Promise<void> => {
	for (const { from, to } of OUTPUTS) {
		await cp(join(ROOT, from), join(BUILD_DIR, to), { recursive: true });
	}
};
