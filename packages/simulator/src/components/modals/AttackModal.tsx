import { AttackChoices, AttackPlan, CharacterSheet } from '@shattered-wilds/d12';
import React, { useState } from 'react';

import { useModals } from '../../hooks/useModals';
import { PropUpdater } from '../../hooks/usePropUpdates';
import { useStore } from '../../store';
import { Character } from '../../types/ui';
import { Bar } from '../shared/Bar';
import { Button } from '../shared/Button';
import ModifierRow from '../shared/ModifierRow';

import { AttackFields } from './AttackFields';

interface AttackModalProps {
	character: Character;
	initialChoices: AttackChoices;
	onClose: () => void;
}

/** An attack from the sheet, without a target. The dice popup, which is the same for all rolls, comes after it. */
export const AttackModal: React.FC<AttackModalProps> = ({ character, initialChoices, onClose }) => {
	const { openDiceRollModal } = useModals();
	const [choices, setChoices] = useState(initialChoices);
	const [isPaying, setIsPaying] = useState(true);

	const sheet = CharacterSheet.from(character.props);
	const plan = new AttackPlan(sheet, choices);

	const pay = () => {
		// It might have changed while the dice popup was open
		const { characters, updateCharacterProp } = useStore.getState();
		const current = characters.find(({ id }) => id === character.id);
		if (!current) return;

		const currentSheet = CharacterSheet.from(current.props);
		new PropUpdater({ character: current, sheet: currentSheet, updateCharacterProp }).payCosts(plan.costs);
	};

	const handleContinue = () => {
		onClose();
		openDiceRollModal({
			characterId: character.id,
			check: plan.check,
			isAttack: true,
			...(isPaying && { onDiceRollComplete: pay }),
		});
	};

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px' }}>
			<AttackFields
				sheet={sheet}
				plan={plan}
				choices={choices}
				onChange={setChoices}
				isPaying={isPaying}
				onChangeIsPaying={setIsPaying}
			/>
			<Bar />
			<ModifierRow check={plan.check} />
			<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
				<Button onClick={onClose} title='Cancel' />
				<Button onClick={handleContinue} title='Continue' disabled={isPaying && !plan.canAfford} />
			</div>
		</div>
	);
};
