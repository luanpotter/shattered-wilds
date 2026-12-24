/**
 * Builds all packages in parallel and assembles the deployable site into build/. Run it via ./scripts/build.sh
 */

import { cp, rm } from 'fs/promises';
import { join } from 'path';
import { PROJECT_NAMES, ROOT, TaskRunner } from './tasks';

const BUILD_DIR = join(ROOT, 'build');

/** Maps the output of each deployed package to its location within build/. */
const OUTPUTS = [
	{ from: 'packages/site/_site', to: '.' },
	{ from: 'packages/simulator/dist', to: 'simulator' },
	{ from: 'packages/vtt/dist', to: 'vtt' },
];

await TaskRunner.main('Build complete', async runner => {
	// cleared upfront so that a failed build never leaves an outdated one behind
	await rm(BUILD_DIR, { recursive: true, force: true });

	if (!(await runner.installDependencies())) {
		return;
	}

	await runner.runProjects(PROJECT_NAMES);
	if (runner.hasFailed) {
		return;
	}

	for (const { from, to } of OUTPUTS) {
		await cp(join(ROOT, from), join(BUILD_DIR, to), { recursive: true });
	}
});
