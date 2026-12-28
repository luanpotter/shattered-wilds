/**
 * Shared infrastructure for scripts that run steps across all packages in parallel, in dependency order.
 */

import { availableParallelism } from 'os';
import { join } from 'path';

export const ROOT = join(import.meta.dir, '..');

const IS_TTY = process.stdout.isTTY === true;
const SPINNER = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const REFRESH_MS = 100;

/** Each process can take up a lot of memory (tsc, vite), so this is capped even if there are cores to spare. */
const MAX_PROCESSES = Math.min(6, Math.max(2, Math.floor(availableParallelism() / 2)));

interface Project {
	/** Projects that must be built before anything else can run. */
	dependsOn: string[];
	/** Whether the build changes files that the checks read (i.e. generated sources), so they cannot overlap. */
	checkAfterBuild: boolean;
}

const PROJECTS: Record<string, Project> = {
	commons: { dependsOn: [], checkAfterBuild: false },
	emojis: { dependsOn: [], checkAfterBuild: false },
	d12: { dependsOn: ['commons'], checkAfterBuild: true },
	hexagons: { dependsOn: ['commons', 'emojis'], checkAfterBuild: false },
	simulator: { dependsOn: ['commons', 'emojis', 'd12'], checkAfterBuild: false },
	site: { dependsOn: ['commons', 'd12'], checkAfterBuild: false },
	vtt: { dependsOn: ['commons', 'd12'], checkAfterBuild: false },
};

export const PROJECT_NAMES = Object.keys(PROJECTS);

type Status = 'waiting' | 'running' | 'passed' | 'failed' | 'skipped';

interface Task {
	name: string;
	status: Status;
	detail: string;
	startedAt: number | undefined;
	runningSteps: Set<string>;
	failedSteps: string[];
}

export interface Step {
	label: string;
	command: string[];
	cwd?: string;
}

interface Failure {
	title: string;
	output: string;
}

export interface ProjectChecks {
	/** Returns which package.json scripts to run for a project, in parallel, besides its build. */
	getScripts: (project: string) => Promise<string[]>;
	/** Whether the scripts must always wait for the project's own build, even if it would be safe to overlap them. */
	alwaysAfterBuild: boolean;
}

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

export class TaskRunner {
	private readonly tasks: Task[] = [];
	private readonly failures: Failure[] = [];
	private readonly limit = createLimiter(MAX_PROCESSES);
	private drawnLines = 0;

	/** Runs the script while displaying progress, then reports any failures and exits the process. */
	static async main(successMessage: string, script: (runner: TaskRunner) => Promise<void>): Promise<never> {
		const runner = new TaskRunner();
		const start = performance.now();
		const timer = IS_TTY ? setInterval(() => runner.draw(), REFRESH_MS) : undefined;
		await script(runner);
		clearInterval(timer);
		if (IS_TTY) {
			runner.draw();
		}

		for (const { title, output } of runner.failures) {
			console.log(`\n❌ ${title}\n\n${output}`);
		}
		const result = runner.hasFailed ? '❌ Failed' : `🎉 ${successMessage}`;
		console.log(`\n${result} in ${secondsSince(start)} (bun ${Bun.version})`);
		process.exit(runner.hasFailed ? 1 : 0);
	}

	private get hasFailed(): boolean {
		return this.failures.length > 0;
	}

	/** Runs a task, with all of its steps in parallel. Returns whether they all passed. */
	async run(name: string, steps: Step[]): Promise<boolean> {
		const task = this.addTask(name);
		const results = await Promise.all(steps.map(step => this.runStep(task, step)));
		this.settleTask(task);
		return results.every(passed => passed);
	}

	skip(name: string, reason: string): void {
		this.finishTask(this.addTask(name), 'skipped', `skipped (${reason})`);
	}

	/** Installs at the root level, which covers all packages in the workspace. Returns whether it passed. */
	installDependencies(): Promise<boolean> {
		// on CI, fail if the lockfile is out of date instead of silently updating it
		const flags = process.env.CI ? ['--frozen-lockfile'] : [];
		return this.run('install', [{ label: 'bun install', command: ['bun', 'install', ...flags] }]);
	}

	/** Builds the projects in dependency order, and runs their checks. Returns whether they all built. */
	async runProjects(names: string[], checks: ProjectChecks): Promise<boolean> {
		const builds = new Map<string, Promise<boolean>>();
		const runs = names.map(name => {
			const { promise, resolve } = Promise.withResolvers<boolean>();
			builds.set(name, promise);
			return { task: this.addTask(name), onBuilt: resolve };
		});
		await Promise.all(runs.map(({ task, onBuilt }) => this.runProject(task, checks, builds, onBuilt)));
		return (await Promise.all(builds.values())).every(isBuilt => isBuilt);
	}

	private async runProject(
		task: Task,
		{ getScripts, alwaysAfterBuild }: ProjectChecks,
		builds: ReadonlyMap<string, Promise<boolean>>,
		onBuilt: (passed: boolean) => void,
	): Promise<void> {
		const { dependsOn, checkAfterBuild } = PROJECTS[task.name]!;
		const runScript = (script: string): Promise<boolean> => {
			return this.runStep(task, { label: script, command: ['bun', 'run', script], cwd: `packages/${task.name}` });
		};

		for (const dependency of dependsOn) {
			// dependencies that were not selected are assumed to be built already
			const isBuilt = (await builds.get(dependency)) ?? true;
			if (!isBuilt) {
				onBuilt(false);
				this.finishTask(task, 'skipped', `skipped (${dependency} did not build)`);
				return;
			}
		}

		const build = runScript('build');
		void build.then(onBuilt);

		if ((alwaysAfterBuild || checkAfterBuild) && !(await build)) {
			this.settleTask(task);
			return;
		}

		const scripts = await getScripts(task.name);
		await Promise.all([build, ...scripts.map(runScript)]);
		this.settleTask(task);
	}

	private addTask(name: string): Task {
		const task: Task = {
			name,
			status: 'waiting',
			detail: 'waiting',
			startedAt: undefined,
			runningSteps: new Set(),
			failedSteps: [],
		};
		this.tasks.push(task);
		return task;
	}

	private runStep(task: Task, { label, command, cwd = '.' }: Step): Promise<boolean> {
		return this.limit(async () => {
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
				this.failures.push({ title: `${task.name}: ${label}`, output: `${stdout}${stderr}`.trim() });
			}
			return exitCode === 0;
		});
	}

	/** Marks the task as passed or failed, once all of its steps are done. */
	private settleTask(task: Task): void {
		const elapsed = secondsSince(task.startedAt ?? performance.now());
		if (task.failedSteps.length > 0) {
			this.finishTask(task, 'failed', `${elapsed} (failed: ${task.failedSteps.join(', ')})`);
		} else {
			this.finishTask(task, 'passed', elapsed);
		}
	}

	private finishTask(task: Task, status: Status, detail: string): void {
		task.status = status;
		task.detail = detail;
		if (!IS_TTY) {
			// cannot redraw in place (e.g. CI), so print a line as each task finishes
			console.log(formatTask(task));
		}
	}

	/** Redraws all tasks in place. Only used on interactive terminals. */
	private draw(): void {
		const moveUp = this.drawnLines > 0 ? `\x1b[${this.drawnLines}A` : '';
		const lines = this.tasks.map(task => `\x1b[2K${formatTask(task)}\n`);
		process.stdout.write(moveUp + lines.join(''));
		this.drawnLines = lines.length;
	}
}
