/**
 * Builds, lints, type-checks and tests all packages in parallel. Run it via ./scripts/lint.sh
 */

import { availableParallelism } from 'os';
import { join } from 'path';

const ROOT = join(import.meta.dir, '..');
const IS_TTY = process.stdout.isTTY === true;
const SPINNER = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const REFRESH_MS = 100;

/** Each process can take up a lot of memory (eslint, tsc, vite), so this is capped even if there are cores to spare. */
const MAX_PROCESSES = Math.min(6, Math.max(2, Math.floor(availableParallelism() / 2)));

interface Project {
	/** Projects that must be built before anything else can run. */
	dependsOn: string[];
	/** Whether the build changes files that the checks read (generated sources, or `clean`), so they cannot overlap. */
	checkAfterBuild: boolean;
}

const PROJECTS: Record<string, Project> = {
	commons: { dependsOn: [], checkAfterBuild: false },
	d12: { dependsOn: ['commons'], checkAfterBuild: true },
	hexagons: { dependsOn: ['commons'], checkAfterBuild: true },
	simulator: { dependsOn: ['commons', 'd12'], checkAfterBuild: false },
	site: { dependsOn: ['commons', 'd12'], checkAfterBuild: false },
	vtt: { dependsOn: ['commons', 'd12'], checkAfterBuild: true },
};

type Status = 'waiting' | 'running' | 'passed' | 'failed' | 'skipped';

interface Task {
	name: string;
	status: Status;
	detail: string;
	startedAt: number | undefined;
	runningSteps: Set<string>;
	failedSteps: string[];
}

interface Step {
	label: string;
	command: string[];
	cwd?: string;
}

interface Failure {
	title: string;
	output: string;
}

const tasks: Task[] = [];
const failures: Failure[] = [];

// -- output

const secondsSince = (start: number): string => `${((performance.now() - start) / 1000).toFixed(1)}s`;

const statusIcon = (status: Status): string => {
	switch (status) {
		case 'waiting':
			return '· ';
		case 'running':
			return `${SPINNER[Math.floor(performance.now() / REFRESH_MS) % SPINNER.length]} `;
		case 'passed':
			return '✅';
		case 'failed':
			return '❌';
		case 'skipped':
			return '➖';
	}
};

const formatTask = (task: Task): string => {
	const running = `${secondsSince(task.startedAt ?? performance.now())} ${[...task.runningSteps].join(', ')}`;
	const detail = task.status === 'running' ? running : task.detail;
	return `${statusIcon(task.status)} ${task.name.padEnd(10)} ${detail}`;
};

let drawnLines = 0;

/** Redraws all tasks in place. Only used on interactive terminals. */
const draw = (): void => {
	const moveUp = drawnLines > 0 ? `\x1b[${drawnLines}A` : '';
	const lines = tasks.map(task => `\x1b[2K${formatTask(task)}\n`);
	process.stdout.write(moveUp + lines.join(''));
	drawnLines = lines.length;
};

const addTask = (name: string): Task => {
	const task: Task = {
		name,
		status: 'waiting',
		detail: 'waiting',
		startedAt: undefined,
		runningSteps: new Set(),
		failedSteps: [],
	};
	tasks.push(task);
	return task;
};

const finishTask = (task: Task, status: Status, detail: string): void => {
	task.status = status;
	task.detail = detail;
	if (!IS_TTY) {
		// cannot redraw in place (e.g. CI), so print a line as each task finishes
		console.log(formatTask(task));
	}
};

/** Marks the task as passed or failed, once all of its steps are done. */
const settleTask = (task: Task): void => {
	const elapsed = secondsSince(task.startedAt ?? performance.now());
	if (task.failedSteps.length > 0) {
		finishTask(task, 'failed', `${elapsed} (failed: ${task.failedSteps.join(', ')})`);
	} else {
		finishTask(task, 'passed', elapsed);
	}
};

// -- execution

const createLimiter = (max: number) => {
	const queue: Array<() => void> = [];
	let active = 0;
	return async <T>(run: () => Promise<T>): Promise<T> => {
		if (active >= max) {
			await new Promise<void>(resolve => queue.push(resolve));
		} else {
			active++;
		}
		try {
			return await run();
		} finally {
			const next = queue.shift();
			if (next) {
				next(); // hands over the slot
			} else {
				active--;
			}
		}
	};
};

const limit = createLimiter(MAX_PROCESSES);

const runStep = (task: Task, { label, command, cwd = '.' }: Step): Promise<boolean> => {
	return limit(async () => {
		task.status = 'running';
		task.startedAt ??= performance.now();
		task.runningSteps.add(label);

		const child = Bun.spawn(command, { cwd: join(ROOT, cwd), stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' });
		const [stdout, stderr, exitCode] = await Promise.all([
			new Response(child.stdout).text(),
			new Response(child.stderr).text(),
			child.exited,
		]);

		task.runningSteps.delete(label);
		if (exitCode !== 0) {
			task.failedSteps.push(label);
			failures.push({ title: `${task.name}: ${label}`, output: `${stdout}${stderr}`.trim() });
		}
		return exitCode === 0;
	});
};

const runSingleStepTask = async (task: Task, step: Step): Promise<boolean> => {
	const passed = await runStep(task, step);
	settleTask(task);
	return passed;
};

/** Splits a project's `check` script (a chain of `bun run <script>`) so that its parts can run in parallel. */
const readCheckScripts = async (name: string): Promise<string[]> => {
	const { scripts } = await Bun.file(join(ROOT, 'packages', name, 'package.json')).json();
	return scripts.check.split('&&').map((part: string) => part.trim().replace(/^bun run /, ''));
};

const runProjects = async (names: string[], isFix: boolean): Promise<void> => {
	const builds = new Map<string, Promise<boolean>>();

	const runProject = async (task: Task, onBuilt: (passed: boolean) => void): Promise<void> => {
		const { dependsOn, checkAfterBuild } = PROJECTS[task.name]!;
		const runScript = (script: string): Promise<boolean> => {
			return runStep(task, { label: script, command: ['bun', 'run', script], cwd: `packages/${task.name}` });
		};

		for (const dependency of dependsOn) {
			// dependencies that were not selected are assumed to be built already
			const isBuilt = (await builds.get(dependency)) ?? true;
			if (!isBuilt) {
				onBuilt(false);
				finishTask(task, 'skipped', `skipped (${dependency} did not build)`);
				return;
			}
		}

		const build = runScript('build');
		build.then(onBuilt);

		if ((isFix || checkAfterBuild) && !(await build)) {
			settleTask(task);
			return;
		}

		// fixes rewrite the source files, so they must run one at a time
		const checks = isFix ? ['check:fix'] : await readCheckScripts(task.name);
		await Promise.all([build, ...checks.map(runScript)]);
		settleTask(task);
	};

	const runs = names.map(addTask).map(task => {
		const { promise, resolve } = Promise.withResolvers<boolean>();
		builds.set(task.name, promise);
		return { task, resolve };
	});
	await Promise.all(runs.map(({ task, resolve }) => runProject(task, resolve)));
};

const runMarkdownLint = async (task: Task, isFix: boolean): Promise<void> => {
	if (!Bun.which('markdownlint')) {
		finishTask(task, 'skipped', 'skipped (install with: npm install -g markdownlint-cli)');
		return;
	}
	const ignored = ['.git', 'node_modules', 'dist', 'build', '_site'].flatMap(dir => ['-o', '-name', dir]).slice(1);
	const lint = ['markdownlint', ...(isFix ? ['--fix'] : [])];
	const command = ['find', '.', '(', ...ignored, ')', '-prune', '-o', '-name', '*.md', '-exec', ...lint, '{}', '+'];
	await runSingleStepTask(task, { label: 'markdownlint', command });
};

const runRootChecks = async (isFix: boolean): Promise<void> => {
	const prettier = isFix ? 'prettier:fix' : 'prettier';
	await Promise.all([
		runSingleStepTask(addTask('root'), { label: prettier, command: ['bun', 'run', prettier] }),
		runMarkdownLint(addTask('markdown'), isFix),
	]);
};

// -- main

const parseArgs = (args: string[]): { isFix: boolean; projects: string[] } => {
	const names = Object.keys(PROJECTS);
	const selected = args.filter(arg => arg !== '--fix');
	const unknown = selected.find(arg => !names.includes(arg));
	if (unknown !== undefined) {
		console.error(`❌ Unknown argument '${unknown}'`);
		console.error(`Usage: ./scripts/lint.sh [--fix] [${names.join('|')}...]`);
		process.exit(1);
	}
	return {
		isFix: args.includes('--fix'),
		projects: selected.length > 0 ? names.filter(name => selected.includes(name)) : names,
	};
};

const run = async ({ isFix, projects }: { isFix: boolean; projects: string[] }): Promise<void> => {
	const isInstalled = await runSingleStepTask(addTask('install'), {
		label: 'bun install',
		command: ['bun', 'install'],
	});
	if (!isInstalled) {
		return;
	}

	if (isFix) {
		// these can modify files that the builds read (e.g. docs/), so they cannot run at the same time
		await runRootChecks(isFix);
		await runProjects(projects, isFix);
	} else {
		await Promise.all([runRootChecks(isFix), runProjects(projects, isFix)]);
	}
};

const args = parseArgs(process.argv.slice(2));
const start = performance.now();
const timer = IS_TTY ? setInterval(draw, REFRESH_MS) : undefined;
await run(args);
clearInterval(timer);
if (IS_TTY) {
	draw();
}

for (const { title, output } of failures) {
	console.log(`\n❌ ${title}\n\n${output}`);
}

const hasFailed = failures.length > 0;
console.log(`\n${hasFailed ? '❌ Failed' : '🎉 All checks passed'} in ${secondsSince(start)}`);
process.exit(hasFailed ? 1 : 0);
