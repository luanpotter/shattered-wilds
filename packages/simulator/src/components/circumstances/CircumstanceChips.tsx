import { CharacterSheet } from '@shattered-wilds/d12';
import React from 'react';
import { FaPlus, FaTimes } from 'react-icons/fa';

import { useCircumstanceGroups } from '../../hooks/useCircumstanceGroups';
import { Character } from '../../types/ui';
import { Button } from '../shared/Button';

interface CircumstanceChipsProps {
	character: Character;
	sheet: CharacterSheet;
	/** Opens their full descriptions. */
	onSelect: () => void;
}

/** A summary of the conditions and consequences of a character. */
export const CircumstanceChips: React.FC<CircumstanceChipsProps> = ({ character, sheet, onSelect }) => {
	const groups = useCircumstanceGroups(character, sheet);

	return (
		<div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px' }}>
			{groups.map(({ label, items, add }) => (
				<React.Fragment key={label}>
					{items.map(({ name, ranked, rank, remove }) => (
						<div key={name} style={{ display: 'flex' }}>
							<Button
								variant='inline'
								title={ranked ? `${name} (${rank})` : name}
								tooltip='See details'
								onClick={onSelect}
							/>
							<Button variant='inline' icon={FaTimes} tooltip={`Remove ${name}`} onClick={remove} />
						</div>
					))}
					<Button variant='inline' icon={FaPlus} title={label} tooltip={`Add ${label}`} onClick={add} />
				</React.Fragment>
			))}
		</div>
	);
};
