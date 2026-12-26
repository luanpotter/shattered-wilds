/* global CONST, Hooks, Scene, game */

/**
 * Sets up the test world of `run-foundry.sh`, on its first load: enables Hexagons and creates a scene per hex orientation.
 * This is loaded by Foundry in the browser, as part of that world.
 */

const MODULE_SETTINGS = ['core', 'moduleConfiguration'];

const createSceneData = (name, gridType) => ({
	name,
	width: 2000,
	height: 1500,
	padding: 0,
	backgroundColor: '#7a9a5b',
	tokenVision: false,
	grid: { type: gridType, size: 100, alpha: 0.5 },
});

Hooks.once('ready', async () => {
	const modules = game.settings.get(...MODULE_SETTINGS);
	const isSetUp = 'hexagons' in modules;
	if (isSetUp || !game.user.isActiveGM) {
		return;
	}

	// skips the welcome tour, which runs right after this hook and would create and activate its own scene
	game.nue.initialize = () => {};

	const [rows] = await Scene.createDocuments([
		createSceneData('Hex Rows', CONST.GRID_TYPES.HEXODDR),
		createSceneData('Hex Columns', CONST.GRID_TYPES.HEXODDQ),
	]);
	await rows.activate();
	await game.settings.set(...MODULE_SETTINGS, { ...modules, hexagons: true });

	// modules are only loaded with the page
	window.location.reload();
});
