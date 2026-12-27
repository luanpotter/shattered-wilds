import React from 'react';
import { FaArrowLeft, FaCopy, FaPrint } from 'react-icons/fa';

import { useStore } from '../../store';
import { copyCharacterDataToClipboard } from '../../utils/clipboard';
import { Navigator, Route } from '../../utils/routes';
import { CharacterSheetView } from '../CharacterSheetView';
import { Button } from '../shared/Button';

interface FullPageCharacterSheetProps {
	characterId: string;
	onBack: () => void;
}

export const FullPageCharacterSheet: React.FC<FullPageCharacterSheetProps> = ({ characterId, onBack }) => {
	return (
		<div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
			<main
				style={{
					flex: 1,
					padding: '1rem',
					overflow: 'auto',
					maxWidth: '1250px',
					margin: '0 auto',
					width: '100%',
					boxSizing: 'border-box',
				}}
			>
				<FullPageCharacterSheetContent characterId={characterId} onBack={onBack} />
			</main>
		</div>
	);
};

const FullPageCharacterSheetContent: React.FC<FullPageCharacterSheetProps> = ({ characterId, onBack }) => {
	const character = useStore(state => state.characters.find(c => c.id === characterId));

	if (!character) {
		return (
			<div
				style={{
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					gap: '1rem',
					color: 'var(--error-color)',
					marginTop: '4rem',
				}}
			>
				Character {characterId} not found.
				<Button onClick={onBack} icon={FaArrowLeft} title='Back to List' />
			</div>
		);
	}

	return (
		<>
			<div
				style={{
					marginBottom: '1rem',
					display: 'flex',
					justifyContent: 'space-between',
				}}
			>
				<div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
					<Button onClick={onBack} icon={FaArrowLeft} title='Back to List' />
					<h2 style={{ margin: 0, fontSize: '1.5rem' }}>{character.props.name}&apos;s Character Sheet</h2>
				</div>
				<div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
					<Button
						onClick={() => Navigator.to(Route.PrintSheet, { characterId: character.id })}
						icon={FaPrint}
						title='Print Version'
					/>
					<Button onClick={() => copyCharacterDataToClipboard(character)} icon={FaCopy} title='Export' />
				</div>
			</div>
			<CharacterSheetView character={character} variant='page' />
		</>
	);
};
