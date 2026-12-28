import {
	CharacterSheet,
	extractCustomCoreParameters,
	FeatOrSlot,
	Race,
	StatType,
	Upbringing,
} from '@shattered-wilds/d12';
import React from 'react';

import { useStore } from '../../store';
import { FeatBox } from '../FeatBox';
import { Button } from '../shared/Button';
import { LabeledCheckbox } from '../shared/LabeledCheckbox';
import { OptionalDropdown } from '../shared/OptionalDropdown';

interface RaceSetupModalProps {
	characterId: string;
	onClose: () => void;
}

const RaceSetupModal: React.FC<RaceSetupModalProps> = ({ characterId, onClose }) => {
	const characters = useStore(state => state.characters);
	const updateCharacterProp = useStore(state => state.updateCharacterProp);

	const character = characters.find(c => c.id === characterId);
	if (!character) {
		return null;
	}

	const { race, upbringing, size } = CharacterSheet.from(character.props);
	const customCoreFeatParameters = extractCustomCoreParameters(character.props);
	const coreFeats = [race, upbringing].flatMap(source => source?.getCoreFeats(customCoreFeatParameters) ?? []);

	const setProp = (prop: string, value: string | undefined) => updateCharacterProp(character, prop, value);

	const handleHalfRaceChange = (value: Race | undefined) => {
		if (!value) {
			setProp('race.half.combinedStats', undefined);
		}
		setProp('race.half', value);
	};

	const handleRaceChange = (value: Race | undefined) => {
		if (!value || value === race?.halfRace) {
			handleHalfRaceChange(undefined);
		}
		setProp('race', value);
	};

	const handleUpbringingChange = (value: Upbringing | undefined) => {
		if (!value) {
			setProp('upbringing.plus', undefined);
			setProp('upbringing.minus', undefined);
		}
		setProp('upbringing', value);
	};

	const plus = upbringing?.plusModifier?.name;
	const minus = upbringing?.minusModifier?.name;

	return (
		<div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
			<h3 style={{ margin: 0 }}>Race Setup</h3>

			<div style={{ display: 'flex', gap: '8px' }}>
				<OptionalDropdown
					label='Race'
					options={Object.values(Race)}
					value={race?.primaryRace}
					onChange={handleRaceChange}
				/>
				{race && (
					<OptionalDropdown
						label='Second Race (Half Breed)'
						options={Object.values(Race).filter(r => r !== race.primaryRace)}
						value={race.halfRace}
						onChange={handleHalfRaceChange}
					/>
				)}
			</div>

			{race?.halfRace && (
				<LabeledCheckbox
					label='Combine racial attribute bonuses from both races'
					checked={race.combineHalfRaceStats}
					onChange={() => setProp('race.half.combinedStats', race.combineHalfRaceStats ? undefined : 'true')}
				/>
			)}

			<div style={{ display: 'flex', gap: '8px' }}>
				<OptionalDropdown
					label='Upbringing'
					options={Object.values(Upbringing)}
					value={upbringing?.upbringing}
					onChange={handleUpbringingChange}
				/>
				{upbringing && (
					<>
						<OptionalDropdown
							label='+1 Modifier'
							options={StatType.mindOrSoulAttributes.filter(name => name !== minus)}
							value={plus}
							onChange={value => setProp('upbringing.plus', value)}
						/>
						<OptionalDropdown
							label='-1 Modifier'
							options={StatType.mindOrSoulAttributes.filter(name => name !== plus)}
							value={minus}
							onChange={value => setProp('upbringing.minus', value)}
						/>
					</>
				)}
			</div>

			<div>
				<strong>Size</strong>: {size} (from the {race ? 'primary race' : 'species, as there is no race'})
			</div>

			{coreFeats.length > 0 && (
				<div>
					<h3 style={{ margin: '0 0 8px 0', fontSize: '1em' }}>Core Feats (Level 0) [{coreFeats.length} feats]</h3>
					<div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
						{coreFeats.map(feat => (
							<FeatBox key={feat.name} featOrSlot={new FeatOrSlot({ info: feat })} character={character} />
						))}
					</div>
				</div>
			)}

			<div style={{ display: 'flex', justifyContent: 'flex-end' }}>
				<Button onClick={onClose} title='Close' />
			</div>
		</div>
	);
};

export default RaceSetupModal;
