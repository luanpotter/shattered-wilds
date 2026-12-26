import { Box, HexCoord, HexGrid, HexOrientation } from '@shattered-wilds/commons';
import { GameMap, MapLayout } from './game-map.js';

export interface MapLayoutDefinition {
	description: string;
	/** Pointy-top hexes are arranged in rows, and flat-top ones in columns. */
	orientation: HexOrientation;
	/** Whether the central row (or column) is one of those shifted by half a hex. */
	isCenterShifted: boolean;
}

export const MAP_LAYOUTS: Record<MapLayout, MapLayoutDefinition> = {
	'odd-r': {
		description: 'Pointy-top, odd rows shifted',
		orientation: HexOrientation.PointyTop,
		isCenterShifted: false,
	},
	'even-r': {
		description: 'Pointy-top, even rows shifted',
		orientation: HexOrientation.PointyTop,
		isCenterShifted: true,
	},
	'odd-q': {
		description: 'Flat-top, odd columns shifted',
		orientation: HexOrientation.FlatTop,
		isCenterShifted: false,
	},
	'even-q': {
		description: 'Flat-top, even columns shifted',
		orientation: HexOrientation.FlatTop,
		isCenterShifted: true,
	},
};

/** Which hexes a map has, regardless of what is drawn on it. */
export type MapShape = Pick<GameMap, 'layout' | 'size'>;

/** The grid of a map, with its central hex at the origin. A "line" is either a row or a column, depending on the layout. */
export class MapGrid extends HexGrid {
	private readonly isRows: boolean;
	private readonly isCenterShifted: boolean;
	/** How many lines there are to each side of the center. */
	private readonly lineExtent: number;
	/** How many hexes each line has to each side of its middle one. */
	private readonly hexExtent: number;

	constructor({ layout, size: { width, height } }: MapShape, hexSize: number) {
		const { orientation, isCenterShifted } = MAP_LAYOUTS[layout];
		super({ size: hexSize, orientation });
		this.isRows = orientation === HexOrientation.PointyTop;
		this.isCenterShifted = isCenterShifted;
		this.lineExtent = this.isRows ? height : width;
		this.hexExtent = this.isRows ? width : height;
	}

	/** All the hexes of the map. */
	getHexes(): HexCoord[] {
		return range(this.lineExtent).flatMap(line => {
			return range(this.hexExtent).map(position => {
				const coordinate = position - this.getMiddleOffset(line);
				return this.isRows ? { q: coordinate, r: line } : { q: line, r: coordinate };
			});
		});
	}

	containsHex({ q, r }: HexCoord): boolean {
		const [line, coordinate] = this.isRows ? [r, q] : [q, r];
		const position = coordinate + this.getMiddleOffset(line);
		return Math.abs(line) <= this.lineExtent && Math.abs(position) <= this.hexExtent;
	}

	/** The smallest box around all the hexes of the map. */
	getBounds(): Box {
		const alongLines = (this.hexExtent + 0.5) * this.size;
		const shift = this.size / 2;
		const start = -alongLines - (this.isCenterShifted ? shift : 0);
		const end = alongLines + (this.isCenterShifted ? 0 : shift);

		const hexRadius = this.size / Math.sqrt(3);
		const acrossLines = (this.lineExtent * 1.5 + 1) * hexRadius;
		return this.isRows
			? new Box({ start: { x: start, y: -acrossLines }, end: { x: end, y: acrossLines } })
			: new Box({ start: { x: -acrossLines, y: start }, end: { x: acrossLines, y: end } });
	}

	/** Axial coordinates drift by half a hex per line, so this is how far the middle hex of a line is from 0. */
	private getMiddleOffset(line: number): number {
		return this.isCenterShifted ? Math.ceil(line / 2) : Math.floor(line / 2);
	}
}

const range = (extent: number): number[] => Array.from({ length: 2 * extent + 1 }, (_, i) => i - extent);
