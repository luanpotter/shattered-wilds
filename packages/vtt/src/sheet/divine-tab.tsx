import { DivineSection } from '@shattered-wilds/d12';

import { ActionRowView } from './action-row-view.js';
import { HeaderValue } from './sheet-fields.js';
import { useSheet } from './sheet-state.js';

export const DivineTab = () => {
	const { actor, characterSheet } = useSheet();
	const section = DivineSection.create({ characterId: actor.id, characterSheet });
	if (!section) return null; // not a mystic

	const { baseModifier, influenceRange, pureDivineChanneling } = section;
	return (
		<div className='actions-section'>
			<div className='actions-header-section'>
				<div className='actions-header-controls'>
					<HeaderValue
						label='Base Modifier'
						title={baseModifier.description}
						value={`${baseModifier.name} (${baseModifier.value.description})`}
					/>
					<HeaderValue
						label='Range Increment'
						title={influenceRange.description}
						value={influenceRange.value.description}
					/>
				</div>
			</div>
			<hr className='actions-divider' />
			<ActionRowView row={pureDivineChanneling} />
		</div>
	);
};
