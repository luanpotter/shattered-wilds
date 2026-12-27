import { CharacterSheet, Resource, RESOURCES } from '@shattered-wilds/d12';
import React from 'react';

import { usePropUpdates } from '../hooks/usePropUpdates';
import { Character } from '../types/ui';

import { ResourceBar } from './circumstances/ResourceBar';

export const ResourcesRowComponent: React.FC<{ character: Character; sheet: CharacterSheet }> = ({
	character,
	sheet,
}) => {
	const { updateResourceByDelta } = usePropUpdates(character, sheet);

	return (
		<div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 8px' }}>
			{Object.values(Resource).map(resource => {
				const { fullName, shortCode, color } = RESOURCES[resource];
				const { current, max } = sheet.getResource(resource);
				return (
					<div key={resource} style={{ flex: '1 1 125px', display: 'flex', alignItems: 'center', gap: '4px' }}>
						<span title={fullName} style={{ fontSize: '0.9em' }}>
							{shortCode}
						</span>
						<ResourceBar
							label={fullName}
							current={current}
							max={max}
							color={color}
							onIncrement={() => updateResourceByDelta(resource, 1)}
							onDecrement={() => updateResourceByDelta(resource, -1)}
						/>
					</div>
				);
			})}
		</div>
	);
};
