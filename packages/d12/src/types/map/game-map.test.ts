import { describe, expect, it } from 'vitest';

import { ShareString } from '../share-string.js';
import { GameMap, NamedMap } from './game-map.js';

const MAP: GameMap = {
	layout: 'odd-r',
	size: { width: 10, height: 8 },
	drawings: [
		{
			type: 'line',
			start: { q: 0, r: 0, vertex: 'N' },
			end: { q: 2, r: -1, vertex: 'S' },
			color: '#ffb300',
		},
		{
			type: 'area',
			hexes: [
				{ q: 4, r: -2 },
				{ q: 5, r: -2 },
			],
			color: '#4a9eff',
		},
		{ type: 'stamp', hex: { q: 4, r: -2 }, icon: '🦤' },
	],
};

const share = (data: unknown) => ShareString.encode(JSON.stringify(data));
const shareDrawing = (drawing: unknown) => share({ name: 'Woods', map: { ...MAP, drawings: [drawing] } });

describe('map share strings', () => {
	it('round trips a map', () => {
		const named = { name: 'Into the Wöods 🌲', map: MAP };
		expect(NamedMap.fromShareString(NamedMap.toShareString(named))).toEqual(named);
	});

	it.each([
		['random text', 'hello!', 'This is not a map share string'],
		['not an object', share(null), 'Invalid input: expected object, received null (at root)'],
		['no name', share({ map: MAP }), '(at name)'],
		['blank name', share({ name: ' ', map: MAP }), '(at name)'],
		['no map', share({ name: 'Woods' }), '(at map)'],
		['unknown layout', share({ name: 'Woods', map: { ...MAP, layout: 'square' } }), '(at map.layout)'],
		['huge map', share({ name: 'Woods', map: { ...MAP, size: { width: 1000, height: 8 } } }), '(at map.size.width)'],
		['unknown drawing', shareDrawing({ type: 'circle' }), '(at map.drawings[0].type)'],
		[
			'fractional hex',
			shareDrawing({ type: 'stamp', hex: { q: 0.5, r: 0 }, icon: '🌲' }),
			'(at map.drawings[0].hex.q)',
		],
		[
			'text stamp',
			shareDrawing({ type: 'stamp', hex: { q: 0, r: 0 }, icon: 'tree' }),
			'Not an emoji (at map.drawings[0].icon)',
		],
		[
			'stamp with several emojis',
			shareDrawing({ type: 'stamp', hex: { q: 0, r: 0 }, icon: '🌲🌲' }),
			'Not an emoji (at map.drawings[0].icon)',
		],
		[
			'CSS variable',
			shareDrawing({ type: 'area', hexes: [], color: 'var(--accent)' }),
			'Invalid color (at map.drawings[0].color)',
		],
		[
			'unknown vertex',
			shareDrawing({ ...MAP.drawings[0], end: { q: 0, r: 0, vertex: 'W' } }),
			'(at map.drawings[0].end.vertex)',
		],
	])('rejects %s', (_, shareString, message) => {
		expect(() => NamedMap.fromShareString(shareString)).toThrow(message);
	});
});
