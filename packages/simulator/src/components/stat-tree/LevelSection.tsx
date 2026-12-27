import { StatTree } from '@shattered-wilds/d12';
import React from 'react';
import { FaUndo } from 'react-icons/fa';

import { useModals } from '../../hooks/useModals';
import { useStore } from '../../store';
import { Button } from '../shared/Button';

import { PointAllocationWarning } from './PointAllocationWarning';

interface LevelSectionProps {
	tree: StatTree;
	onUpdateCharacterProp: (key: string, value: string) => void;
	attributeValueNode: React.ReactNode;
}

export const LevelSection: React.FC<LevelSectionProps> = ({ tree, onUpdateCharacterProp, attributeValueNode }) => {
	const editMode = useStore(state => state.editMode);
	const { displayConfirmationModal } = useModals();

	const handleResetAllPoints = async () => {
		const confirmed = await displayConfirmationModal({
			title: 'Reset All Points',
			message: 'Are you sure you want to reset all stat points? This will undo all point allocations.',
			confirmText: 'Reset',
		});
		if (confirmed) {
			for (const update of tree.fullReset()) {
				onUpdateCharacterProp(update.key, update.value);
			}
		}
	};

	return (
		<div
			style={{
				display: 'flex',
				justifyContent: 'center',
				alignItems: 'center',
				gap: '8px',
				marginBottom: '6px',
				backgroundColor: 'var(--background-alt)',
				borderRadius: '6px',
				padding: '4px',
			}}
		>
			<span style={{ fontWeight: 'bold' }}>Level:</span>
			{attributeValueNode}
			{editMode && (
				<>
					<PointAllocationWarning node={tree.root} />
					<Button variant='inline' icon={FaUndo} title='Reset all points' onClick={handleResetAllPoints} />
				</>
			)}
		</div>
	);
};
