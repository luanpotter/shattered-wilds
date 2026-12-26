import { Predefined } from '../pregen/predefined';
import { useStore } from '../store';
import { Navigator, Route } from '../utils/routes';

import { useModals } from './useModals';

/** Asks for confirmation, then deletes all data and recreates the predefined characters and encounters. */
export const useFactoryReset = (): (() => Promise<void>) => {
	const characters = useStore(state => state.characters);
	const encounters = useStore(state => state.encounters);
	const replaceAllData = useStore(state => state.replaceAllData);
	const { displayConfirmationModal } = useModals();

	return async () => {
		const confirmed = await displayConfirmationModal({
			title: 'Factory Reset',
			message: [
				`This deletes all your data, including every character (${characters.length}) and encounter (${encounters.length}).`,
				'Only the predefined ones will be recreated. This cannot be undone.',
			].join(' '),
			confirmText: 'Delete Everything',
		});
		if (!confirmed) {
			return;
		}

		replaceAllData({ characters: Predefined.createCharacters(), encounters: Predefined.createEncounters() });
		Navigator.to(Route.Home);
		// clears what is not in the store, such as open dialogs
		window.location.reload();
	};
};
