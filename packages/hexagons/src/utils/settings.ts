import { MODULE_ID } from '../consts';

interface HexagonsSettingValues {
	lineColor: string;
	fillColor: string;
	lineWidth: number;
}

const settings = () => game.settings!;

export const HexagonsSettings = {
	register(): void {
		settings().register(MODULE_ID, 'lineColor', {
			name: 'Line Color',
			hint: 'Color used for hex line drawing.',
			scope: 'client',
			config: false,
			type: String,
			default: '#ff8800',
		});
		settings().register(MODULE_ID, 'fillColor', {
			name: 'Fill Color',
			hint: 'Color used for hex paint fill.',
			scope: 'client',
			config: false,
			type: String,
			default: '#00aaff',
		});
		settings().register(MODULE_ID, 'lineWidth', {
			name: 'Line Width',
			hint: 'Stroke width used for hex drawings.',
			scope: 'client',
			config: false,
			type: Number,
			default: 4,
		});
	},

	get(): HexagonsSettingValues {
		return {
			lineColor: settings().get(MODULE_ID, 'lineColor'),
			fillColor: settings().get(MODULE_ID, 'fillColor'),
			lineWidth: settings().get(MODULE_ID, 'lineWidth'),
		};
	},

	async set({ lineColor, fillColor, lineWidth }: HexagonsSettingValues): Promise<void> {
		await settings().set(MODULE_ID, 'lineColor', lineColor);
		await settings().set(MODULE_ID, 'fillColor', fillColor);
		await settings().set(MODULE_ID, 'lineWidth', lineWidth);
	},
};
