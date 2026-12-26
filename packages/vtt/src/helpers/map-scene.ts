import { HexCoord, HexGrid, HexOrientation, Point } from '@shattered-wilds/commons';
import { GameMap, MapDrawing, MapLayout, NamedMap } from '@shattered-wilds/d12';
import { Foundry } from '../foundry-shim.js';

/** The distance between opposite sides of a hex, in pixels. */
const HEX_SIZE = 100;
/** The distance between opposite vertices of a hex, in pixels. */
const HEX_LENGTH = (HEX_SIZE * 2) / Math.sqrt(3);

const LINE_WIDTH = 4;
/** Drawings have the same format as the ones made with Hexagons, so that its tools can edit them. */
const HEXAGONS_FLAGS = { hexagons: { isHexagonsDrawing: true } };

/** Whether hexes are arranged in rows or columns, and if the central one is among those shifted by half a hex. */
const LAYOUTS: Record<MapLayout, { isRows: boolean; isCenterShifted: boolean }> = {
	'odd-r': { isRows: true, isCenterShifted: false },
	'even-r': { isRows: true, isCenterShifted: true },
	'odd-q': { isRows: false, isCenterShifted: false },
	'even-q': { isRows: false, isCenterShifted: true },
};

/** Converts a map to a Foundry scene that fits it exactly. */
export class MapScene {
	private readonly name: string;
	private readonly map: GameMap;
	private readonly isRows: boolean;
	private readonly isCenterShifted: boolean;
	private readonly grid: HexGrid;
	/** The center of the central hex of the map. */
	private readonly origin: Point;

	constructor({ name, map }: NamedMap) {
		const { isRows, isCenterShifted } = LAYOUTS[map.layout];
		this.name = name;
		this.map = map;
		this.isRows = isRows;
		this.isCenterShifted = isCenterShifted;
		this.grid = new HexGrid({
			size: HEX_SIZE,
			orientation: isRows ? HexOrientation.PointyTop : HexOrientation.FlatTop,
		});

		const { along, across } = this.getExtents();
		this.origin = this.toPoint({
			along: (along + (isCenterShifted ? 1 : 0.5)) * HEX_SIZE,
			across: (across * 0.75 + 0.5) * HEX_LENGTH,
		});
	}

	toSceneData() {
		const { along, across } = this.getExtents();
		const size = this.toPoint({
			along: (2 * along + 1.5) * HEX_SIZE,
			across: (2 * across * 0.75 + 1) * HEX_LENGTH,
		});
		return {
			name: this.name,
			width: Math.round(size.x),
			height: Math.round(size.y),
			padding: 0,
			grid: { type: this.getGridType(), size: HEX_SIZE },
			drawings: this.map.drawings
				.flatMap(drawing => this.toDrawings(drawing))
				.map((drawing, index) => ({ ...drawing, sort: index, flags: HEXAGONS_FLAGS })),
		};
	}

	/** Foundry places tokens by the top left corner of the box around their hex. */
	getTokenPosition(hex: HexCoord): Point {
		const center = this.toScene(this.grid.axialToPixel(hex));
		const box = this.toPoint({ along: HEX_SIZE, across: HEX_LENGTH });
		return { x: Math.round(center.x - box.x / 2), y: Math.round(center.y - box.y / 2) };
	}

	/**
	 * Unlike our layouts, Foundry counts rows (or columns) from the edge of the scene, and cuts the first hex of the ones it
	 * does not shift in half. We only want whole hexes, so the ones that Foundry shifts are the ones that we do not.
	 */
	private getGridType(): number {
		const { HEXODDR, HEXEVENR, HEXODDQ, HEXEVENQ } = Foundry.CONST.GRID_TYPES;
		const isCenterEven = this.getExtents().across % 2 === 0;
		const isEven = isCenterEven !== this.isCenterShifted;
		if (this.isRows) {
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

	/** How many hexes there are to each side of the center: along each row (or column), and across them. */
	private getExtents(): { along: number; across: number } {
		const { width, height } = this.map.size;
		return this.isRows ? { along: width, across: height } : { along: height, across: width };
	}

	private toPoint({ along, across }: { along: number; across: number }): Point {
		return this.isRows ? { x: along, y: across } : { x: across, y: along };
	}

	private toScene({ x, y }: Point): Point {
		return { x: this.origin.x + x, y: this.origin.y + y };
	}
}
