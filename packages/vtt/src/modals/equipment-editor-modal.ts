import { getEnumKeys, isEnumValue } from '@shattered-wilds/commons';
import {
	ArcaneComponentMode,
	ArcaneSpellComponentType,
	ArmorMode,
	ArmorType,
	Bonus,
	Distance,
	Equipment,
	Item,
	ItemMode,
	MODE_TYPE_LABELS,
	ModeType,
	PrimaryWeaponType,
	Resource,
	ResourceCost,
	ShieldMode,
	ShieldType,
	SlotType,
	Trait,
	TraitTarget,
	TRAITS,
	WeaponMode,
} from '@shattered-wilds/d12';
import { createHandlebarsApplicationBase, getActorById, showNotification } from '../foundry-shim.js';
import { parseCharacterProps } from '../helpers/character.js';
import { updateActorProps } from '../helpers/resources.js';
import { confirmAction } from './modals.js';

const EQUIPMENT_TRAITS = getEnumKeys(Trait).filter(trait => TRAITS[trait].target === TraitTarget.Equipment);

/** The options for the type of each kind of mode. */
const MODE_SUBTYPES: Record<ModeType, Record<string, string>> = {
	[ModeType.Weapon]: PrimaryWeaponType,
	[ModeType.Armor]: ArmorType,
	[ModeType.Shield]: ShieldType,
	[ModeType.Arcane]: ArcaneSpellComponentType,
};

/** Numbers are kept as typed, as they can be invalid until the form is submitted. */
type ModeFormState =
	| { modeType: ModeType.Weapon; type: PrimaryWeaponType; bonus: string; range: string }
	| { modeType: ModeType.Armor; type: ArmorType; bonus: string; dexPenalty: string }
	| { modeType: ModeType.Shield; type: ShieldType; bonus: string }
	| { modeType: ModeType.Arcane; type: ArcaneSpellComponentType; bonus: string; spCost: string; category: string };

interface EquipmentFormState {
	name: string;
	description: string;
	slot: SlotType;
	traits: Trait[];
	modes: ModeFormState[];
}

interface EquipmentEditorOptions {
	actorId: string;
	/** The item to edit; if absent, a new one is added. */
	itemIndex?: number;
	onUpdate?: () => void;
}

const HandlebarsAppBase = createHandlebarsApplicationBase();

class EquipmentEditorModalImpl extends HandlebarsAppBase {
	#options: EquipmentEditorOptions;
	#state: EquipmentFormState;
	#submitAttempted = false;
	#submissionError: string | undefined;
	#boundRoot: HTMLElement | undefined;

	constructor(options: EquipmentEditorOptions, initialState: EquipmentFormState) {
		super({
			window: {
				title: options.itemIndex === undefined ? 'Add Equipment Item' : 'Edit Equipment Item',
			},
			width: 560,
			height: 'auto',
			resizable: true,
			classes: ['sw-equipment-editor-app'],
		});
		this.#options = options;
		this.#state = initialState;
	}

	static override get DEFAULT_OPTIONS() {
		return {
			id: 'sw-equipment-editor-modal',
			template: 'systems/shattered-wilds/templates/equipment/equipment-editor-modal.html',
		};
	}

	static get PARTS() {
		return {
			content: { template: 'systems/shattered-wilds/templates/equipment/equipment-editor-modal.html' },
		};
	}

	private get isEditing(): boolean {
		return this.#options.itemIndex !== undefined;
	}

	override async _prepareContext(): Promise<Record<string, unknown>> {
		const { name, description, slot, traits, modes } = this.#state;
		return {
			name,
			description,
			slotOptions: toOptions(SlotType, slot),
			traitOptions: EQUIPMENT_TRAITS.map(trait => ({ value: trait, checked: traits.includes(trait) })),
			modes: modes.map((mode, index) => ({
				...mode,
				index,
				label: MODE_TYPE_LABELS[mode.modeType],
				typeOptions: toOptions(MODE_SUBTYPES[mode.modeType], mode.type),
			})),
			modeTypeOptions: getEnumKeys(ModeType).map(value => ({ value, label: MODE_TYPE_LABELS[value] })),
			submitLabel: this.isEditing ? 'Save Item' : 'Add Item',
			canDelete: this.isEditing,
		};
	}

	override async _onRender(): Promise<void> {
		const root = this.element;
		if (!root) return;
		this.bindRootEvents(root);
		this.refreshSubmissionUI();
	}

	/** The root is kept when rendering again, so this must only be done once. */
	private bindRootEvents(root: HTMLElement): void {
		if (this.#boundRoot === root) return;
		root.addEventListener('click', event => this.handleClick(event));
		root.addEventListener('input', event => this.handleInput(event));
		this.#boundRoot = root;
	}

	private handleClick(event: Event): void {
		if (!(event.target instanceof Element)) return;
		const actionElement = event.target.closest<HTMLElement>('[data-action]');
		if (!actionElement) return;

		switch (actionElement.dataset.action) {
			case 'add-mode':
				this.addMode();
				break;
			case 'remove-mode':
				this.removeMode(Number(actionElement.dataset.modeIndex));
				break;
			case 'submit':
				void this.handleSubmit();
				break;
			case 'cancel':
				void this.close();
				break;
			case 'delete':
				void this.handleDelete();
				break;
		}
	}

	private handleInput({ target }: Event): void {
		if (target instanceof HTMLInputElement && target.dataset.trait) {
			this.toggleTrait(target.dataset.trait, target.checked);
			return;
		}
		const isField =
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement;
		if (!isField) return;

		const { field, modeField, modeIndex } = target.dataset;
		if (modeField) {
			const modes = this.#state.modes.map((mode, index) => {
				return index === Number(modeIndex) ? updateMode(mode, modeField, target.value) : mode;
			});
			this.updateState({ modes });
		} else if (field) {
			this.updateField(field, target.value);
		}
	}

	private updateField(field: string, value: string): void {
		switch (field) {
			case 'name':
				this.updateState({ name: value });
				break;
			case 'description':
				this.updateState({ description: value });
				break;
			case 'slot':
				if (isEnumValue(SlotType)(value)) {
					this.updateState({ slot: value });
				}
				break;
		}
	}

	private toggleTrait(trait: string, isChecked: boolean): void {
		if (!isEnumValue(Trait)(trait)) return;
		const otherTraits = this.#state.traits.filter(e => e !== trait);
		this.updateState({ traits: isChecked ? [...otherTraits, trait] : otherTraits });
	}

	private addMode(): void {
		const modeType = this.element?.querySelector<HTMLSelectElement>('[data-role="new-mode-type"]')?.value;
		if (!isEnumValue(ModeType)(modeType)) return;
		this.updateState({ modes: [...this.#state.modes, createDefaultMode(modeType)] });
		void this.render(false);
	}

	private removeMode(index: number): void {
		this.updateState({ modes: this.#state.modes.filter((_, idx) => idx !== index) });
		void this.render(false);
	}

	private updateState(changes: Partial<EquipmentFormState>): void {
		this.#state = { ...this.#state, ...changes };
		this.#submissionError = undefined;
		this.refreshSubmissionUI();
	}

	/** Updates the parts that depend on the state without rendering again, as that would lose the focus while typing. */
	private refreshSubmissionUI(): void {
		const errors = getErrors(this.#state);
		const submitButton = this.element?.querySelector<HTMLButtonElement>('[data-action="submit"]');
		if (submitButton) {
			submitButton.disabled = errors.length > 0;
		}
		this.showMessage('validation-message', this.#submitAttempted ? errors[0] : undefined);
		this.showMessage('submission-error', this.#submissionError);
	}

	private showMessage(role: string, message: string | undefined): void {
		const messageElement = this.element?.querySelector<HTMLElement>(`[data-role="${role}"]`);
		if (!messageElement) return;
		messageElement.textContent = message ?? '';
		messageElement.style.display = message ? 'block' : 'none';
	}

	private async handleSubmit(): Promise<void> {
		if (getErrors(this.#state).length > 0) {
			this.#submitAttempted = true;
			this.refreshSubmissionUI();
			return;
		}

		await this.updateItems({
			update: items => {
				const item = toItem(this.#state);
				return this.isEditing
					? items.map((current, index) => (index === this.#options.itemIndex ? item : current))
					: [...items, item];
			},
			success: this.isEditing ? 'Equipment item updated' : 'Equipment item added',
			failure: 'Failed to save equipment item.',
		});
	}

	private async handleDelete(): Promise<void> {
		const confirmed = await confirmAction({
			title: 'Delete Equipment Item',
			message: 'Remove this equipment item from the character?',
		});
		if (!confirmed) return;

		await this.updateItems({
			update: items => items.filter((_, index) => index !== this.#options.itemIndex),
			success: 'Equipment item deleted',
			failure: 'Failed to delete equipment item.',
		});
	}

	/** Saves the result of `update` to the actor and closes the modal, or shows the failure on it. */
	private async updateItems({
		update,
		success,
		failure,
	}: {
		update: (items: Item[]) => Item[];
		success: string;
		failure: string;
	}): Promise<void> {
		const { actorId, itemIndex, onUpdate } = this.#options;
		try {
			const actor = getActorById(actorId);
			if (!actor) {
				throw new Error('Actor not found');
			}
			const props = parseCharacterProps(actor);
			const { items } = Equipment.from(props.equipment);
			if (itemIndex !== undefined && !items[itemIndex]) {
				throw new Error('Equipment item index out of bounds');
			}
			await updateActorProps(actor, { ...props, equipment: new Equipment(update(items)).toProp() });
			showNotification('info', success);
			onUpdate?.();
			await this.close();
		} catch (error) {
			console.error(failure, error);
			this.#submissionError = failure;
			this.refreshSubmissionUI();
		}
	}
}

export const EquipmentEditorModal = {
	open: async (options: EquipmentEditorOptions): Promise<void> => {
		const actor = getActorById(options.actorId);
		if (!actor) {
			showNotification('error', 'Actor not found');
			return;
		}

		if (options.itemIndex === undefined) {
			await new EquipmentEditorModalImpl(options, createDefaultState()).render(true);
			return;
		}

		let equipment: Equipment;
		try {
			equipment = Equipment.from(parseCharacterProps(actor).equipment);
		} catch (error) {
			console.error('Failed to load equipment data:', error);
			showNotification('error', 'Unable to load equipment for this actor.');
			return;
		}

		const item = equipment.items[options.itemIndex];
		if (!item) {
			showNotification('warn', 'Selected equipment entry no longer exists.');
			return;
		}
		await new EquipmentEditorModalImpl(options, toFormState(item)).render(true);
	},
};

const toOptions = (values: Record<string, string>, current: string) => {
	return getEnumKeys(values).map(value => ({ value, selected: value === current }));
};

const createDefaultState = (): EquipmentFormState => ({
	name: '',
	description: '',
	slot: SlotType.None,
	traits: [],
	modes: [createDefaultMode(ModeType.Weapon)],
});

const createDefaultMode = (modeType: ModeType): ModeFormState => {
	switch (modeType) {
		case ModeType.Weapon:
			return { modeType, type: PrimaryWeaponType.LightMelee, bonus: '0', range: '1' };
		case ModeType.Armor:
			return { modeType, type: ArmorType.LightArmor, bonus: '0', dexPenalty: '0' };
		case ModeType.Shield:
			return { modeType, type: ShieldType.SmallShield, bonus: '0' };
		case ModeType.Arcane:
			return { modeType, type: ArcaneSpellComponentType.Focal, bonus: '0', spCost: '0', category: '' };
	}
};

const toFormState = ({ name, description, slot, traits, modes }: Item): EquipmentFormState => ({
	name,
	description,
	slot,
	traits,
	modes: modes.map(toModeFormState),
});

const toModeFormState = (mode: ItemMode): ModeFormState => {
	const bonus = `${mode.bonus.value}`;
	if (mode instanceof WeaponMode) {
		return { modeType: ModeType.Weapon, type: mode.type, bonus, range: `${mode.range.value}` };
	}
	if (mode instanceof ArmorMode) {
		return { modeType: ModeType.Armor, type: mode.type, bonus, dexPenalty: `${mode.dexPenalty.value}` };
	}
	if (mode instanceof ShieldMode) {
		return { modeType: ModeType.Shield, type: mode.type, bonus };
	}
	if (mode instanceof ArcaneComponentMode) {
		const spCost = mode.costs.find(cost => cost.resource === Resource.SpiritPoint)?.amount ?? 0;
		return {
			modeType: ModeType.Arcane,
			type: mode.component,
			bonus,
			spCost: `${spCost}`,
			category: mode.category,
		};
	}
	throw new Error(`Unknown item mode: ${mode.modeType}`);
};

const updateMode = (mode: ModeFormState, field: string, value: string): ModeFormState => {
	if (field === 'bonus') {
		return { ...mode, bonus: value };
	}
	if (field === 'type') {
		return updateModeSubtype(mode, value);
	}
	switch (mode.modeType) {
		case ModeType.Weapon:
			return field === 'range' ? { ...mode, range: value } : mode;
		case ModeType.Armor:
			return field === 'dexPenalty' ? { ...mode, dexPenalty: value } : mode;
		case ModeType.Shield:
			return mode;
		case ModeType.Arcane:
			if (field === 'spCost') {
				return { ...mode, spCost: value };
			}
			return field === 'category' ? { ...mode, category: value } : mode;
	}
};

const updateModeSubtype = (mode: ModeFormState, type: string): ModeFormState => {
	switch (mode.modeType) {
		case ModeType.Weapon:
			return isEnumValue(PrimaryWeaponType)(type) ? { ...mode, type } : mode;
		case ModeType.Armor:
			return isEnumValue(ArmorType)(type) ? { ...mode, type } : mode;
		case ModeType.Shield:
			return isEnumValue(ShieldType)(type) ? { ...mode, type } : mode;
		case ModeType.Arcane:
			return isEnumValue(ArcaneSpellComponentType)(type) ? { ...mode, type } : mode;
	}
};

const parseNumber = (value: string): number => Number.parseInt(value, 10);
const isNumber = (value: string): boolean => !Number.isNaN(parseNumber(value));

const getErrors = ({ name, modes }: EquipmentFormState): string[] => {
	return [
		...(name.trim() ? [] : ['Name is required.']),
		...modes.flatMap((mode, index) => {
			return getModeErrors(mode).map(error => `${MODE_TYPE_LABELS[mode.modeType]} mode ${index + 1} ${error}`);
		}),
	];
};

const getModeErrors = (mode: ModeFormState): string[] => {
	const bonusErrors = isNumber(mode.bonus) ? [] : ['bonus must be a number.'];
	const otherError = getSpecificModeError(mode);
	return otherError ? [...bonusErrors, otherError] : bonusErrors;
};

const getSpecificModeError = (mode: ModeFormState): string | undefined => {
	switch (mode.modeType) {
		case ModeType.Weapon: {
			// melee weapons can leave the range empty
			const isValid = !mode.range.trim() || parseNumber(mode.range) >= 1;
			return isValid ? undefined : 'needs a range of 1 or greater.';
		}
		case ModeType.Armor:
			return isNumber(mode.dexPenalty) ? undefined : 'DEX penalty must be a number.';
		case ModeType.Shield:
			return undefined;
		case ModeType.Arcane:
			return parseNumber(mode.spCost) >= 0 ? undefined : 'SP cost must be zero or a positive number.';
	}
};

const toItem = ({ name, description, slot, traits, modes }: EquipmentFormState): Item => {
	return new Item({ name: name.trim(), description: description.trim(), slot, traits, modes: modes.map(toItemMode) });
};

const toItemMode = (mode: ModeFormState): ItemMode => {
	const bonus = Bonus.of(parseNumber(mode.bonus));
	switch (mode.modeType) {
		case ModeType.Weapon: {
			const range = mode.range.trim() ? Distance.of(parseNumber(mode.range)) : undefined;
			return new WeaponMode({ type: mode.type, bonus, range });
		}
		case ModeType.Armor:
			return new ArmorMode({ type: mode.type, bonus, dexPenalty: Bonus.of(parseNumber(mode.dexPenalty)) });
		case ModeType.Shield:
			return new ShieldMode({ type: mode.type, bonus, costs: [] });
		case ModeType.Arcane: {
			const amount = parseNumber(mode.spCost);
			return new ArcaneComponentMode({
				component: mode.type,
				category: mode.category.trim() || mode.type,
				bonus,
				costs: amount > 0 ? [new ResourceCost({ resource: Resource.SpiritPoint, amount })] : [],
			});
		}
	}
};
