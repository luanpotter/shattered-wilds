/**
 * Sets up the test world of `scripts/run-foundry.sh`, on its first load: enables Hexagons, and creates the predefined
 * characters and maps, plus an empty scene with flat-top hexes.
 * This is not part of the system. It is bundled separately, and loaded by Foundry as part of that world.
 */

import { Comparing, HexCoord, HexGrid, HexOrientation, Point } from '@shattered-wilds/commons';
import { GameMap, NamedMap } from '@shattered-wilds/d12';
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

Foundry.Hooks.once('ready', async () => {
	const { game } = Setup; // only exists once Foundry is ready
	const modules = game.settings.get(...MODULE_SETTINGS);
	const isSetUp = 'hexagons' in modules;
	if (isSetUp || !game.user.isActiveGM) {
		return;
	}

	// skips the welcome tour, which runs right after this hook and would create and activate its own scene
	game.nue.initialize = () => {};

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
	await game.settings.set(...MODULE_SETTINGS, { ...modules, hexagons: true });

	// modules are only loaded with the page
	window.location.reload();
});

const createActors = async (): Promise<SetupActor[]> => {
	const actors = await Setup.Actor.createDocuments(PREDEFINED_CHARACTERS.map(createActorData));
	// the system also does this for every new actor, but in the background, and tokens copy it when created
	for (const actor of actors) {
		await configureDefaultTokenBars(actor);
	}
	return actors;
};

/** Creates a scene for the map, with the actors around its center. */
const createMapScene = async (namedMap: NamedMap, actors: SetupActor[]): Promise<SetupScene> => {
	const mapScene = new MapScene(namedMap);
	const scene = await createScene(mapScene.toSceneData());
	const hexes = findFreeHexes(namedMap.map);
	const tokens = await Promise.all(
		actors.map((actor, index) => actor.getTokenDocument(mapScene.getTokenPosition(hexes[index]!))),
	);
	const tokenData = tokens.map(token => token.toObject());
	await scene.createEmbeddedDocuments('Token', tokenData);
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

/** The hexes around the center that do not have a stamp, closest first. */
const findFreeHexes = ({ drawings }: GameMap): HexCoord[] => {
	const grid = new HexGrid({ size: 1, orientation: HexOrientation.PointyTop }); // neither affects distances
	const center = { q: 0, r: 0 };
	const isStamped = ({ q, r }: HexCoord): boolean => {
		return drawings.some(drawing => drawing.type === 'stamp' && drawing.hex.q === q && drawing.hex.r === r);
	};
	return grid
		.getHexesInRange(center, 5)
		.filter(hex => !isStamped(hex))
		.sort(Comparing.asc(hex => grid.hexDistance(center, hex)));
};
