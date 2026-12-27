import { describe, it, expect } from 'vitest';
import { findFreeHex, HexCoord, HexGrid, HexOrientation, HexVertex } from './hexes.js';

const pointyGrid = new HexGrid({ size: 10, orientation: HexOrientation.PointyTop });
const flatGrid = new HexGrid({ size: 10, orientation: HexOrientation.FlatTop });

describe('axialToPixel', () => {
	describe('pointy-top', () => {
		it('should convert origin hex to origin pixel', () => {
			const result = pointyGrid.axialToPixel({ q: 0, r: 0 });
			expect(result.x).toBe(0);
			expect(result.y).toBe(0);
		});

		it('should convert positive q to positive x', () => {
			const result = pointyGrid.axialToPixel({ q: 1, r: 0 });
			expect(result.x).toBe(10);
			expect(result.y).toBe(0);
		});

		it('should offset x by half hexSize per row', () => {
			const result = pointyGrid.axialToPixel({ q: 0, r: 1 });
			expect(result.x).toBe(5);
			expect(result.y).toBeCloseTo(8.66, 1);
		});
	});

	describe('flat-top', () => {
		it('should convert origin hex to origin pixel', () => {
			const result = flatGrid.axialToPixel({ q: 0, r: 0 });
			expect(result.x).toBe(0);
			expect(result.y).toBe(0);
		});

		it('should convert positive r to positive y', () => {
			const result = flatGrid.axialToPixel({ q: 0, r: 1 });
			expect(result.x).toBe(0);
			expect(result.y).toBe(10);
		});

		it('should offset y by half hexSize per column', () => {
			const result = flatGrid.axialToPixel({ q: 1, r: 0 });
			expect(result.x).toBeCloseTo(8.66, 1);
			expect(result.y).toBe(5);
		});
	});
});

describe('pixelToAxial', () => {
	describe('pointy-top', () => {
		it('should convert origin pixel to origin hex', () => {
			const result = pointyGrid.pixelToAxial({ x: 0, y: 0 });
			expect(result.q).toBe(0);
			expect(result.r).toBe(0);
		});

		it('should round to nearest hex', () => {
			const result = pointyGrid.pixelToAxial({ x: 10, y: 0 });
			expect(result.q).toBe(1);
			expect(result.r).toBe(0);
		});

		it('should be inverse of axialToPixel', () => {
			const original = { q: 3, r: -2 };
			const pixel = pointyGrid.axialToPixel(original);
			const result = pointyGrid.pixelToAxial(pixel);
			expect(result.q).toBe(original.q);
			expect(result.r).toBe(original.r);
		});
	});

	describe('flat-top', () => {
		it('should convert origin pixel to origin hex', () => {
			const result = flatGrid.pixelToAxial({ x: 0, y: 0 });
			expect(result.q).toBe(0);
			expect(result.r).toBe(0);
		});

		it('should round to nearest hex', () => {
			const result = flatGrid.pixelToAxial({ x: 0, y: 10 });
			expect(result.q).toBe(0);
			expect(result.r).toBe(1);
		});

		it('should be inverse of axialToPixel', () => {
			const original = { q: 3, r: -2 };
			const pixel = flatGrid.axialToPixel(original);
			const result = flatGrid.pixelToAxial(pixel);
			expect(result.q).toBe(original.q);
			expect(result.r).toBe(original.r);
		});
	});
});

describe('hexDistance', () => {
	it('should return 0 for same hex', () => {
		expect(pointyGrid.hexDistance({ q: 0, r: 0 }, { q: 0, r: 0 })).toBe(0);
	});

	it('should return 1 for adjacent hexes', () => {
		expect(pointyGrid.hexDistance({ q: 0, r: 0 }, { q: 1, r: 0 })).toBe(1);
		expect(pointyGrid.hexDistance({ q: 0, r: 0 }, { q: 0, r: 1 })).toBe(1);
		expect(pointyGrid.hexDistance({ q: 0, r: 0 }, { q: -1, r: 1 })).toBe(1);
	});

	it('should return correct distance for farther hexes', () => {
		expect(pointyGrid.hexDistance({ q: 0, r: 0 }, { q: 3, r: 0 })).toBe(3);
		expect(pointyGrid.hexDistance({ q: -2, r: -2 }, { q: 2, r: 2 })).toBe(8);
	});
});

describe('findHexPath', () => {
	it('should return single hex for same start and end', () => {
		const path = pointyGrid.findHexPath({ q: 0, r: 0 }, { q: 0, r: 0 });
		expect(path).toHaveLength(1);
		expect(path[0]).toEqual({ q: 0, r: 0 });
	});

	it('should return path including start and end', () => {
		const path = pointyGrid.findHexPath({ q: 0, r: 0 }, { q: 2, r: 0 });
		expect(path).toHaveLength(3);
		expect(path[0]).toEqual({ q: 0, r: 0 });
		expect(path[2]).toEqual({ q: 2, r: 0 });
	});

	it('should return path of correct length', () => {
		const start = { q: 0, r: 0 };
		const end = { q: 3, r: -2 };
		const path = pointyGrid.findHexPath(start, end);
		expect(path.length).toBe(pointyGrid.hexDistance(start, end) + 1);
	});
});

describe('getHexesBeyond', () => {
	it('should continue in the same direction', () => {
		expect(pointyGrid.getHexesBeyond({ q: 1, r: 1 }, { q: 2, r: 1 }, 2)).toEqual([
			{ q: 3, r: 1 },
			{ q: 4, r: 1 },
		]);
		expect(pointyGrid.getHexesBeyond({ q: 5, r: 1 }, { q: 3, r: 3 }, 1)).toEqual([{ q: 2, r: 4 }]);
	});

	it('should be adjacent and further away, even if not in a straight line of hexes', () => {
		const from = { q: 1, r: 1 };
		const to = { q: 2, r: 2 };
		const [next] = pointyGrid.getHexesBeyond(from, to, 1);
		expect(pointyGrid.hexDistance(to, next!)).toBe(1);
		expect(pointyGrid.hexDistance(from, next!)).toBe(3);
	});

	it('should be empty without a direction', () => {
		expect(pointyGrid.getHexesBeyond({ q: 1, r: 1 }, { q: 1, r: 1 }, 1)).toEqual([]);
	});
});

describe('getHexVertices', () => {
	describe('pointy-top', () => {
		it('should return 6 vertices', () => {
			const vertices = pointyGrid.getHexVertices({ q: 0, r: 0 });
			expect(vertices).toHaveLength(6);
		});

		it('should return vertices around hex center', () => {
			const vertices = pointyGrid.getHexVertices({ q: 0, r: 0 });
			const radius = 10 / Math.sqrt(3);
			for (const v of vertices) {
				const dist = Math.sqrt(v.x * v.x + v.y * v.y);
				expect(dist).toBeCloseTo(radius, 5);
			}
		});

		it('should have first vertex at top (90 degrees)', () => {
			const vertices = pointyGrid.getHexVertices({ q: 0, r: 0 });
			// First vertex should be at top (x=0, y negative in screen coords)
			expect(vertices[0]!.x).toBeCloseTo(0, 5);
			expect(vertices[0]!.y).toBeLessThan(0);
		});
	});

	describe('flat-top', () => {
		it('should return 6 vertices', () => {
			const vertices = flatGrid.getHexVertices({ q: 0, r: 0 });
			expect(vertices).toHaveLength(6);
		});

		it('should return vertices around hex center', () => {
			const vertices = flatGrid.getHexVertices({ q: 0, r: 0 });
			const radius = 10 / Math.sqrt(3);
			for (const v of vertices) {
				const dist = Math.sqrt(v.x * v.x + v.y * v.y);
				expect(dist).toBeCloseTo(radius, 5);
			}
		});

		it('should have first vertex at top-right (60 degrees), with a flat edge at the top', () => {
			const vertices = flatGrid.getHexVertices({ q: 0, r: 0 });
			expect(vertices[0]!.x).toBeCloseTo(10 / Math.sqrt(3) / 2, 5);
			expect(vertices[0]!.y).toBeCloseTo(-5, 5);
			expect(vertices[5]!.y).toBeCloseTo(-5, 5);
		});
	});

	it.each([
		['pointy-top', pointyGrid],
		['flat-top', flatGrid],
	])('should share vertices between neighbors in %s', (_, grid) => {
		const hex = { q: 0, r: 0 };
		// each of the 7 hexes has 6 vertices, of which only 24 are different
		expect(grid.getAllVertices([hex, ...grid.getHexNeighbors(hex)])).toHaveLength(24);
	});
});

describe('getHexNeighbors', () => {
	it('should return 6 neighbors', () => {
		const neighbors = pointyGrid.getHexNeighbors({ q: 0, r: 0 });
		expect(neighbors).toHaveLength(6);
	});

	it('should return all adjacent hexes', () => {
		const neighbors = pointyGrid.getHexNeighbors({ q: 0, r: 0 });
		for (const n of neighbors) {
			expect(pointyGrid.hexDistance({ q: 0, r: 0 }, n)).toBe(1);
		}
	});
});

describe('findNearestVertex', () => {
	describe('pointy-top', () => {
		it('should find vertex near hex corner', () => {
			const vertex = pointyGrid.findNearestVertex({ x: 0, y: -5.8 });
			expect(vertex).not.toBeNull();
			expect(vertex.x).toBeCloseTo(0, 1);
			expect(vertex.y).toBeCloseTo(-5.77, 1);
		});
	});

	describe('flat-top', () => {
		it('should find vertex near hex corner', () => {
			// For flat-top, top-right vertex is at 60 degrees
			const radius = 10 / Math.sqrt(3);
			const expectedX = radius * Math.cos((60 * Math.PI) / 180);
			const expectedY = -radius * Math.sin((60 * Math.PI) / 180);
			const vertex = flatGrid.findNearestVertex({ x: expectedX, y: expectedY + 0.1 });
			expect(vertex).not.toBeNull();
			expect(vertex.x).toBeCloseTo(expectedX, 1);
			expect(vertex.y).toBeCloseTo(expectedY, 1);
		});
	});
});

describe.each([
	['pointy-top', pointyGrid],
	['flat-top', flatGrid],
])('vertex coordinates in %s', (_, grid) => {
	it('should name the vertices of a hex as in the diagram, clockwise from its north', () => {
		const names = grid.getHexVertices({ q: 0, r: 0 }).map(pixel => grid.pixelToVertex(pixel));
		expect(names).toEqual([
			{ q: 0, r: 0, vertex: 'N' },
			{ q: 1, r: -1, vertex: 'S' },
			{ q: 0, r: 1, vertex: 'N' },
			{ q: 0, r: 0, vertex: 'S' },
			{ q: -1, r: 1, vertex: 'N' },
			{ q: 0, r: -1, vertex: 'S' },
		]);
	});

	it('should convert every vertex to pixels and back', () => {
		for (const hex of grid.getHexesInRange({ q: 3, r: -5 }, 4)) {
			for (const pixel of grid.getHexVertices(hex)) {
				const converted = grid.vertexToPixel(grid.pixelToVertex(pixel));
				expect(converted.x).toBeCloseTo(pixel.x);
				expect(converted.y).toBeCloseTo(pixel.y);
			}
		}
	});

	it('should find the nearest vertex to any point', () => {
		for (let x = -20; x <= 20; x += 1.3) {
			for (let y = -20; y <= 20; y += 1.3) {
				const expected = grid.findNearestVertex({ x, y });
				const actual = grid.vertexToPixel(grid.pixelToVertex({ x, y }));
				expect(Math.hypot(actual.x - x, actual.y - y)).toBeCloseTo(Math.hypot(expected.x - x, expected.y - y));
			}
		}
	});
});

describe('findVertexPath', () => {
	const findPath = (grid: HexGrid, start: HexVertex, end: HexVertex, offset: HexCoord = { q: 0, r: 0 }): string[] => {
		const toPixel = ({ q, r, vertex }: HexVertex) => {
			return grid.vertexToPixel({ q: q + offset.q, r: r + offset.r, vertex });
		};
		return grid.findVertexPath(toPixel(start), toPixel(end)).map(pixel => {
			const { q, r, vertex } = grid.pixelToVertex(pixel);
			return `${q - offset.q},${r - offset.r},${vertex}`;
		});
	};

	// opposite vertices of a hex, so both ways around it are equally good
	const start: HexVertex = { q: 0, r: 0, vertex: 'N' };
	const end: HexVertex = { q: 0, r: 0, vertex: 'S' };

	it('should go around the other side when reversed', () => {
		const path = findPath(pointyGrid, start, end);
		const reversed = findPath(pointyGrid, end, start);
		expect(path).toHaveLength(4);
		expect(reversed).toHaveLength(4);
		expect(reversed.slice(1, 3)).not.toContain(path[1]);
	});

	it('should not depend on the position, scale or orientation of the grid', () => {
		const expected = findPath(pointyGrid, start, end);
		const largeGrid = new HexGrid({ size: 100, orientation: HexOrientation.PointyTop });
		for (const offset of pointyGrid.getHexesInRange({ q: 0, r: 0 }, 5)) {
			for (const grid of [pointyGrid, largeGrid, flatGrid]) {
				expect(findPath(grid, start, end, offset)).toEqual(expected);
			}
		}
	});
});

describe('getHexesInRange', () => {
	it('should return single hex for range 0', () => {
		const hexes = pointyGrid.getHexesInRange({ q: 0, r: 0 }, 0);
		expect(hexes).toHaveLength(1);
		expect(hexes[0]).toEqual({ q: 0, r: 0 });
	});

	it('should return 7 hexes for range 1', () => {
		const hexes = pointyGrid.getHexesInRange({ q: 0, r: 0 }, 1);
		expect(hexes).toHaveLength(7);
	});

	it('should return 19 hexes for range 2', () => {
		const hexes = pointyGrid.getHexesInRange({ q: 0, r: 0 }, 2);
		expect(hexes).toHaveLength(19);
	});
});

describe('findFreeHex', () => {
	it('fills every hex around the origin before moving further away', () => {
		const grid = new HexGrid({ size: 100, orientation: HexOrientation.PointyTop });
		const origin = { q: 0, r: 0 };
		const usedHexes: HexCoord[] = [];
		for (let i = 0; i < 19; i++) {
			usedHexes.push(findFreeHex(usedHexes));
		}
		const distances = usedHexes.map(hex => grid.hexDistance(origin, hex));
		expect(distances).toEqual([0, ...Array(6).fill(1), ...Array(12).fill(2)]);
		expect(new Set(usedHexes.map(({ q, r }) => `${q},${r}`)).size).toBe(19);
	});
});
