import { Prose } from '@shattered-wilds/commons';
import { CharacterSheet, CircumstancesSection, CONDITIONS, CONSEQUENCES } from '@shattered-wilds/d12';

import { Character } from '../types/ui';

import { useModals } from './useModals';
import { usePropUpdates } from './usePropUpdates';

interface CircumstanceItem {
	name: string;
	ranked: boolean;
	rank: number;
	description: Prose;
	rankDescription?: string | undefined;
	/** Removes it if there are no ranks left. */
	setRank: (rank: number) => void;
	remove: () => void;
}

interface CircumstanceGroup {
	/** In singular. */
	label: string;
	items: CircumstanceItem[];
	add: () => void;
}

/** The conditions and consequences of a character, with everything that can be done to them. */
export const useCircumstanceGroups = (character: Character, characterSheet: CharacterSheet): CircumstanceGroup[] => {
	const { conditions, consequences } = CircumstancesSection.create({ characterSheet });
	const updater = usePropUpdates(character, characterSheet);
	const { openAddConditionModal, openAddConsequenceModal } = useModals();
	const characterId = character.id;

	return [
		{
			label: 'Condition',
			items: conditions.map(({ name, rank }) => {
				const remove = () => updater.removeCondition(name);
				return {
					name,
					rank,
					ranked: CONDITIONS[name].ranked,
					description: CONDITIONS[name].description,
					setRank: newRank => (newRank > 0 ? updater.addCondition({ name, rank: newRank }) : remove()),
					remove,
				};
			}),
			add: () => {
				openAddConditionModal({ characterId, onConfirm: (name, rank) => updater.addCondition({ name, rank }) });
			},
		},
		{
			label: 'Consequence',
			items: consequences.map(({ name, rank }) => {
				const { ranked, description, descriptionForRank } = CONSEQUENCES[name];
				const remove = () => updater.removeConsequence(name);
				return {
					name,
					rank,
					ranked,
					description,
					rankDescription: descriptionForRank?.(rank),
					setRank: newRank => (newRank > 0 ? updater.addConsequence({ name, rank: newRank }) : remove()),
					remove,
				};
			}),
			add: () => {
				openAddConsequenceModal({ characterId, onConfirm: (name, rank) => updater.addConsequence({ name, rank }) });
			},
		},
	];
};
