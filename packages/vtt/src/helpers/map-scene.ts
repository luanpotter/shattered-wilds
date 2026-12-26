import { HexCoord, HexOrientation, Point } from '@shattered-wilds/commons';
import { GameMap, MAP_LAYOUTS, MapDrawing, MapGrid, NamedMap } from '@shattered-wilds/d12';
import { Foundry } from '../foundry-shim.js';

/** The distance between opposite sides of a hex, in pixels. */
const HEX_SIZE = 100;
const LINE_WIDTH = 4;
/** Drawings have the same format as the ones made with Hexagons, so that its tools can edit them. */
const HEXAGONS_FLAGS = { hexagons: { isHexagonsDrawing: true } };

/** Converts a map to a Foundry scene that fits it exactly. */
export class MapScene {
	private readonly name: string;
	private readonly map: GameMap;
	private readonly grid: MapGrid;

	constructor({ name, map }: NamedMap) {
		this.name = name;
		this.map = map;
		this.grid = new MapGrid(map, HEX_SIZE);
	}

	toSceneData() {
		const { minX, maxX, minY, maxY } = this.grid.getBounds();
		return {
			name: this.name,
			width: Math.round(maxX - minX),
			height: Math.round(maxY - minY),
			padding: 0,
			grid: { type: this.getGridType(), size: HEX_SIZE },
			drawings: this.map.drawings
				.flatMap(drawing => this.toDrawings(drawing))
				.map((drawing, index) => ({ ...drawing, sort: index, flags: HEXAGONS_FLAGS })),
		};
	}

	/** Foundry places tokens by the top left corner of the box around their hex. */
	getTokenPosition(hex: HexCoord): Point {
		const vertices = this.grid.getHexVertices(hex).map(vertex => this.toScene(vertex));
		return {
			x: Math.round(Math.min(...vertices.map(({ x }) => x))),
			y: Math.round(Math.min(...vertices.map(({ y }) => y))),
		};
	}

	/**
	 * Unlike our layouts, Foundry counts rows (or columns) from the edge of the scene, and cuts the first hex of the ones it
	 * does not shift in half. We only want whole hexes, so the ones that Foundry shifts are the ones that we do not.
	 */
	private getGridType(): number {
		const { HEXODDR, HEXEVENR, HEXODDQ, HEXEVENQ } = Foundry.CONST.GRID_TYPES;
		const { layout, size } = this.map;
		const { orientation, isCenterShifted } = MAP_LAYOUTS[layout];
		const isRows = orientation === HexOrientation.PointyTop;
		const isCenterEven = (isRows ? size.height : size.width) % 2 === 0;
		const isEven = isCenterEven !== isCenterShifted;
		if (isRows) {
			return isEven ? HEXEVENR : HEXODDR;
		}
		return isEven ? HEXEVENQ : HEXODDQ;
	}

	private toDrawings(drawing: MapDrawing): object[] {
		switch (drawing.type) {
			case 'line': {
				const start = this.grid.vertexToPixel(drawing.start);
				const end = this.grid.vertexToPixel(drawing.end);
				return [this.toPolygon(this.grid.findVertexPath(start, end), drawing.color, { isFilled: false })];
			}
			case 'area':
				return drawing.hexes.map(hex => {
					return this.toPolygon(this.grid.getHexVertices(hex), drawing.color, { isFilled: true });
				});
			case 'stamp':
				return [this.toStamp(drawing.hex, drawing.icon)];
		}
	}

	private toPolygon(vertices: Point[], color: string, { isFilled }: { isFilled: boolean }) {
		const { NONE, SOLID } = Foundry.CONST.DRAWING_FILL_TYPES;
		const points = vertices.map(vertex => this.toScene(vertex));
		const x = Math.min(...points.map(p => p.x));
		const y = Math.min(...points.map(p => p.y));
		const width = Math.max(...points.map(p => p.x)) - x;
		const height = Math.max(...points.map(p => p.y)) - y;
		return {
			x,
			y,
			shape: { type: 'p', points: points.flatMap(p => [p.x - x, p.y - y]), width, height },
			strokeWidth: LINE_WIDTH,
			strokeColor: color,
			fillType: isFilled ? SOLID : NONE,
			fillColor: color,
			fillAlpha: isFilled ? 0.2 : 0,
		};
	}

	private toStamp(hex: HexCoord, icon: string) {
		const size = HEX_SIZE / 2;
		const center = this.toScene(this.grid.axialToPixel(hex));
		return {
			x: center.x - size / 2,
			y: center.y - size / 2,
			shape: { type: 'r', width: size, height: size },
			strokeWidth: 0,
			fillType: Foundry.CONST.DRAWING_FILL_TYPES.NONE,
			text: icon,
			fontSize: size,
		};
	}

	/** The map has its center at the origin, but the scene has its top left corner there. */
	private toScene({ x, y }: Point): Point {
		const { minX, minY } = this.grid.getBounds();
		return { x: x - minX, y: y - minY };
	}
}
