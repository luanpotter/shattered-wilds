import { getRecordKeys } from '@shattered-wilds/commons';
import { describe, expect, it } from 'vitest';
import { MAP_LAYOUTS, MapGrid } from './map-grid.js';

const SIZES = [
	{ width: 3, height: 4 },
	{ width: 4, height: 3 },
	{ width: 1, height: 1 },
];
const SHAPES = getRecordKeys(MAP_LAYOUTS).flatMap(layout => SIZES.map(size => ({ layout, size })));

describe.each(SHAPES)('MapGrid of $layout, $size.width x $size.height', ({ layout, size }) => {
	const grid = new MapGrid({ layout, size }, 10);
	const hexes = grid.getHexes();

	it('has every hex once', () => {
		const keys = new Set(hexes.map(({ q, r }) => `${q},${r}`));
		expect(keys.size).toBe((2 * size.width + 1) * (2 * size.height + 1));
	});

	it('only contains its own hexes', () => {
		const nearbyHexes = grid.getHexesInRange({ q: 0, r: 0 }, 12);
		const toKeys = (list: typeof hexes) => new Set(list.map(({ q, r }) => `${q},${r}`));
		expect(toKeys(nearbyHexes.filter(hex => grid.containsHex(hex)))).toEqual(toKeys(hexes));
	});

	it('has bounds that fit its hexes exactly', () => {
		const vertices = grid.getAllVertices(hexes);
		const xs = vertices.map(({ x }) => x);
		const ys = vertices.map(({ y }) => y);
		const bounds = grid.getBounds();
		expect(bounds.minX).toBeCloseTo(Math.min(...xs));
		expect(bounds.maxX).toBeCloseTo(Math.max(...xs));
		expect(bounds.minY).toBeCloseTo(Math.min(...ys));
		expect(bounds.maxY).toBeCloseTo(Math.max(...ys));
	});
});

describe('MapGrid shifted lines', () => {
	const size = { width: 2, height: 2 };

	it.each([
		{ layout: 'odd-r', first: { q: -2, r: 1 }, x: -15 },
		{ layout: 'even-r', first: { q: -3, r: 1 }, x: -25 },
	] as const)('starts row 1 of $layout at $x', ({ layout, first, x }) => {
		const grid = new MapGrid({ layout, size }, 10);
		expect(grid.getHexes().find(({ r }) => r === 1)).toEqual(first);
		expect(grid.axialToPixel(first).x).toBe(x);
	});

	it.each([
		{ layout: 'odd-q', first: { q: 1, r: -2 }, y: -15 },
		{ layout: 'even-q', first: { q: 1, r: -3 }, y: -25 },
	] as const)('starts column 1 of $layout at $y', ({ layout, first, y }) => {
		const grid = new MapGrid({ layout, size }, 10);
		expect(grid.getHexes().find(({ q }) => q === 1)).toEqual(first);
		expect(grid.axialToPixel(first).y).toBe(y);
	});
});
