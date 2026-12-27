import React, { useEffect } from 'react';

import { useModals } from '../../hooks/useModals';
import { Character, Modal } from '../../types/ui';
import { CharacterSheetView } from '../CharacterSheetView';

interface CharacterSheetModalProps {
	modal: Modal;
	character: Character;
}

export const CharacterSheetModal: React.FC<CharacterSheetModalProps> = ({ modal, character }) => {
	const { updateModal } = useModals();

	// The character can be renamed while the modal is open
	const title = `${character.props.name}'s Sheet`;
	useEffect(() => {
		if (modal.title !== title) {
			updateModal({ ...modal, title });
		}
	}, [modal, title, updateModal]);

	return <CharacterSheetView character={character} variant='modal' />;
};
