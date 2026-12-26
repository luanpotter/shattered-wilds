import { VertexName } from '@shattered-wilds/commons';
import { GameMap, MapDrawing, NamedMap } from '../../types/map/game-map.js';

type Hex = [q: number, r: number];
/** See `HexVertex` for a diagram. */
type Vertex = [q: number, r: number, vertex: VertexName];

/** Builds a map one drawing at a time, from back to front. */
export class MapBuilder {
	private readonly name: string;
	private readonly map: GameMap;

	constructor({ name, ...map }: { name: string } & Pick<GameMap, 'layout' | 'size'>) {
		this.name = name;
		this.map = { ...map, drawings: [] };
	}

	/** Follows the edges of the hexes between two vertices. */
	line(color: string, start: Vertex, end: Vertex): this {
		return this.add({ type: 'line', start: toVertex(start), end: toVertex(end), color });
	}

	area(color: string, hexes: Hex[]): this {
		return this.add({ type: 'area', hexes: hexes.map(toHex), color });
	}

	stamps(icon: string, hexes: Hex[]): this {
		return this.add(...hexes.map((hex): MapDrawing => ({ type: 'stamp', hex: toHex(hex), icon })));
	}

	build(): NamedMap {
		return { name: this.name, map: this.map };
	}

	private add(...drawings: MapDrawing[]): this {
		this.map.drawings.push(...drawings);
		return this;
	}
}

const toHex = ([q, r]: Hex) => ({ q, r });
const toVertex = ([q, r, vertex]: Vertex) => ({ q, r, vertex });
