import { describe, expect, it } from 'vitest';
import { Color } from './colors.js';

describe('Color', () => {
	it.each([
		['#000000', { h: 0, s: 0, v: 0 }],
		['#ffffff', { h: 0, s: 0, v: 1 }],
		['#ff0000', { h: 0, s: 1, v: 1 }],
		['#ffff00', { h: 1 / 6, s: 1, v: 1 }],
		['#00ff00', { h: 2 / 6, s: 1, v: 1 }],
		['#00ffff', { h: 3 / 6, s: 1, v: 1 }],
		['#0000ff', { h: 4 / 6, s: 1, v: 1 }],
		['#ff00ff', { h: 5 / 6, s: 1, v: 1 }],
	])('converts %s to HSV', (hex, hsv) => {
		expect(Color.rgbToHsv(Color.hexToRgb(hex)!)).toEqual(hsv);
	});

	it.each(['#4a9eff', '#ffb300', '#8800ff', '#ff88cc', '#884400', '#444444', '#010203'])('keeps %s', hex => {
		const hsv = Color.rgbToHsv(Color.hexToRgb(hex)!);
		expect(Color.rgbToHex(Color.hsvToRgb(hsv))).toBe(hex);
	});

	it.each(['', '#fff', 'ffffff', '#fffffg', '#ffffffff'])('rejects "%s"', hex => {
		expect(Color.hexToRgb(hex)).toBeNull();
	});
});
