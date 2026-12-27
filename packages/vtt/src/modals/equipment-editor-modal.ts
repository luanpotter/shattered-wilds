import { getEnumKeys, isEnumValue } from '@shattered-wilds/commons';
import {
	ArcaneComponentMode,
	ArcaneSpellComponentType,
	ArmorMode,
	ArmorType,
	Bonus,
	createDefaultItemMode,
	Distance,
	Equipment,
	EQUIPMENT_TRAITS,
	Item,
	ItemMode,
	MODE_TYPE_LABELS,
	ModeType,
	PrimaryWeaponType,
	ShieldType,
	SlotType,
	Trait,
	WeaponMode,
} from '@shattered-wilds/d12';
import { createHandlebarsApplicationBase, getActorById, showNotification } from '../foundry-shim.js';
import { parseCharacterProps } from '../helpers/character.js';
import { updateActorProps } from '../helpers/resources.js';
import { confirmAction } from './modals.js';

interface EquipmentEditorOptions {
	actorId: string;
	/** The item to edit; if absent, a new one is added. */
	itemIndex?: number;
	onUpdate?: () => void;
}

const HandlebarsAppBase = createHandlebarsApplicationBase();

class EquipmentEditorModalImpl extends HandlebarsAppBase {
	#options: EquipmentEditorOptions;
	#item: Item;
	#boundRoot: HTMLElement | undefined;

	constructor(options: EquipmentEditorOptions, item: Item) {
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
		this.#item = item;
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
		const { name, description, slot, traits, modes } = this.#item;
		return {
			name,
			description,
			slotOptions: toOptions(SlotType, slot),
			traitOptions: EQUIPMENT_TRAITS.map(trait => ({ value: trait, checked: traits.includes(trait) })),
			modes: modes.map((mode, index) => ({
				index,
				modeType: mode.modeType,
				label: MODE_TYPE_LABELS[mode.modeType],
				bonus: mode.bonus.value,
				...getModeFields(mode),
			})),
			modeTypeOptions: getEnumKeys(ModeType).map(value => ({ value, label: MODE_TYPE_LABELS[value] })),
			submitLabel: this.isEditing ? 'Save Item' : 'Add Item',
			canDelete: this.isEditing,
		};
	}

	/** The root is kept when rendering again, so events must only be bound once. */
	override async _onRender(): Promise<void> {
		const root = this.element;
		if (!root || this.#boundRoot === root) return;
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
		// numbers that are still being typed are not applied, and prevent the item from being saved
		if (target instanceof HTMLInputElement && target.type === 'number' && !target.validity.valid) return;

		const isField =
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement;
		if (!isField) return;

		const { field, modeField, modeIndex } = target.dataset;
		if (modeField) {
			const modes = this.#item.modes.map((mode, index) => {
				return index === Number(modeIndex) ? updateMode(mode, modeField, target.value) : mode;
			});
			this.#item = this.#item.copyWith({ modes });
		} else if (field) {
			this.#item = updateField(this.#item, field, target.value);
		}
	}

	private toggleTrait(trait: string, isChecked: boolean): void {
		if (!isEnumValue(Trait)(trait)) return;
		const otherTraits = this.#item.traits.filter(e => e !== trait);
		this.#item = this.#item.copyWith({ traits: isChecked ? [...otherTraits, trait] : otherTraits });
	}

	private addMode(): void {
		const modeType = this.element?.querySelector<HTMLSelectElement>('[data-role="new-mode-type"]')?.value;
		if (!isEnumValue(ModeType)(modeType)) return;
		this.#item = this.#item.copyWith({ modes: [...this.#item.modes, createDefaultItemMode(modeType)] });
		void this.render(false);
	}

	private removeMode(index: number): void {
		this.#item = this.#item.copyWith({ modes: this.#item.modes.toSpliced(index, 1) });
		void this.render(false);
	}

	private async handleSubmit(): Promise<void> {
		// shows what is wrong next to the first invalid input
		const inputs = [...(this.element?.querySelectorAll('input') ?? [])];
		if (!inputs.every(input => input.reportValidity())) return;

		const { name, description } = this.#item;
		const item = this.#item.copyWith({ name: name.trim(), description: description.trim() });
		await this.updateItems({
			update: items => items.toSpliced(this.#options.itemIndex ?? items.length, 1, item),
			success: this.isEditing ? 'Equipment item updated' : 'Equipment item added',
			failure: 'Failed to save equipment item.',
		});
	}

	private async handleDelete(): Promise<void> {
		const confirmed = await confirmAction({
			parent: this,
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

	/** Saves the result of `update` to the actor and closes the modal, which stays open if it fails. */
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
			showNotification('error', failure);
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
			const modes = [createDefaultItemMode(ModeType.Weapon)];
			const item = new Item({ name: '', slot: SlotType.None, modes });
			await new EquipmentEditorModalImpl(options, item).render(true);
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
		await new EquipmentEditorModalImpl(options, item).render(true);
	},
};

const toOptions = (values: Record<string, string>, current: string) => {
	return getEnumKeys(values).map(value => ({ value, selected: value === current }));
};

/** The inputs that depend on the type of the mode. */
const getModeFields = (mode: ItemMode): Record<string, unknown> => {
	switch (mode.modeType) {
		case ModeType.Weapon:
			return { typeOptions: toOptions(PrimaryWeaponType, mode.type), range: mode.range.value };
		case ModeType.Armor:
			return { typeOptions: toOptions(ArmorType, mode.type), dexPenalty: mode.dexPenalty.value };
		case ModeType.Shield:
			return { typeOptions: toOptions(ShieldType, mode.type) };
		case ModeType.Arcane:
			return {
				typeOptions: toOptions(ArcaneSpellComponentType, mode.component),
				spCost: mode.spCost,
				category: mode.category,
			};
	}
};

const updateField = (item: Item, field: string, value: string): Item => {
	switch (field) {
		case 'name':
			return item.copyWith({ name: value });
		case 'description':
			return item.copyWith({ description: value });
		case 'slot':
			return isEnumValue(SlotType)(value) ? item.copyWith({ slot: value }) : item;
		default:
			return item;
	}
};

const updateMode = (mode: ItemMode, field: string, value: string): ItemMode => {
	switch (field) {
		case 'type':
			return updateModeType(mode, value);
		case 'bonus':
			return mode.copyWith({ bonus: Bonus.of(Number(value)) });
		case 'range':
			return mode instanceof WeaponMode ? mode.copyWith({ range: Distance.of(Number(value)) }) : mode;
		case 'dexPenalty':
			return mode instanceof ArmorMode ? mode.copyWith({ dexPenalty: Bonus.of(Number(value)) }) : mode;
		case 'spCost':
			return mode instanceof ArcaneComponentMode ? mode.withSpCost(Number(value)) : mode;
		case 'category':
			return mode instanceof ArcaneComponentMode ? mode.copyWith({ category: value }) : mode;
		default:
			return mode;
	}
};

const updateModeType = (mode: ItemMode, type: string): ItemMode => {
	switch (mode.modeType) {
		case ModeType.Weapon:
			return isEnumValue(PrimaryWeaponType)(type) ? mode.copyWith({ type }) : mode;
		case ModeType.Armor:
			return isEnumValue(ArmorType)(type) ? mode.copyWith({ type }) : mode;
		case ModeType.Shield:
			return isEnumValue(ShieldType)(type) ? mode.copyWith({ type }) : mode;
		case ModeType.Arcane:
			return isEnumValue(ArcaneSpellComponentType)(type) ? mode.copyWith({ component: type }) : mode;
	}
};
