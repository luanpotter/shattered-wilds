import { execSync } from 'child_process';
import { mkdirSync, rmSync, cpSync, existsSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const buildDir = join(root, 'build');
const outDir = join(root, 'dist');
const systemOut = join(outDir, 'system');

function safeMkdir(path: string) {
	if (!existsSync(path)) mkdirSync(path, { recursive: true });
}

/**
 * Bundles compiled JS into a single file that inlines workspace deps (e.g., @shattered-wilds/commons).
 * Note: this cannot be output to buildDir, as it would overwrite the compiled files, which are the input.
 */
function bundle(entry: string, output: string) {
	execSync(
		`NODE_ENV=production bun build "${join(buildDir, entry)}" --outfile="${output}" --format=esm --target=browser --minify --sourcemap`,
		{ stdio: 'inherit' },
	);
}

function main() {
	// Ensure working directory is the package root regardless of invocation origin
	process.chdir(root);

	// Prepare dist folders
	rmSync(outDir, { recursive: true, force: true });
	safeMkdir(outDir);
	safeMkdir(systemOut);

	// Copy manifest
	cpSync(join(root, 'system.json'), join(systemOut, 'system.json'));
	cpSync(join(root, 'template.json'), join(systemOut, 'template.json'));

	bundle('index.js', join(systemOut, 'system.js'));
	// Only for run-foundry.sh, so it is kept out of the system
	bundle('dev-world.js', join(outDir, 'dev-world.js'));

	// Copy templates
	safeMkdir(join(systemOut, 'templates'));
	cpSync(join(root, 'templates'), join(systemOut, 'templates'), { recursive: true });

	// Copy styles
	safeMkdir(join(systemOut, 'styles'));
	cpSync(join(root, 'styles'), join(systemOut, 'styles'), { recursive: true });

	// Copy basic assets (reuse root assets)
	safeMkdir(join(systemOut, 'assets'));
	const repoRoot = join(root, '..', '..');
	cpSync(join(repoRoot, 'assets', 'd12.svg'), join(systemOut, 'assets', 'd12.svg'));
	cpSync(join(repoRoot, 'assets', 'crits.svg'), join(systemOut, 'assets', 'crits.svg'));

	// Create a minimal language file
	safeMkdir(join(systemOut, 'lang'));
	writeFileSync(join(systemOut, 'lang', 'en.json'), JSON.stringify({ SHATTERED_WILDS: 'Shattered Wilds' }, null, 2));

	// Create release package for distribution
	const releaseDir = join(outDir, 'shattered-wilds');
	safeMkdir(releaseDir);

	// Copy all system files to release directory
	cpSync(systemOut, releaseDir, { recursive: true });

	console.log('✅ Build complete!');
	console.log(`📦 System built in: ${systemOut}`);
	console.log(`🚀 Release package ready in: ${releaseDir}`);
}

main();
