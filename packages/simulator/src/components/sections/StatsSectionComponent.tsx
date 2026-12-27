import { CharacterSheet } from '@shattered-wilds/d12';
import React from 'react';

import { useStore } from '../../store';
import { StatTreeGridComponent } from '../stat-tree/StatTreeGridComponent';

export const StatsSectionComponent: React.FC<{ characterId: string }> = ({ characterId }) => {
	const character = useStore(state => state.characters.find(c => c.id === characterId))!;
	const updateCharacterProp = useStore(state => state.updateCharacterProp);

	return (
		<StatTreeGridComponent
			characterSheet={CharacterSheet.from(character.props)}
			onUpdateCharacterProp={(key, value) => updateCharacterProp(character, key, value)}
			characterId={characterId}
		/>
	);
};
