import { prose, slugify } from '@shattered-wilds/commons';
import {
	CharacterSheet,
	Circumstances,
	CircumstancesSection,
	Consequence,
	Resource,
	wikiPath,
} from '@shattered-wilds/d12';
import React, { useState } from 'react';
import { FaCoffee, FaHourglassEnd, FaMinus, FaMoon, FaPlus, FaTrash } from 'react-icons/fa';

import { useCircumstanceGroups } from '../../hooks/useCircumstanceGroups';
import { useModals } from '../../hooks/useModals';
import { usePropUpdates } from '../../hooks/usePropUpdates';
import { useStore } from '../../store';
import { CardSection } from '../circumstances/CardSection';
import { Bar } from '../shared/Bar';
import { Button } from '../shared/Button';
import LabeledInput from '../shared/LabeledInput';
import { RichText } from '../shared/RichText';

export const CircumstancesSectionComponent: React.FC<{ characterId: string }> = ({ characterId }) => {
	const character = useStore(state => state.characters.find(c => c.id === characterId))!;
	const characterSheet = CharacterSheet.from(character.props);
	const circumstancesSection = CircumstancesSection.create({ characterSheet });
	const updateCharacterProp = useStore(state => state.updateCharacterProp);

	const [newOtherCircumstance, setNewOtherCircumstance] = useState('');

	const propUpdater = usePropUpdates(character, characterSheet);
	const circumstanceGroups = useCircumstanceGroups(character, characterSheet);
	const { displayConfirmationModal } = useModals();

	const healAttributePoints = () => {
		[Resource.VitalityPoint, Resource.FocusPoint, Resource.SpiritPoint].forEach(resource =>
			propUpdater.updateResourceToMax(resource),
		);
	};

	const endTurn = () => {
		propUpdater.updateResourceToMax(Resource.ActionPoint);
	};

	const shortRest = () => {
		propUpdater.removeAllConditions();
		healAttributePoints();
		propUpdater.addToConsequenceRank(Consequence.Exhaustion, 1);
	};

	const longRest = () => {
		propUpdater.removeAllConditions();
		healAttributePoints();
		propUpdater.addToConsequenceRank(Consequence.Exhaustion, -3);
		propUpdater.updateResourceByDelta(Resource.HeroismPoint, 1);
	};

	const handleEndTurn = async () => {
		const message = prose`
			Are you sure you want to trigger an **End of Turn**?

			That will restore all your [[Action Points]].
		`;
		const confirmed = await displayConfirmationModal({
			title: 'End Turn',
			message: <RichText>{message}</RichText>,
			confirmText: 'End Turn',
		});
		if (confirmed) {
			endTurn();
		}
	};

	const handleShortRest = async () => {
		const message = prose`
			Are you sure you want to trigger a **Short Rest**?

			That will:
			- Restore all your [[Vitality Points]], [[Focus Points]], and [[Spirit Points]].
			- Clear all conditions
			- Add 1 rank of [[Exhaustion]]
		`;
		const confirmed = await displayConfirmationModal({
			title: 'Short Rest',
			message: <RichText>{message}</RichText>,
			confirmText: 'Take Short Rest',
		});
		if (confirmed) {
			shortRest();
		}
	};

	const handleLongRest = async () => {
		const message = prose`
			Are you sure you want to trigger a Long Rest?

			That will:
			- Restore all your [[Vitality Points]], [[Focus Points]], and [[Spirit Points]].
			- Clear all conditions
			- Remove up to 3 ranks of [[Exhaustion]]
			- Regain 1 [[Heroism Points | Heroism Point]] (if not at max)
		`;
		const confirmed = await displayConfirmationModal({
			title: 'Long Rest',
			message: <RichText>{message}</RichText>,
			confirmText: 'Take Long Rest',
		});
		if (confirmed) {
			longRest();
		}
	};

	const serializeOtherCircumstances = (circumstances: string[]) => {
		updateCharacterProp(character, 'otherCircumstances', Circumstances.serializeOthers(circumstances));
	};

	const handleAddOtherCircumstance = () => {
		if (newOtherCircumstance.trim()) {
			const newCircumstances = [...circumstancesSection.otherCircumstances, newOtherCircumstance.trim()];
			serializeOtherCircumstances(newCircumstances);
			setNewOtherCircumstance('');
		}
	};

	const handleUpdateOtherCircumstance = (index: number, value: string) => {
		const newCircumstances = [...circumstancesSection.otherCircumstances];
		newCircumstances[index] = value;
		serializeOtherCircumstances(newCircumstances);
	};

	const handleRemoveOtherCircumstance = (index: number) => {
		const newCircumstances = circumstancesSection.otherCircumstances.filter((_, i) => i !== index);
		serializeOtherCircumstances(newCircumstances);
	};

	return (
		<>
			<div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
				<h3 style={{ margin: 0, fontSize: '1.1em', flex: 1 }}>Circumstances</h3>
				<Button variant='inline' title='End Turn' icon={FaHourglassEnd} onClick={handleEndTurn} />
				<Button variant='inline' title='Short Rest' icon={FaCoffee} onClick={handleShortRest} />
				<Button variant='inline' title='Long Rest' icon={FaMoon} onClick={handleLongRest} />
			</div>
			<Bar />
			{circumstanceGroups.map(({ label, items, add }) => (
				<React.Fragment key={label}>
					<CardSection
						title={`${label}s`}
						cards={items.map(item => ({
							title: `${item.name}${item.ranked ? ` (${item.rank})` : ''}`,
							tooltip: `${item.description}`,
							href: wikiPath(slugify(item.name)),
							onRemove: item.remove,
							children: (
								<div style={{ textAlign: 'justify' }}>
									<RichText>{item.description.firstParagraph()}</RichText>
									{item.ranked && <RankControls {...item} />}
								</div>
							),
						}))}
						onAdd={add}
					/>
					<Bar />
				</React.Fragment>
			))}
			<div style={{ marginBottom: '8px' }}>
				<div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
					<h4 style={{ margin: 0, fontSize: '1em' }}>Other Circumstances</h4>
					<div style={{ display: 'flex', gap: '4px', alignItems: 'center', flex: 1, marginLeft: '12px' }}>
						<LabeledInput
							variant='inline'
							value={newOtherCircumstance}
							onChange={setNewOtherCircumstance}
							placeholder='Add new circumstance...'
						/>
						<Button
							onClick={handleAddOtherCircumstance}
							icon={FaPlus}
							tooltip='Add circumstance'
							variant='inline'
							disabled={!newOtherCircumstance.trim()}
						/>
					</div>
				</div>
				{circumstancesSection.otherCircumstances.map((circumstance, idx) => (
					<div
						key={idx}
						style={{
							display: 'flex',
							alignItems: 'center',
							marginBottom: '4px',
							gap: '4px',
							width: '100%',
						}}
					>
						<LabeledInput
							variant='inline'
							value={circumstance}
							onBlur={value => handleUpdateOtherCircumstance(idx, value)}
						/>
						<Button
							onClick={() => handleRemoveOtherCircumstance(idx)}
							icon={FaTrash}
							tooltip='Remove circumstance'
							variant='inline'
						/>
					</div>
				))}
			</div>
		</>
	);
};

interface RankControlsProps {
	rank: number;
	rankDescription?: string | undefined;
	setRank: (rank: number) => void;
}

const RankControls = ({ rank, rankDescription, setRank }: RankControlsProps) => (
	<>
		<Bar />
		<div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
			<Button variant='inline' icon={FaMinus} tooltip='Decrease Rank' onClick={() => setRank(rank - 1)} />
			Current Rank: {rank}
			<Button variant='inline' icon={FaPlus} tooltip='Increase Rank' onClick={() => setRank(rank + 1)} />
		</div>
		{rankDescription && (
			<div style={{ marginTop: '8px', fontStyle: 'italic', textAlign: 'center' }}>{rankDescription}</div>
		)}
	</>
);
