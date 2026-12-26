import { getRecordKeys } from '@shattered-wilds/commons';
import { MAP_LAYOUTS, MapShape } from '@shattered-wilds/d12';
import React, { useId } from 'react';

import LabeledDropdown from './LabeledDropdown';

const MAX_EXTENT = 50;

/** Edits the size and hex layout of a map. */
export const MapShapeInputs: React.FC<{
	shape: MapShape;
	onChange: (shape: MapShape) => void;
}> = ({ shape: { layout, size }, onChange }) => {
	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
			<div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
				<strong>Map Size</strong>
				<ExtentInput
					label='Width'
					value={size.width}
					onChange={width => onChange({ layout, size: { ...size, width } })}
				/>
				<ExtentInput
					label='Height'
					value={size.height}
					onChange={height => onChange({ layout, size: { ...size, height } })}
				/>
			</div>
			<LabeledDropdown
				label='Hex Layout'
				value={layout}
				options={getRecordKeys(MAP_LAYOUTS)}
				describe={option => MAP_LAYOUTS[option].description}
				onChange={newLayout => onChange({ layout: newLayout, size })}
			/>
		</div>
	);
};

const ExtentInput: React.FC<{ label: string; value: number; onChange: (value: number) => void }> = ({
	label,
	value,
	onChange,
}) => {
	const inputId = useId();
	return (
		<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
			<label htmlFor={inputId}>{label}:</label>
			<input
				id={inputId}
				type='number'
				min={1}
				max={MAX_EXTENT}
				value={value}
				onChange={e => onChange(Math.max(1, Math.min(MAX_EXTENT, parseInt(e.target.value) || 1)))}
				style={{
					width: '60px',
					padding: '0.25rem 0.5rem',
					border: '1px solid var(--text)',
					borderRadius: '4px',
					backgroundColor: 'var(--background)',
					color: 'var(--text)',
				}}
			/>
		</div>
	);
};
