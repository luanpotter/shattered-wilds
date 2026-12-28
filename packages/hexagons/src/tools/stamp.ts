import type { Point } from '@shattered-wilds/commons';
import { type Emoji, EmojiPicker } from '@shattered-wilds/emojis';
import { FederatedPointerEvent } from 'pixi.js';
import { isHexGrid, toScenePosition } from '../utils/vtt';
import { getHexVertices } from '../utils/hexes';

const DIALOG_CONTENT = `
	<div class="form-group" style="width: 360px; display: flex; flex-direction: column;">
		<input type="text" name="search" autocomplete="off" placeholder="Search emojis...">
		<div class="hexagons-stamp-suggestions" style="display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem;"></div>
	</div>
`;

const SUGGESTION_STYLE = [
	'display: flex; align-items: center; justify-content: center; flex: 1 1 56px; height: 56px; font-size: 32px;',
	'border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.25); background: rgba(255, 255, 255, 0.06);',
	'cursor: pointer;',
].join(' ');

const emojiPicker = new EmojiPicker();

let highlightLayer: PIXI.Graphics | null = null;
let lastEmoji: Emoji | null = null;
let activeStampTool: HexStampTool | null = null;

export const StampTool = {
	toggle(active: boolean): void {
		if (active && isHexGrid()) {
			if (!activeStampTool) {
				activeStampTool = new HexStampTool();
			}
		} else if (activeStampTool) {
			activeStampTool.destroy();
			activeStampTool = null;
		}
	},
};

class HexStampTool {
	constructor() {
		const stage = canvas!.stage!;
		stage.on('pointermove', this.onPointerMove);
		stage.on('pointerdown', this.onPointerDown);
		stage.on('rightdown', this.onRightDown);
	}

	destroy() {
		const stage = canvas!.stage!;
		stage.off('pointermove', this.onPointerMove);
		stage.off('pointerdown', this.onPointerDown);
		stage.off('rightdown', this.onRightDown);
		if (highlightLayer && highlightLayer.parent) {
			highlightLayer.parent.removeChild(highlightLayer);
		}
		highlightLayer?.destroy();
		highlightLayer = null;
	}

	private onPointerMove = (event: FederatedPointerEvent) => {
		const pos = toScenePosition(event);
		if (!pos) {
			return;
		}
		const vertices = getHexVertices(pos);
		if (!highlightLayer) {
			highlightLayer = new PIXI.Graphics();
			canvas!.controls!.addChild(highlightLayer);
		}
		highlightLayer.clear();
		highlightLayer.lineStyle(2, 0x00aaff, 0.7);
		highlightLayer.beginFill(0x00aaff, 0.1);
		highlightLayer.drawPolygon(vertices.map(v => [v.x, v.y]).flat());
		highlightLayer.endFill();
	};

	private onPointerDown = async (event: FederatedPointerEvent) => {
		if (event.button !== 0) {
			return;
		}
		const pos = toScenePosition(event);
		if (!pos) {
			return;
		}
		const vertices = getHexVertices(pos);
		if (lastEmoji) {
			await stampEmoji(vertices, lastEmoji);
		} else {
			await openEmojiPicker(vertices);
		}
	};

	private onRightDown = (event: FederatedPointerEvent) => {
		const pos = toScenePosition(event);
		if (!pos) {
			return;
		}
		void openEmojiPicker(getHexVertices(pos));
		event.stopPropagation();
		event.preventDefault();
	};
}

/** Stamps the hex with the emoji that is picked. The main button, and so Enter, picks the first suggestion. */
const openEmojiPicker = async (vertices: Point[]): Promise<void> => {
	let suggestions: Emoji[] = [];

	const pick = async (emoji: Emoji | undefined) => {
		if (!emoji) return;
		lastEmoji = emoji;
		emojiPicker.recordUsage(emoji);
		await stampEmoji(vertices, emoji);
	};

	const dialog = new foundry.applications.api.DialogV2({
		window: { title: 'Pick Stamp', icon: 'fas fa-stamp' },
		content: DIALOG_CONTENT,
		buttons: [
			{ icon: 'fas fa-check', label: 'Stamp', action: 'stamp', callback: () => pick(suggestions[0]) },
			{ icon: 'fas fa-times', label: 'Cancel', action: 'cancel' },
		],
	});
	await dialog.render({ force: true });

	const { element } = dialog;
	const input = element.querySelector<HTMLInputElement>('input[name="search"]')!;
	const suggestionsElement = element.querySelector<HTMLDivElement>('.hexagons-stamp-suggestions')!;
	const stampButton = element.querySelector<HTMLButtonElement>('button[data-action="stamp"]')!;
	const stampLabel = stampButton.querySelector('span')!;

	const renderSuggestions = () => {
		suggestions = emojiPicker.suggest(input.value);
		const [first] = suggestions;
		stampButton.disabled = !first;
		stampLabel.textContent = first ? `Stamp ${first.emoji}` : 'Stamp';

		const buttons = suggestions.map(emoji =>
			createSuggestionButton(emoji, () => pick(emoji).then(() => dialog.close())),
		);
		suggestionsElement.replaceChildren(...(first ? buttons : ['No matches found.']));
	};

	input.value = lastEmoji?.emoji ?? '';
	input.addEventListener('input', renderSuggestions);
	renderSuggestions();
	input.focus();
	input.select();
};

const createSuggestionButton = ({ emoji, name }: Emoji, onClick: () => Promise<unknown>): HTMLButtonElement => {
	const button = document.createElement('button');
	button.type = 'button';
	button.style.cssText = SUGGESTION_STYLE;
	button.textContent = emoji;
	button.title = name;
	button.setAttribute('aria-label', name);
	button.addEventListener('click', () => void onClick());
	return button;
};

const stampEmoji = async (vertices: Point[], { emoji }: Emoji): Promise<void> => {
	const xs = vertices.map(({ x }) => x);
	const ys = vertices.map(({ y }) => y);
	const size = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
	const center = { x: average(xs), y: average(ys) };

	const drawingData = {
		x: center.x - size / 2,
		y: center.y - size / 2,
		shape: { type: 'r' as const, width: size, height: size },
		text: emoji,
		fontSize: size,
		strokeWidth: 0,
		strokeAlpha: 0,
		fillType: CONST.DRAWING_FILL_TYPES.NONE,
		fillAlpha: 0,
		locked: false,
		hidden: false,
		flags: { hexagons: { isHexagonsDrawing: true } },
	};
	await canvas!.scene!.createEmbeddedDocuments('Drawing', [drawingData]);
};

const average = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
