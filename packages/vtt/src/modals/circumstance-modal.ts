import { Comparing, getRecordValues } from '@shattered-wilds/commons';
import { AppliedCircumstance } from '@shattered-wilds/d12';
import { getDialogV2Factory, showNotification } from '../foundry-shim';
import { processRichText } from '../helpers/rich-text';

type CircumstanceType = 'Condition' | 'Consequence';

interface CircumstanceDefinition<T extends string> {
	name: T;
	ranked: boolean;
	description: string;
}

/** Asks for a condition or consequence to add; resolves to `undefined` if cancelled. */
export const addCircumstanceModal = async <T extends string>({
	type,
	definitions,
	existing,
}: {
	type: CircumstanceType;
	definitions: Record<T, CircumstanceDefinition<T>>;
	existing: T[];
}): Promise<AppliedCircumstance<T> | undefined> => {
	const available = getRecordValues(definitions)
		.filter(def => !existing.includes(def.name))
		.sort(Comparing.asc(def => def.name, Comparing.text));

	if (available.length === 0) {
		showNotification('warn', `All ${type.toLowerCase()}s already applied`);
		return undefined;
	}

	const form = new CircumstanceForm(type, available);
	const Dialog = getDialogV2Factory();

	return new Promise((resolve, reject) => {
		const dialog = new Dialog({
			window: { title: `Add ${type}` },
			content: form.render(),
			buttons: [
				{ label: 'Add', action: 'add', callback: () => resolve(form.read()) },
				{ label: 'Cancel', action: 'cancel', callback: () => resolve(undefined) },
			],
		});
		dialog.render(true).catch(reject);

		// Short delay to ensure the DOM is ready
		setTimeout(() => form.activate(), 100);
	});
};

class CircumstanceForm<T extends string> {
	private readonly selectId: string;
	private readonly rankId: string;
	private readonly rankGroupId: string;
	private readonly descriptionId: string;

	constructor(
		private readonly type: CircumstanceType,
		private readonly available: CircumstanceDefinition<T>[],
	) {
		const prefix = type.toLowerCase();
		this.selectId = `${prefix}-select`;
		this.rankId = `${prefix}-rank`;
		this.rankGroupId = `${prefix}-rank-group`;
		this.descriptionId = `${prefix}-description`;
	}

	render(): string {
		const options = this.available.map(
			def => `<option value="${def.name}">${def.name}${def.ranked ? ' ★' : ''}</option>`,
		);
		return `
			<div style="display: flex; flex-direction: column; gap: 12px; max-width: 400px;">
				<div>
					<label for="${this.selectId}" style="display: block; margin-bottom: 4px; font-weight: bold;">${this.type}:</label>
					<select id="${this.selectId}" style="width: 100%; padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
						${options.join('')}
					</select>
				</div>
				<div id="${this.rankGroupId}" style="display: none;">
					<label for="${this.rankId}" style="display: block; margin-bottom: 4px; font-weight: bold;">Rank:</label>
					<input type="number" id="${this.rankId}" value="1" min="1" max="10" style="width: 100%; padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
				</div>
				<div id="${this.descriptionId}" style="padding: 8px; background: rgba(0,0,0,0.1); border-radius: 4px; max-height: 200px; overflow-y: auto;"></div>
			</div>
		`;
	}

	/** Shows the details of the selected option, now and whenever it changes. */
	activate(): void {
		this.showSelected();
		document.getElementById(this.selectId)?.addEventListener('change', () => this.showSelected());
	}

	read(): AppliedCircumstance<T> | undefined {
		const selected = this.getSelected();
		if (!selected) return undefined;
		return { name: selected.name, rank: selected.ranked ? this.getRank() : 0 };
	}

	private showSelected(): void {
		const selected = this.getSelected();
		const rankGroup = document.getElementById(this.rankGroupId);
		const description = document.getElementById(this.descriptionId);
		if (!selected || !rankGroup || !description) return;

		rankGroup.style.display = selected.ranked ? 'block' : 'none';
		description.innerHTML = processRichText(selected.description);
	}

	private getSelected(): CircumstanceDefinition<T> | undefined {
		const select = document.getElementById(this.selectId) as HTMLSelectElement | null;
		return this.available.find(def => def.name === select?.value);
	}

	private getRank(): number {
		const input = document.getElementById(this.rankId) as HTMLInputElement | null;
		return Math.max(1, parseInt(input?.value ?? '') || 1);
	}
}
