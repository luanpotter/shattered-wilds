/**
 * Builds, formats, lints, type-checks and tests all packages in parallel. Run it via ./scripts/check.sh
 *
 * When running for all projects, also assembles the deployable site into build/, and checks it for dead links. That only
 * requires the builds to pass, so that it can be used locally on work in progress; the script still fails if any of the
 * checks do.
 */

import { join } from 'path';

import { assemble, clearAssembled } from './assemble';
import { PROJECT_NAMES, ProjectChecks, ROOT, TaskRunner } from './tasks';

interface Args {
	isFix: boolean;
	projects: string[];
}

const parseArgs = (args: string[]): Args => {
	const selected = args.filter(arg => arg !== '--fix');
	const unknown = selected.find(arg => !PROJECT_NAMES.includes(arg));
	if (unknown !== undefined) {
		console.error(`❌ Unknown argument '${unknown}'`);
		console.error(`Usage: ./scripts/check.sh [--fix] [${PROJECT_NAMES.join('|')}...]`);
		process.exit(1);
	}
	return {
		isFix: args.includes('--fix'),
		projects: selected.length > 0 ? PROJECT_NAMES.filter(name => selected.includes(name)) : PROJECT_NAMES,
	};
};

/** Splits a package's `check` script (a chain of `bun run <script>`) so that its parts can run in parallel. */
const readCheckScripts = async (packageDir: string): Promise<string[]> => {
	const { scripts } = await Bun.file(join(ROOT, packageDir, 'package.json')).json();
	return scripts.check.split('&&').map((part: string) => part.trim().replace(/^bun run /, ''));
};

const CHECK: ProjectChecks = {
	getScripts: project => readCheckScripts(`packages/${project}`),
	alwaysAfterBuild: false,
};

/** Fixes rewrite the source files, so they must run one at a time, and not during the build. */
const FIX: ProjectChecks = { getScripts: async () => ['check:fix'], alwaysAfterBuild: true };

const runMarkdownLint = async (runner: TaskRunner, isFix: boolean): Promise<void> => {
	if (!Bun.which('markdownlint')) {
		runner.skip('markdown', 'install with: npm install -g markdownlint-cli');
		return;
	}
	const ignored = ['.git', 'node_modules', 'dist', 'build', '_site'].flatMap(dir => ['-o', '-name', dir]).slice(1);
	const lint = ['markdownlint', ...(isFix ? ['--fix'] : [])];
	const command = ['find', '.', '(', ...ignored, ')', '-prune', '-o', '-name', '*.md', '-exec', ...lint, '{}', '+'];
	await runner.run('markdown', [{ label: 'markdownlint', command }]);
};

const runRootChecks = async (runner: TaskRunner, isFix: boolean): Promise<void> => {
	const scripts = isFix ? ['check:fix'] : await readCheckScripts('.');
	const steps = scripts.map(script => ({ label: script, command: ['bun', 'run', script] }));
	await Promise.all([runner.run('root', steps), runMarkdownLint(runner, isFix)]);
};

/** Covers the whole repository at once, no matter which projects are selected, as it is almost instant. */
const runFormatter = async (runner: TaskRunner, isFix: boolean): Promise<void> => {
	await runner.run('format', [{ label: 'bun fmt', command: ['bun', 'fmt', ...(isFix ? [] : ['--check'])] }]);
};

/** Runs everything for the given projects. Returns whether they all built. */
const runAll = async (runner: TaskRunner, { isFix, projects }: Args): Promise<boolean> => {
	if (isFix) {
		// these can modify files that the builds read (e.g. docs/), so they cannot run at the same time
		await runRootChecks(runner, isFix);
		const isBuilt = await runner.runProjects(projects, FIX);
		await runFormatter(runner, isFix); // last, as the fixes from the linter are not always formatted
		return isBuilt;
	}
	const [isBuilt] = await Promise.all([
		runner.runProjects(projects, CHECK),
		runRootChecks(runner, isFix),
		runFormatter(runner, isFix),
	]);
	return isBuilt;
};

const args = parseArgs(process.argv.slice(2));
const shouldAssemble = args.projects.length === PROJECT_NAMES.length;

await TaskRunner.main('All checks passed', async runner => {
	if (shouldAssemble) {
		// cleared upfront so that a failed build never leaves an outdated one behind
		await clearAssembled();
	}
	if (!(await runner.installDependencies())) {
		return;
	}
	const isBuilt = await runAll(runner, args);
	if (shouldAssemble && isBuilt) {
		await assemble();
		await runner.run('links', [{ label: 'check-links', command: ['bun', 'scripts/check-links.ts'] }]);
	}
});
