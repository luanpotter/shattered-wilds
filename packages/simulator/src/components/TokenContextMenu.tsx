import { Action, CharacterSheet } from '@shattered-wilds/d12';
import React, { useEffect, useRef, useState } from 'react';
import { FaBolt, FaFistRaised, FaRuler, FaUser, FaWalking } from 'react-icons/fa';

import { getBasicAttacksFor } from '../types/grid-actions';
import { Character } from '../types/ui';
import { semanticClick } from '../utils';

import { GridActionSelectionData, GridActionTool } from './hex/GridActions';

interface TokenContextMenuProps {
	character: Character;
	position: { x: number; y: number };
	onClose: () => void;
	onAction: (character: Character, action: GridActionSelectionData | undefined) => void;
}

export const TokenContextMenu: React.FC<TokenContextMenuProps> = ({ character, position, onClose, onAction }) => {
	const sheet = CharacterSheet.from(character.props);
	const basicAttacks = getBasicAttacksFor(sheet);
	const menuRef = useRef<HTMLDivElement>(null);
	const [adjustedPosition, setAdjustedPosition] = useState(position);

	// Adjust position if menu would overflow the viewport
	useEffect(() => {
		if (menuRef.current) {
			const menuRect = menuRef.current.getBoundingClientRect();
			const viewportHeight = window.innerHeight;
			const viewportWidth = window.innerWidth;
			const padding = 8; // Small padding from viewport edges

			let newX = position.x;
			let newY = position.y;

			// Check if menu overflows bottom
			if (position.y + menuRect.height > viewportHeight - padding) {
				// Position menu above the click point
				newY = position.y - menuRect.height;
			}

			// Check if menu overflows right
			if (position.x + menuRect.width > viewportWidth - padding) {
				newX = viewportWidth - menuRect.width - padding;
			}

			// Ensure menu doesn't go off the top or left
			newY = Math.max(padding, newY);
			newX = Math.max(padding, newX);

			if (newX !== adjustedPosition.x || newY !== adjustedPosition.y) {
				setAdjustedPosition({ x: newX, y: newY });
			}
		}
	}, [position, adjustedPosition.x, adjustedPosition.y]);

	const menuStyle: React.CSSProperties = {
		position: 'fixed',
		left: adjustedPosition.x,
		top: adjustedPosition.y,
		backgroundColor: 'var(--background)',
		border: '1px solid var(--text)',
		borderRadius: '4px',
		boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
		zIndex: 1000,
		minWidth: '200px',
	};

	useEffect(() => {
		const handleClickOutside = (e: MouseEvent) => {
			const target = e.target as HTMLElement;
			if (!target.closest('.token-context-menu')) {
				onClose();
			}
		};

		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, [onClose]);

	const selectAction = (action: GridActionSelectionData | undefined) => {
		onAction(character, action);
		onClose();
	};

	return (
		<div ref={menuRef} className='token-context-menu' style={menuStyle} role='menu'>
			<MenuItem
				icon={FaUser}
				title='See Character Sheet'
				onClick={() => selectAction({ action: GridActionTool.OpenCharacterSheet })}
			/>
			<MenuItem
				icon={FaRuler}
				title='Measure'
				onClick={() => selectAction({ action: GridActionTool.MeasureDistance })}
			/>
			<MenuItem icon={FaBolt} title='Act' onClick={() => selectAction(undefined)} />
			<Separator />

			<MenuItem icon={FaWalking} title='Stride' onClick={() => selectAction({ action: Action.Stride })} />

			{basicAttacks.map((attack, index) => (
				<MenuItem
					key={`attack-${index}`}
					icon={FaFistRaised}
					title={`Strike: ${attack.weaponModeOption.description}`}
					onClick={() => selectAction({ action: Action.Strike, selectedWeaponModeIndex: index })}
				/>
			))}
		</div>
	);
};

const Separator = () => (
	<div style={{ height: '1px', backgroundColor: 'var(--text)', margin: '4px 0', opacity: 0.3 }} />
);

const MenuItem: React.FC<{
	icon: React.ComponentType<{ size: number }>;
	title: string;
	onClick: () => void;
}> = ({ icon: Icon, title, onClick }) => {
	const [isHovered, setIsHovered] = useState(false);

	const menuItemStyle: React.CSSProperties = {
		display: 'flex',
		alignItems: 'center',
		gap: '8px',
		padding: '8px 12px',
		cursor: 'pointer',
		userSelect: 'none',
	};

	const menuItemHoverStyle: React.CSSProperties = {
		backgroundColor: 'var(--background-alt)',
	};

	return (
		<div
			style={{
				...menuItemStyle,
				...(isHovered ? menuItemHoverStyle : {}),
			}}
			onMouseEnter={() => setIsHovered(true)}
			onMouseLeave={() => setIsHovered(false)}
			{...semanticClick('menuitem', onClick)}
		>
			<Icon size={14} />
			<span>{title}</span>
		</div>
	);
};
