import { MapBuilder } from './map-builder.js';

const PATH = '#ffb300';

export const IntoTheWoods = new MapBuilder({
	name: 'Into the Woods',
	layout: 'odd-r',
	size: { width: 10, height: 10 },
})
	.line(PATH, [-12, 4, 'S'], [0, -6, 'S'])
	.line(PATH, [0, -6, 'S'], [3, -5, 'N'])
	.line(PATH, [5, -6, 'N'], [3, -5, 'N'])
	.line(PATH, [5, -6, 'N'], [7, -6, 'N'])
	.line(PATH, [7, -6, 'N'], [9, -8, 'N'])
	.line(PATH, [9, -8, 'N'], [11, -10, 'N'])
	.line(PATH, [-9, -2, 'S'], [-2, -6, 'N'])
	.line(PATH, [-2, -6, 'N'], [2, -11, 'S'])
	.line(PATH, [-8, 11, 'N'], [-1, 0, 'S'])
	.line(PATH, [-1, 0, 'S'], [1, -1, 'N'])
	.line(PATH, [1, -1, 'N'], [5, 0, 'S'])
	.line(PATH, [5, 0, 'S'], [8, 5, 'N'])
	.line(PATH, [14, -7, 'S'], [12, -7, 'S'])
	.line(PATH, [12, -7, 'S'], [10, -4, 'S'])
	.line(PATH, [10, -4, 'S'], [10, -2, 'S'])
	.line(PATH, [11, -1, 'S'], [10, -2, 'S'])
	.area('#4a9eff', [[4, -2]])
	.stamps('🌲', [
		[-2, 8],
		[0, 4],
		[4, 7],
		[2, 6],
		[3, 2],
		[-3, 7],
		[-2, 4],
		[1, 1],
		[3, 9],
		[-5, 9],
		[1, 9],
		[-6, -6],
		[-3, -9],
		[4, -9],
		[-2, -5],
		[-7, -1],
		[-10, 1],
		[9, -10],
		[11, -8],
		[8, 1],
		[5, -1],
		[-3, 1],
		[-7, 7],
		[-9, 9],
		[-12, 6],
		[-3, -2],
		[13, -9],
		[12, -5],
		[-10, 8],
	])
	.stamps('🦤', [[4, -2]])
	.build();
