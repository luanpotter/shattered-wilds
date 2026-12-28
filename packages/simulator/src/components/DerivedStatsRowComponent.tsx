import { CharacterSheet, CheckFactory, DerivedStatType } from '@shattered-wilds/d12';
import React from 'react';

import { useModals } from '../hooks/useModals';

import LabeledInput from './shared/LabeledInput';

export const DerivedStatsRowComponent: React.FC<{ characterId: string; sheet: CharacterSheet }> = ({
	characterId,
	sheet,
}) => {
	const { openDiceRollModal } = useModals();

	const tree = sheet.getStatTree();
	const movement = tree.getDistance(DerivedStatType.Movement);
	const initiative = tree.getModifier(DerivedStatType.Initiative);
	const influenceRange = tree.getDistance(DerivedStatType.InfluenceRange);

	const checkFactory = new CheckFactory({ characterSheet: sheet });

	return (
		<div style={{ display: 'flex', gap: '8px' }}>
			<LabeledInput
				variant='inline'
				label='Size'
				value={sheet.size}
				tooltip={sheet.race?.toString() ?? 'No race'}
				disabled
			/>
			<LabeledInput
				variant='inline'
				label='Movement'
				value={movement.value.description}
				tooltip={movement.description}
				disabled
			/>
			<LabeledInput
				variant='inline'
				label='Influence Range'
				value={influenceRange.value.description}
				tooltip={influenceRange.description}
				disabled
			/>
			<LabeledInput
				variant='inline'
				label='Initiative'
				value={initiative.value.description}
				tooltip={initiative.description}
				disabled
				onClick={() => openDiceRollModal({ characterId, check: checkFactory.initiative() })}
			/>
		</div>
	);
};
