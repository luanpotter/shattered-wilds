/** Each channel goes from 0 to 255. */
export interface Rgb {
	r: number;
	g: number;
	b: number;
}

/** Hue, saturation and value, each from 0 to 1. */
export interface Hsv {
	h: number;
	s: number;
	v: number;
}

/** Captures the red, green and blue channels of a `#rrggbb` color. */
export const HEX_COLOR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

/** Converts between color formats. */
export const Color = {
	/** Returns null if this is not a `#rrggbb` color. */
	hexToRgb: (hex: string): Rgb | null => {
		const [, r, g, b] = HEX_COLOR.exec(hex) ?? [];
		if (!r || !g || !b) {
			return null;
		}
		return { r: parseInt(r, 16), g: parseInt(g, 16), b: parseInt(b, 16) };
	},

	rgbToHex: ({ r, g, b }: Rgb): string => {
		return `#${[r, g, b].map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
	},

	/** See https://en.wikipedia.org/wiki/HSL_and_HSV#HSV_to_RGB_alternative */
	hsvToRgb: ({ h, s, v }: Hsv): Rgb => {
		const toChannel = (offset: number): number => {
			const k = (offset + h * 6) % 6;
			return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
		};
		return { r: toChannel(5), g: toChannel(3), b: toChannel(1) };
	},

	rgbToHsv: ({ r, g, b }: Rgb): Hsv => {
		const max = Math.max(r, g, b);
		const range = max - Math.min(r, g, b);
		return {
			h: computeHue({ r, g, b }, max, range),
			s: max === 0 ? 0 : range / max,
			v: max / 255,
		};
	},
};

const computeHue = ({ r, g, b }: Rgb, max: number, range: number): number => {
	if (range === 0) {
		return 0;
	}
	if (max === r) {
		return ((g - b) / range + (g < b ? 6 : 0)) / 6;
	}
	if (max === g) {
		return ((b - r) / range + 2) / 6;
	}
	return ((r - g) / range + 4) / 6;
};
