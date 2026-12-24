/**
 * Builds, lints, type-checks and tests all packages in parallel. Run it via ./scripts/lint.sh
 */

import { join } from 'path';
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
		console.error(`Usage: ./scripts/lint.sh [--fix] [${PROJECT_NAMES.join('|')}...]`);
		process.exit(1);
	}
	return {
		isFix: args.includes('--fix'),
		projects: selected.length > 0 ? PROJECT_NAMES.filter(name => selected.includes(name)) : PROJECT_NAMES,
	};
};

/** Splits a project's `check` script (a chain of `bun run <script>`) so that its parts can run in parallel. */
const readCheckScripts = async (project: string): Promise<string[]> => {
	const { scripts } = await Bun.file(join(ROOT, 'packages', project, 'package.json')).json();
	return scripts.check.split('&&').map((part: string) => part.trim().replace(/^bun run /, ''));
};

const CHECK: ProjectChecks = { getScripts: readCheckScripts, alwaysAfterBuild: false };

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
	await runner.run('markdown', { label: 'markdownlint', command });
};

const runRootChecks = async (runner: TaskRunner, isFix: boolean): Promise<void> => {
	const prettier = isFix ? 'prettier:fix' : 'prettier';
	await Promise.all([
		runner.run('root', { label: prettier, command: ['bun', 'run', prettier] }),
		runMarkdownLint(runner, isFix),
	]);
};

const { isFix, projects } = parseArgs(process.argv.slice(2));

await TaskRunner.main('All checks passed', async runner => {
	if (!(await runner.installDependencies())) {
		return;
	}

	if (isFix) {
		// these can modify files that the builds read (e.g. docs/), so they cannot run at the same time
		await runRootChecks(runner, isFix);
		await runner.runProjects(projects, FIX);
	} else {
		await Promise.all([runRootChecks(runner, isFix), runner.runProjects(projects, CHECK)]);
	}
});
