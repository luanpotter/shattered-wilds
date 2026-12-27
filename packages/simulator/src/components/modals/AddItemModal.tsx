import { getEnumKeys, Prose } from '@shattered-wilds/commons';
import {
	ArcaneSpellComponentType,
	ArmorType,
	BASIC_EQUIPMENT,
	BasicEquipmentType,
	Bonus,
	CharacterSheet,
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
	WEAPON_MODE_TRAITS,
} from '@shattered-wilds/d12';
import React, { useState } from 'react';

import { useStore } from '../../store';
import { Button } from '../shared/Button';
import { LabeledCheckbox } from '../shared/LabeledCheckbox';
import LabeledDropdown from '../shared/LabeledDropdown';
import LabeledInput from '../shared/LabeledInput';
import LabeledTextArea from '../shared/LabeledTextArea';
import { RichText } from '../shared/RichText';

interface AddItemModalProps {
	characterId: string;
	itemIndex: number | undefined;
	onClose: () => void;
}

export const AddItemModal: React.FC<AddItemModalProps> = props => {
	const editMode = useStore(state => state.editMode);

	// Toggling edit mode recreates the form of an existing item, discarding any unsaved changes
	const key = typeof props.itemIndex === 'number' ? `existing-${editMode}` : 'new';
	return <ItemForm key={key} {...props} />;
};

const ItemForm: React.FC<AddItemModalProps> = ({ characterId, itemIndex, onClose }) => {
	const characters = useStore(state => state.characters);
	const updateCharacterProp = useStore(state => state.updateCharacterProp);
	const editMode = useStore(state => state.editMode);

	const character = characters.find(c => c.id === characterId);
	const equipment = character ? CharacterSheet.from(character.props).equipment : new Equipment();

	const [item, setItem] = useState<Item>(() => {
		const existing = itemIndex === undefined ? undefined : equipment.items[itemIndex];
		return existing ?? new Item({ name: '', slot: SlotType.None });
	});
	const [template, setTemplate] = useState<BasicEquipmentType | null>(null);
	const [newModeType, setNewModeType] = useState<ModeType>(ModeType.Weapon);

	const updateItem = (changes: Parameters<Item['copyWith']>[0]) => {
		setItem(current => current.copyWith(changes));
	};

	const handleTemplateChange = (newTemplate: BasicEquipmentType) => {
		const { name, slot, traits, modes } = BASIC_EQUIPMENT[newTemplate].generator();
		setTemplate(newTemplate);
		updateItem({ name, slot, traits, modes });
	};

	const handleConfirm = () => {
		if (character) {
			// replaces the existing item, or adds a new one at the end
			const index = itemIndex ?? equipment.items.length;
			const newItem = item.copyWith({ name: item.name.trim(), description: item.description.trim() });
			const items = equipment.items.toSpliced(index, 1, newItem);
			updateCharacterProp(character, 'equipment', new Equipment(items).toProp());
		}
		onClose();
	};

	return (
		<div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
			<div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
				{itemIndex === undefined && (
					<LabeledDropdown
						label='Template (optional)'
						value={template}
						options={getEnumKeys(BasicEquipmentType)}
						placeholder='Start from scratch'
						onChange={handleTemplateChange}
					/>
				)}
				<LabeledDropdown
					label='Slot'
					value={item.slot}
					options={getEnumKeys(SlotType)}
					onChange={slot => updateItem({ slot })}
					disabled={!editMode}
				/>
			</div>

			<LabeledInput label='Name' value={item.name} onChange={name => updateItem({ name })} disabled={!editMode} />

			{editMode && (
				<LabeledTextArea
					label='Description'
					value={item.description}
					onBlur={description => updateItem({ description })}
				/>
			)}
			{!editMode && item.description && <RichText>{Prose.fromPlayer(item.description)}</RichText>}

			<div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
				<span style={{ fontWeight: 'bold', marginRight: '4px' }}>Traits:</span>
				<TraitCheckboxes
					options={EQUIPMENT_TRAITS}
					selected={item.traits}
					disabled={!editMode}
					onChange={traits => updateItem({ traits })}
				/>
			</div>

			<div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
				<span style={{ fontWeight: 'bold' }}>Modes:</span>
				{item.modes.map((mode, index) => (
					<div key={index} style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
						<ModeInputs
							mode={mode}
							disabled={!editMode}
							onChange={newMode => updateItem({ modes: item.modes.with(index, newMode) })}
						/>
						{editMode && (
							<Button
								variant='inline'
								title='Remove'
								onClick={() => updateItem({ modes: item.modes.toSpliced(index, 1) })}
							/>
						)}
					</div>
				))}
				{editMode && (
					<div style={{ display: 'flex', gap: '6px', alignItems: 'center', justifyContent: 'center' }}>
						<LabeledDropdown
							variant='inline'
							label='Add'
							value={newModeType}
							options={getEnumKeys(ModeType)}
							describe={type => MODE_TYPE_LABELS[type]}
							onChange={setNewModeType}
						/>
						<Button
							variant='inline'
							title='Add Mode'
							onClick={() => updateItem({ modes: [...item.modes, createDefaultItemMode(newModeType)] })}
						/>
					</div>
				)}
			</div>

			<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
				{editMode ? (
					<>
						<Button onClick={onClose} title='Cancel' />
						<Button onClick={handleConfirm} title='Confirm' disabled={!item.name.trim()} />
					</>
				) : (
					<Button onClick={onClose} title='Close' />
				)}
			</div>
		</div>
	);
};

interface ModeInputsProps {
	mode: ItemMode;
	disabled: boolean;
	onChange: (mode: ItemMode) => void;
}

const ModeInputs: React.FC<ModeInputsProps> = props => {
	const { mode, disabled, onChange } = props;
	return (
		<>
			<ModeTypeDropdown {...props} />
			<NumberInput
				label='Bonus'
				value={mode.bonus.value}
				disabled={disabled}
				onChange={bonus => onChange(mode.copyWith({ bonus: Bonus.of(bonus) }))}
			/>
			<SpecificModeInputs {...props} />
		</>
	);
};

const ModeTypeDropdown: React.FC<ModeInputsProps> = ({ mode, disabled, onChange }) => {
	switch (mode.modeType) {
		case ModeType.Weapon:
			return (
				<LabeledDropdown
					variant='inline'
					label='Weapon'
					value={mode.type}
					options={getEnumKeys(PrimaryWeaponType)}
					disabled={disabled}
					onChange={type => onChange(mode.copyWith({ type }))}
				/>
			);
		case ModeType.Armor:
			return (
				<LabeledDropdown
					variant='inline'
					label='Armor'
					value={mode.type}
					options={getEnumKeys(ArmorType)}
					disabled={disabled}
					onChange={type => onChange(mode.copyWith({ type }))}
				/>
			);
		case ModeType.Shield:
			return (
				<LabeledDropdown
					variant='inline'
					label='Shield'
					value={mode.type}
					options={getEnumKeys(ShieldType)}
					disabled={disabled}
					onChange={type => onChange(mode.copyWith({ type }))}
				/>
			);
		case ModeType.Arcane:
			return (
				<LabeledDropdown
					variant='inline'
					label='Arcane'
					value={mode.component}
					options={getEnumKeys(ArcaneSpellComponentType)}
					disabled={disabled}
					onChange={component => onChange(mode.copyWith({ component }))}
				/>
			);
	}
};

const SpecificModeInputs: React.FC<ModeInputsProps> = ({ mode, disabled, onChange }) => {
	switch (mode.modeType) {
		case ModeType.Weapon:
			return (
				<>
					<NumberInput
						label='Range'
						value={mode.range.value}
						min={1}
						disabled={disabled}
						onChange={range => onChange(mode.copyWith({ range: Distance.of(range) }))}
					/>
					<TraitCheckboxes
						options={WEAPON_MODE_TRAITS}
						selected={mode.traits}
						disabled={disabled}
						onChange={traits => onChange(mode.copyWith({ traits }))}
					/>
				</>
			);
		case ModeType.Armor:
			return (
				<NumberInput
					label='DEX Penalty'
					value={mode.dexPenalty.value}
					disabled={disabled}
					onChange={dexPenalty => onChange(mode.copyWith({ dexPenalty: Bonus.of(dexPenalty) }))}
				/>
			);
		case ModeType.Shield:
			return null;
		case ModeType.Arcane:
			return (
				<>
					<NumberInput
						label='SP Cost'
						value={mode.spCost}
						min={0}
						disabled={disabled}
						onChange={spCost => onChange(mode.withSpCost(spCost))}
					/>
					<LabeledInput
						variant='inline'
						label='Category'
						value={mode.category}
						disabled={disabled}
						onBlur={category => onChange(mode.copyWith({ category }))}
					/>
				</>
			);
	}
};

const TraitCheckboxes: React.FC<{
	options: Trait[];
	selected: Trait[];
	disabled: boolean;
	onChange: (selected: Trait[]) => void;
}> = ({ options, selected, disabled, onChange }) => {
	const toggle = (trait: Trait) => {
		onChange(selected.includes(trait) ? selected.filter(e => e !== trait) : [...selected, trait]);
	};
	return options.map(trait => (
		<LabeledCheckbox
			key={trait}
			label={trait}
			checked={selected.includes(trait)}
			disabled={disabled}
			onChange={() => toggle(trait)}
		/>
	));
};

/** Goes back to the previous value if what is typed is not valid. */
const NumberInput: React.FC<{
	label: string;
	value: number;
	min?: number;
	disabled: boolean;
	onChange: (value: number) => void;
}> = ({ label, value, min = -Infinity, disabled, onChange }) => {
	const handleBlur = (text: string) => {
		const newValue = parseInt(text, 10);
		if (newValue >= min) {
			onChange(newValue);
		}
	};
	return <LabeledInput variant='inline' label={label} value={`${value}`} disabled={disabled} onBlur={handleBlur} />;
};
