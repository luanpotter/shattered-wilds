/**
 * Sets up the test world of `scripts/run-foundry.sh`: on its first load, creates the predefined characters and maps,
 * plus an empty scene with flat-top hexes. Also enables the modules that we support, once each is installed.
 * This is not part of the system. It is bundled separately, and loaded by Foundry as part of that world.
 */

import { findFreeHex, Point } from '@shattered-wilds/commons';
import { NamedMap } from '@shattered-wilds/d12';
import { PREDEFINED_CHARACTERS, PREDEFINED_MAPS } from '@shattered-wilds/d12/predefined';
import { Foundry } from './foundry-shim.js';
import { MapScene } from './helpers/map-scene.js';
import { createActorData } from './helpers/resources.js';
import { configureDefaultTokenBars } from './token-bars.js';

interface SetupActor {
	getTokenDocument(data: Point): Promise<{ toObject(): object }>;
}

interface SetupScene {
	activate(): Promise<unknown>;
	createEmbeddedDocuments(type: 'Token', data: object[]): Promise<unknown>;
}

/** The parts of Foundry that are only used here. */
interface SetupGlobals {
	game: {
		user: { isActiveGM: boolean };
		nue: { initialize: () => void };
		modules: { has(id: string): boolean };
		settings: {
			get(scope: string, key: string): Record<string, boolean>;
			set(scope: string, key: string, value: Record<string, boolean>): Promise<unknown>;
		};
	};
	Actor: { createDocuments(data: object[]): Promise<SetupActor[]> };
	Scene: { create(data: object): Promise<SetupScene> };
}

const Setup = globalThis as unknown as SetupGlobals;

const MODULE_SETTINGS = ['core', 'moduleConfiguration'] as const;
const MODULES = ['hexagons', 'barbrawl', 'dice-so-nice'];

Foundry.Hooks.once('ready', async () => {
	const { game } = Setup; // only exists once Foundry is ready
	if (!game.user.isActiveGM) return;

	const modules = game.settings.get(...MODULE_SETTINGS);
	// the ones that were disabled by hand are also in the settings, so they stay that way
	const newModules = MODULES.filter(id => game.modules.has(id) && !(id in modules));
	if (newModules.length === 0) return;

	const isSetUp = 'hexagons' in modules;
	if (!isSetUp) await createContent();

	const enabled = Object.fromEntries(newModules.map(id => [id, true]));
	await game.settings.set(...MODULE_SETTINGS, { ...modules, ...enabled });

	// modules are only loaded with the page
	window.location.reload();
});

const createContent = async (): Promise<void> => {
	// skips the welcome tour, which runs right after this hook and would create and activate its own scene
	Setup.game.nue.initialize = () => {};

	const actors = await createActors();
	const scenes: SetupScene[] = [];
	for (const map of PREDEFINED_MAPS) {
		scenes.push(await createMapScene(map, actors));
	}
	await createScene({
		name: 'Hex Columns',
		width: 2000,
		height: 1500,
		padding: 0,
		grid: { type: Foundry.CONST.GRID_TYPES.HEXODDQ, size: 100 },
	});
	await scenes[0]?.activate();
};

const createActors = async (): Promise<SetupActor[]> => {
	const actors = await Setup.Actor.createDocuments(PREDEFINED_CHARACTERS.map(createActorData));
	// the system also does this for every new actor, but in the background, and tokens copy it when created
	for (const actor of actors) {
		await configureDefaultTokenBars(actor);
	}
	return actors;
};

/** Creates a scene for the map, with the actors around its center, but not on top of stamps. */
const createMapScene = async (namedMap: NamedMap, actors: SetupActor[]): Promise<SetupScene> => {
	const mapScene = new MapScene(namedMap);
	const scene = await createScene(mapScene.toSceneData());
	const usedHexes = namedMap.map.drawings.flatMap(drawing => (drawing.type === 'stamp' ? [drawing.hex] : []));
	const tokens: object[] = [];
	for (const actor of actors) {
		const hex = findFreeHex(usedHexes);
		usedHexes.push(hex);
		const token = await actor.getTokenDocument(mapScene.getTokenPosition(hex));
		tokens.push(token.toObject());
	}
	await scene.createEmbeddedDocuments('Token', tokens);
	return scene;
};

const createScene = ({ grid, ...data }: Record<string, unknown> & { grid: object }): Promise<SetupScene> => {
	return Setup.Scene.create({
		...data,
		backgroundColor: '#7a9a5b',
		tokenVision: false,
		grid: { ...grid, alpha: 0.5 },
	});
};
