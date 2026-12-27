import { Prose } from '@shattered-wilds/commons';
import {
	CheckFactory,
	Item,
	ItemMode,
	MODE_TYPE_LABELS,
	ModeType,
	ShieldModeOption,
	WeaponModeOption,
} from '@shattered-wilds/d12';
import type { ReactNode } from 'react';

import { RichText } from '../helpers/rich-text-view.js';
import { ActionInputs, findOptionIndex } from './action-inputs.js';
import { type ClickModifiers, SheetActions } from './sheet-actions.js';
import { Clickable, ROLL_HINT } from './sheet-fields.js';
import { INITIAL_EQUIPMENT_SELECTION, useSheet } from './sheet-state.js';

export const EquipmentTab = () => {
	const sheet = useSheet();
	const { items } = sheet.characterSheet.equipment;

	return (
		<>
			<div className='equipment-toolbar'>
				<button type='button' className='equipment-add-btn' onClick={() => SheetActions.editItem(sheet)}>
					<i className='fas fa-plus'></i> Add Item
				</button>
			</div>
			{items.length === 0 && <p className='tab-empty'>No equipment found.</p>}
			<div className='equipment-list'>
				{items.map((item, index) => (
					<EquipmentItem key={index} item={item} index={index} />
				))}
			</div>
		</>
	);
};

const EquipmentItem = ({ item, index }: { item: Item; index: number }) => {
	const { state, updateState } = useSheet();
	const isExpanded = state.expandedItems.has(index);
	const { name, modes, modesSummary } = item;
	const types = new Set(modes.map(mode => MODE_TYPE_LABELS[mode.modeType]));

	const toggle = () => {
		const others = [...state.expandedItems].filter(expanded => expanded !== index);
		updateState({ expandedItems: new Set(isExpanded ? others : [...others, index]) });
	};

	return (
		<div className={`equipment-item ${isExpanded ? 'expanded' : ''}`}>
			<Clickable className='equipment-header' aria-expanded={isExpanded} onClick={toggle}>
				<span className='equipment-name'>
					<strong>{name}</strong>
					{modesSummary && ` - ${modesSummary}`}
				</span>
				<span className='equipment-type'>{[...types].join(' / ') || 'Equipment'}</span>
				<EquipButton item={item} index={index} />
				<i className='fas fa-chevron-down equipment-toggle-icon'></i>
			</Clickable>
			{isExpanded && <ItemDetails item={item} index={index} />}
		</div>
	);
};

const EquipButton = ({ item: { isEquipped, isEquippable }, index }: { item: Item; index: number }) => {
	const sheet = useSheet();
	if (!isEquipped && !isEquippable) return null;

	const toggleEquipped = () => {
		// what is selected are positions in the list of equipped items, which is about to change
		sheet.updateState({ actions: { ...sheet.state.actions, ...INITIAL_EQUIPMENT_SELECTION } });
		void SheetActions.toggleEquipped(sheet, index);
	};

	return (
		<button
			type='button'
			className={`equipment-edit-btn equipment-equip-btn ${isEquipped ? 'active' : ''}`}
			title={isEquipped ? 'Click to unequip' : 'Click to equip'}
			onClick={event => {
				event.stopPropagation(); // or it would also expand the item
				toggleEquipped();
			}}
		>
			{isEquipped ? (
				<>
					<i className='fas fa-check'></i> Equipped
				</>
			) : (
				'Equip'
			)}
		</button>
	);
};

const ItemDetails = ({ item, index }: { item: Item; index: number }) => {
	const sheet = useSheet();
	const { description, modes, traits, isEquipped, isEquippable } = item;
	const equipHint = isEquippable
		? 'Equip this item to use it.'
		: 'Edit this item to give it a slot, so that it can be equipped and used.';

	return (
		<div className='equipment-details'>
			<div className='equipment-details-header'>
				<button type='button' className='equipment-edit-btn' onClick={() => SheetActions.editItem(sheet, index)}>
					<i className='fas fa-pen'></i> Edit Item
				</button>
			</div>
			{description && <RichText className='equipment-description' text={Prose.fromPlayer(description)} />}
			{modes.length > 0 && (
				<div className='equipment-modes'>
					<h4>Modes</h4>
					{!isEquipped && <p className='equipment-description'>{equipHint}</p>}
					{modes.map((mode, modeIndex) => (
						<ModeRow key={modeIndex} item={item} mode={mode} />
					))}
				</div>
			)}
			{traits.length > 0 && (
				<div className='equipment-traits'>
					<strong>Traits:</strong> {traits.join(', ')}
				</div>
			)}
		</div>
	);
};

const ModeRow = ({ item, mode }: { item: Item; mode: ItemMode }) => {
	const sheet = useSheet();
	const { characterSheet, state } = sheet;

	const attackWith = (weapon: WeaponModeOption, modifiers: ClickModifiers) => {
		const weaponIndex = findOptionIndex(characterSheet.equipment.weaponOptions(), weapon);
		return SheetActions.attack(sheet, { weaponIndex }, modifiers);
	};

	switch (mode.modeType) {
		case ModeType.Weapon: {
			const stat = mode.statType.name;
			return (
				<ModeInfo type={mode.type} mode={mode} details={[`Primary: ${stat}`, `Range: ${mode.range.description}`]}>
					<ModeButton
						item={item}
						icon='fa-fist-raised'
						label='Attack'
						onClick={modifiers => attackWith(new WeaponModeOption({ item, mode }), modifiers)}
					/>
				</ModeInfo>
			);
		}
		case ModeType.Armor: {
			const { dexPenalty } = mode;
			const details = dexPenalty.isNotZero ? [`DEX Penalty: ${dexPenalty.description}`] : [];
			return <ModeInfo type={mode.type} mode={mode} details={details} />;
		}
		case ModeType.Shield: {
			const block = (modifiers: ClickModifiers) => {
				const armor = ActionInputs.toValues(state.actions, characterSheet.equipment).selectedArmor;
				const shield = new ShieldModeOption({ item, mode });
				const check = new CheckFactory({ characterSheet }).shield({ armor, shield });
				return SheetActions.roll(sheet, check, modifiers);
			};
			return (
				<ModeInfo type={mode.type} mode={mode} details={[]}>
					<ModeButton item={item} icon='fa-shield-alt' label='Block' onClick={block} />
					<ModeButton
						item={item}
						icon='fa-fist-raised'
						label='Bash'
						onClick={modifiers => attackWith(WeaponModeOption.shieldBash, modifiers)}
					/>
				</ModeInfo>
			);
		}
		case ModeType.Arcane: {
			const costs = mode.costs.map(cost => cost.shortDescription).join(', ');
			return <ModeInfo type={mode.component} mode={mode} details={[costs, mode.category].filter(Boolean)} />;
		}
	}
};

interface ModeInfoProps {
	type: string;
	mode: ItemMode;
	details: string[];
	/** The buttons, if any. */
	children?: ReactNode;
}

const ModeInfo = ({ type, mode, details, children }: ModeInfoProps) => (
	<div className='equipment-mode'>
		<div className='equipment-mode-info'>
			<span className='equipment-mode-type'>{type}</span>
			<span className='equipment-mode-bonus'>{mode.bonus.description}</span>
			{details.map(detail => (
				<span key={detail} className='equipment-mode-detail'>
					{detail}
				</span>
			))}
		</div>
		<div className='equipment-mode-actions'>{children}</div>
	</div>
);

interface ModeButtonProps {
	item: Item;
	icon: string;
	label: string;
	onClick: (modifiers: ClickModifiers) => void;
}

const ModeButton = ({ item, icon, label, onClick }: ModeButtonProps) => (
	<button
		type='button'
		className='equipment-mode-action-btn'
		title={ROLL_HINT}
		disabled={!item.isEquipped}
		onClick={onClick}
	>
		<i className={`fas ${icon}`}></i> {label}
	</button>
);
