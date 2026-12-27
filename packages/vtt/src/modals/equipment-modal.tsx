import { getEnumKeys } from '@shattered-wilds/commons';
import {
	ArcaneSpellComponentType,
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
} from '@shattered-wilds/d12';
import { useId, useState } from 'react';

import { ActorLike, ApplicationV2Instance, showNotification } from '../foundry-shim.js';
import { parseCharacterProps } from '../helpers/character.js';
import { updateActorProps } from '../helpers/resources.js';
import { NumberField, Select, SelectField, TextAreaField, TextField } from './form-fields.js';
import { ModalForm } from './modal-form.js';
import { confirmAction } from './modals.js';
import { ReactModal } from './react-modal.js';

interface EquipmentModalOptions {
	parent: ApplicationV2Instance;
	actor: ActorLike;
	/** The item to edit; if absent, a new one is added. */
	itemIndex: number | undefined;
}

export const openEquipmentModal = async ({ parent, actor, itemIndex }: EquipmentModalOptions): Promise<void> => {
	const isEditing = itemIndex !== undefined;
	const item = isEditing ? getItems(actor)[itemIndex] : createNewItem();
	if (!item) {
		return showNotification('warn', 'Selected equipment entry no longer exists.');
	}

	const save = async (item: Item): Promise<boolean> => {
		return updateItems(actor, {
			itemIndex,
			update: items => items.toSpliced(itemIndex ?? items.length, 1, item),
			success: isEditing ? 'Equipment item updated' : 'Equipment item added',
			failure: 'Failed to save equipment item.',
		});
	};

	const confirmAndRemove = async (modal: ApplicationV2Instance): Promise<boolean> => {
		const confirmed = await confirmAction({
			parent: modal,
			title: 'Delete Equipment Item',
			message: 'Remove this equipment item from the character?',
		});
		if (!confirmed) return false;

		return updateItems(actor, {
			itemIndex,
			update: items => items.filter((_, index) => index !== itemIndex),
			success: 'Equipment item deleted',
			failure: 'Failed to delete equipment item.',
		});
	};

	await ReactModal.open({
		id: 'sw-equipment-modal',
		parent,
		title: isEditing ? 'Edit Equipment Item' : 'Add Equipment Item',
		width: 560,
		render: (close, modal) => {
			const closeIfDone = async (result: Promise<boolean>) => {
				if (await result) close();
			};
			return (
				<ItemForm
					initialItem={item}
					submitLabel={isEditing ? 'Save Item' : 'Add Item'}
					onSubmit={item => void closeIfDone(save(item))}
					onDelete={isEditing ? () => void closeIfDone(confirmAndRemove(modal)) : undefined}
					onCancel={close}
				/>
			);
		},
	});
};

const getItems = (actor: ActorLike): Item[] => Equipment.from(parseCharacterProps(actor).equipment).items;

const createNewItem = (): Item => {
	return new Item({ name: '', slot: SlotType.None, modes: [createDefaultItemMode(ModeType.Weapon)] });
};

interface ItemsUpdate {
	/** The item that must still exist, if any. */
	itemIndex: number | undefined;
	update: (items: Item[]) => Item[];
	success: string;
	failure: string;
}

/** Saves the result of `update` to the actor, and returns whether it worked. */
const updateItems = async (
	actor: ActorLike,
	{ itemIndex, update, success, failure }: ItemsUpdate,
): Promise<boolean> => {
	try {
		const items = getItems(actor);
		if (itemIndex !== undefined && !items[itemIndex]) {
			throw new Error('Equipment item index out of bounds');
		}
		const equipment = new Equipment(update(items)).toProp();
		await updateActorProps(actor, { ...parseCharacterProps(actor), equipment });
		showNotification('info', success);
		return true;
	} catch (error) {
		console.error(failure, error);
		showNotification('error', failure);
		return false;
	}
};

interface ItemFormProps {
	initialItem: Item;
	submitLabel: string;
	onSubmit: (item: Item) => void;
	onDelete: (() => void) | undefined;
	onCancel: () => void;
}

const ItemForm = ({ initialItem, submitLabel, onSubmit, onDelete, onCancel }: ItemFormProps) => {
	const [item, setItem] = useState(initialItem);
	const { name, description, slot, traits, modes } = item;

	const updateItem = (changes: Parameters<Item['copyWith']>[0]) => setItem(current => current.copyWith(changes));
	const submit = () => onSubmit(item.copyWith({ name: name.trim(), description: description.trim() }));

	const deleteButton = onDelete && (
		<button type='button' className='sw-button sw-button--danger' onClick={onDelete}>
			<i className='fas fa-trash'></i> Delete
		</button>
	);

	return (
		<ModalForm submitLabel={submitLabel} onSubmit={submit} onCancel={onCancel} extraButtons={deleteButton}>
			<TextField
				label='Name'
				value={name}
				autoComplete='off'
				required
				pattern='.*\S.*'
				title='The name cannot be blank'
				onChange={name => updateItem({ name })}
			/>
			<TextAreaField label='Description' value={description} onChange={description => updateItem({ description })} />
			<SelectField label='Slot' value={slot} options={getEnumKeys(SlotType)} onChange={slot => updateItem({ slot })} />
			<TraitsField traits={traits} onChange={traits => updateItem({ traits })} />
			<ModesPanel modes={modes} onChange={modes => updateItem({ modes })} />
		</ModalForm>
	);
};

const TraitsField = ({ traits, onChange }: { traits: Trait[]; onChange: (traits: Trait[]) => void }) => {
	const labelId = useId();
	const toggle = (trait: Trait) => {
		onChange(traits.includes(trait) ? traits.filter(e => e !== trait) : [...traits, trait]);
	};

	return (
		<div className='sw-form-field' role='group' aria-labelledby={labelId}>
			<span id={labelId} className='sw-form-field__label'>
				Traits
			</span>
			<div className='sw-checkbox-list'>
				{EQUIPMENT_TRAITS.map(trait => (
					<label key={trait} className='sw-checkbox-chip'>
						<input type='checkbox' checked={traits.includes(trait)} onChange={() => toggle(trait)} />
						<span>{trait}</span>
					</label>
				))}
			</div>
		</div>
	);
};

const ModesPanel = ({ modes, onChange }: { modes: ItemMode[]; onChange: (modes: ItemMode[]) => void }) => {
	const [newModeType, setNewModeType] = useState(ModeType.Weapon);

	return (
		<div className='sw-panel'>
			<div className='sw-panel__header'>
				<h3 className='sw-panel__title'>Item Modes</h3>
				<Select
					aria-label='Type of the new mode'
					value={newModeType}
					options={getEnumKeys(ModeType)}
					describe={type => MODE_TYPE_LABELS[type]}
					onChange={setNewModeType}
				/>
				<button
					type='button'
					className='sw-button'
					onClick={() => onChange([...modes, createDefaultItemMode(newModeType)])}
				>
					<i className='fas fa-plus'></i> Add Mode
				</button>
			</div>
			<div className='sw-panel__body'>
				{modes.length === 0 && <p>No modes added. Add a mode to define item capabilities.</p>}
				{modes.map((mode, index) => (
					<ModeFields
						key={`${modes.length}-${index}`} // adding or removing modes resets the inputs, as indexes may shift
						mode={mode}
						onChange={mode => onChange(modes.with(index, mode))}
						onRemove={() => onChange(modes.toSpliced(index, 1))}
					/>
				))}
			</div>
		</div>
	);
};

interface ModeProps {
	mode: ItemMode;
	onChange: (mode: ItemMode) => void;
}

const ModeFields = ({ mode, onChange, onRemove }: ModeProps & { onRemove: () => void }) => {
	const label = MODE_TYPE_LABELS[mode.modeType];
	return (
		<div>
			<div className='sw-panel__header'>
				<span>{label}</span>
				<button
					type='button'
					className='sw-button sw-button--icon sw-button--danger'
					aria-label={`Remove ${label} mode`}
					onClick={onRemove}
				>
					<i className='fas fa-trash'></i>
				</button>
			</div>
			<div className='sw-form-grid sw-form-grid--cols-auto'>
				<ModeTypeField mode={mode} onChange={onChange} />
				<NumberField
					label='Bonus'
					value={mode.bonus.value}
					onChange={bonus => onChange(mode.copyWith({ bonus: Bonus.of(bonus) }))}
				/>
				<SpecificModeFields mode={mode} onChange={onChange} />
			</div>
		</div>
	);
};

const ModeTypeField = ({ mode, onChange }: ModeProps) => {
	switch (mode.modeType) {
		case ModeType.Weapon:
			return (
				<SelectField
					label='Type'
					value={mode.type}
					options={getEnumKeys(PrimaryWeaponType)}
					onChange={type => onChange(mode.copyWith({ type }))}
				/>
			);
		case ModeType.Armor:
			return (
				<SelectField
					label='Type'
					value={mode.type}
					options={getEnumKeys(ArmorType)}
					onChange={type => onChange(mode.copyWith({ type }))}
				/>
			);
		case ModeType.Shield:
			return (
				<SelectField
					label='Type'
					value={mode.type}
					options={getEnumKeys(ShieldType)}
					onChange={type => onChange(mode.copyWith({ type }))}
				/>
			);
		case ModeType.Arcane:
			return (
				<SelectField
					label='Type'
					value={mode.component}
					options={getEnumKeys(ArcaneSpellComponentType)}
					onChange={component => onChange(mode.copyWith({ component }))}
				/>
			);
	}
};

const SpecificModeFields = ({ mode, onChange }: ModeProps) => {
	switch (mode.modeType) {
		case ModeType.Weapon:
			return (
				<NumberField
					label='Range (Hexes)'
					min={1}
					value={mode.range.value}
					onChange={range => onChange(mode.copyWith({ range: Distance.of(range) }))}
				/>
			);
		case ModeType.Armor:
			return (
				<NumberField
					label='DEX Penalty'
					value={mode.dexPenalty.value}
					onChange={dexPenalty => onChange(mode.copyWith({ dexPenalty: Bonus.of(dexPenalty) }))}
				/>
			);
		case ModeType.Shield:
			return null;
		case ModeType.Arcane:
			return (
				<>
					<NumberField
						label='SP Cost'
						min={0}
						value={mode.spCost}
						onChange={spCost => onChange(mode.withSpCost(spCost))}
					/>
					<TextField
						label='Category'
						placeholder='Optional description'
						value={mode.category}
						onChange={category => onChange(mode.copyWith({ category }))}
					/>
				</>
			);
	}
};
