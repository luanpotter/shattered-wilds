import { MapShape } from '@shattered-wilds/d12';
import React, { useState } from 'react';
import { FaDownload, FaEye, FaPlus, FaTrash, FaUpload } from 'react-icons/fa';
import { FaCirclePlay } from 'react-icons/fa6';

import { useEncounters } from '../../hooks/useEncounters';
import { useModals } from '../../hooks/useModals';
import { useStore } from '../../store';
import { createNewEncounter, Encounter } from '../../types/ui';
import { copyEncounterToClipboard, importEncounterFromClipboard } from '../../utils/encounterShare';
import { Predefined } from '../../utils/predefined';
import { Navigator, Route } from '../../utils/routes';
import { Button } from '../shared/Button';
import { FilterableCharacterSelect } from '../shared/FilterableCharacterSelect';
import { MapShapeInputs } from '../shared/MapShapeInputs';

import { EncounterView } from './EncounterView';

const DEFAULT_MAP_SHAPE: MapShape = { layout: 'odd-r', size: { width: 10, height: 10 } };

interface EncountersPageProps {
	encounterId: string | undefined;
}

export const EncountersPage: React.FC<EncountersPageProps> = ({ encounterId }) => {
	const { encounters } = useEncounters();
	const characters = useStore(state => state.characters);
	const addEncounter = useStore(state => state.addEncounter);
	const removeEncounter = useStore(state => state.removeEncounter);
	const { displayConfirmationModal } = useModals();

	const [showCreateForm, setShowCreateForm] = useState(false);
	const [newEncounterName, setNewEncounterName] = useState('');
	const [selectedCharacterIds, setSelectedCharacterIds] = useState<string[]>([]);
	const [mapShape, setMapShape] = useState<MapShape>(DEFAULT_MAP_SHAPE);
	const [error, setError] = useState<string | null>(null);

	const handleViewEncounter = (encounter: Encounter) => {
		Navigator.to(Route.Encounter, { encounterId: encounter.id });
	};

	const handleBackToList = () => {
		Navigator.to(Route.Encounters);
	};

	const handleDeleteEncounter = async (encounter: Encounter) => {
		const confirmed = await displayConfirmationModal({
			title: 'Confirm Deletion',
			message: `Are you sure you want to delete ${encounter.name}?`,
			confirmText: 'Delete',
			cancelText: 'Cancel',
		});
		if (confirmed) {
			removeEncounter(encounter.id);
		}
	};

	const closeCreateForm = () => {
		setShowCreateForm(false);
		setNewEncounterName('');
		setSelectedCharacterIds([]);
		setMapShape(DEFAULT_MAP_SHAPE);
		setError(null);
	};

	const handleCreateEncounter = () => {
		const name = newEncounterName.trim();
		if (!name) {
			setError('Encounter name is required');
			return;
		}

		const encounter = createNewEncounter({
			name,
			characterIds: selectedCharacterIds,
			map: { ...mapShape, drawings: [] },
		});

		addEncounter(encounter);
		closeCreateForm();
		handleViewEncounter(encounter);
	};

	const toggleCharacterSelection = (characterId: string) => {
		setSelectedCharacterIds(prev =>
			prev.includes(characterId) ? prev.filter(id => id !== characterId) : [...prev, characterId],
		);
	};

	const handleExportEncounter = (encounter: Encounter) => {
		copyEncounterToClipboard(encounter);
	};

	const handleImport = async () => {
		const result = await importEncounterFromClipboard();
		if (typeof result === 'string') {
			setError(result);
			return;
		}
		setError(null);
		addEncounter(result);
		handleViewEncounter(result);
	};

	const handleAddPredefined = () => {
		Predefined.createEncounters().forEach(addEncounter);
	};

	if (encounterId) {
		return <EncounterView encounterId={encounterId} onBack={handleBackToList} />;
	}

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
				<div
					style={{
						marginBottom: '2rem',
						display: 'flex',
						justifyContent: 'space-between',
						alignItems: 'center',
					}}
				>
					<h2 style={{ margin: 0 }}>Encounters</h2>
					<div style={{ display: 'flex', gap: '1rem' }}>
						<Button onClick={handleImport} icon={FaUpload} title='Import' />
						<Button onClick={handleAddPredefined} icon={FaCirclePlay} title='Add Predefined' />
						<Button onClick={() => setShowCreateForm(true)} icon={FaPlus} title='New' />
					</div>
				</div>

				{error && (
					<div
						style={{
							padding: '0.5rem 1rem',
							marginBottom: '1rem',
							backgroundColor: 'var(--background-alt)',
							border: '1px solid var(--error-color)',
							borderRadius: '4px',
							color: 'var(--error-color)',
							overflowWrap: 'anywhere',
						}}
					>
						{error}
					</div>
				)}

				{showCreateForm && (
					<div
						style={{
							padding: '1rem',
							marginBottom: '1rem',
							backgroundColor: 'var(--background-alt)',
							border: '1px solid var(--text)',
							borderRadius: '4px',
						}}
					>
						<h3 style={{ margin: '0 0 1rem 0' }}>Create New Encounter</h3>
						<div style={{ marginBottom: '1rem' }}>
							<label htmlFor='encounter-name' style={{ display: 'block', marginBottom: '0.5rem' }}>
								Name
							</label>
							<input
								id='encounter-name'
								type='text'
								value={newEncounterName}
								onChange={e => setNewEncounterName(e.target.value)}
								placeholder='Enter encounter name'
								style={{ width: '100%', padding: '0.5rem', boxSizing: 'border-box' }}
							/>
						</div>
						<div style={{ marginBottom: '1rem' }}>
							<span style={{ display: 'block', marginBottom: '0.5rem' }}>Starting Characters (optional)</span>
							<FilterableCharacterSelect
								characters={characters}
								selectedIds={selectedCharacterIds}
								onToggle={toggleCharacterSelection}
								placeholder='Search characters to add...'
							/>
						</div>
						<div style={{ marginBottom: '1rem' }}>
							<MapShapeInputs shape={mapShape} onChange={setMapShape} />
						</div>
						<div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
							<Button onClick={closeCreateForm} title='Cancel' />
							<Button onClick={handleCreateEncounter} title='Create' />
						</div>
					</div>
				)}

				{encounters.length === 0 && !showCreateForm ? (
					<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
						<div
							style={{
								display: 'flex',
								flexDirection: 'column',
								alignItems: 'center',
								justifyContent: 'center',
								width: '50%',
							}}
						>
							<h2>No Encounters Found</h2>
							<p>Create your first encounter to get started!</p>
							<Button onClick={() => setShowCreateForm(true)} icon={FaPlus} title='New Encounter' />
						</div>
					</div>
				) : (
					<div>
						<div style={{ marginTop: '1rem' }}>
							{encounters.map(encounter => {
								const charCount = Object.keys(encounter.characterPositions).length;
								return (
									<div
										key={encounter.id}
										style={{
											display: 'flex',
											justifyContent: 'space-between',
											alignItems: 'center',
											padding: '1rem',
											marginBottom: '0.5rem',
											border: '1px solid var(--text)',
											borderRadius: '4px',
											backgroundColor: 'var(--background-alt)',
										}}
									>
										<span style={{ fontSize: '1.1rem' }}>
											<strong>{encounter.name}</strong> ({charCount} character
											{charCount !== 1 ? 's' : ''})
										</span>
										<div style={{ display: 'flex', gap: '0.5rem' }}>
											<Button onClick={() => handleViewEncounter(encounter)} icon={FaEye} title='View' />
											<Button onClick={() => handleExportEncounter(encounter)} icon={FaDownload} title='Export' />
											<Button onClick={() => handleDeleteEncounter(encounter)} icon={FaTrash} title='Delete' />
										</div>
									</div>
								);
							})}
						</div>
					</div>
				)}
			</main>
		</div>
	);
};
