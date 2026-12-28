import { HEX_COLOR, VERTEX_NAMES } from '@shattered-wilds/commons';
import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';
import { ShareString } from '../share-string.js';

/** Well beyond the largest map, as drawings can be dragged out of it, but close enough to still draw lines quickly. */
const MAX_COORDINATE = 500;

const CoordinateSchema = z.int().check(z.minimum(-MAX_COORDINATE), z.maximum(MAX_COORDINATE));
const HexSchema = z.object({ q: CoordinateSchema, r: CoordinateSchema });
/** Same as `HexVertex` from commons. */
const HexVertexSchema = z.object({ q: CoordinateSchema, r: CoordinateSchema, vertex: z.enum(VERTEX_NAMES) });
const ColorSchema = z.string().check(z.regex(HEX_COLOR, 'Invalid color'));
/** A single emoji; `z.emoji` would also allow several of them. */
const EMOJI = /^\p{RGI_Emoji}$/v;
const StampSchema = z.string().check(z.regex(EMOJI, 'Not an emoji'));

const MapDrawingSchema = z.discriminatedUnion('type', [
	z.object({ type: z.literal('line'), start: HexVertexSchema, end: HexVertexSchema, color: ColorSchema }),
	z.object({ type: z.literal('area'), hexes: z.array(HexSchema), color: ColorSchema }),
	z.object({ type: z.literal('stamp'), hex: HexSchema, icon: StampSchema }),
]);

/**
 * How hexes are arranged into a rectangular map. Coordinates mean the same in all of them.
 *
 * - `odd-r`: pointy-top, with odd rows shifted right by half a hex
 * - `even-r`: pointy-top, with even rows shifted right by half a hex
 * - `odd-q`: flat-top, with odd columns shifted down by half a hex
 * - `even-q`: flat-top, with even columns shifted down by half a hex
 *
 * Rows and columns are counted from the central hex, which is 0. Foundry has the same options, but counts from the top left.
 */
const MapLayoutSchema = z.enum(['odd-r', 'even-r', 'odd-q', 'even-q']);

/** How many hexes the map extends from its central hex, to each side. */
const MapExtentSchema = z.int().check(z.minimum(1), z.maximum(50));

const GameMapSchema = z.object({
	layout: MapLayoutSchema,
	size: z.object({ width: MapExtentSchema, height: MapExtentSchema }),
	drawings: z.array(MapDrawingSchema),
});

const NamedMapSchema = z.object({
	name: z.string().check(z.trim(), z.minLength(1)),
	map: GameMapSchema,
});

export type MapLayout = z.infer<typeof MapLayoutSchema>;
export type MapDrawing = z.infer<typeof MapDrawingSchema>;
export type GameMap = z.infer<typeof GameMapSchema>;
export type NamedMap = z.infer<typeof NamedMapSchema>;

export const NamedMap = {
	toShareString({ name, map }: NamedMap): string {
		return ShareString.encode(JSON.stringify({ name, map }));
	},

	/** Throws an error meant for the user if the string is invalid. */
	fromShareString(shareString: string): NamedMap {
		return Schemas.parse(NamedMapSchema, parseJson(shareString));
	},
};

const parseJson = (shareString: string): unknown => {
	try {
		return JSON.parse(ShareString.decode(shareString));
	} catch {
		throw new Error('This is not a map share string');
	}
};
