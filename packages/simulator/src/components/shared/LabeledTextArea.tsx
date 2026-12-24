import React from 'react';

import { useDraftInput } from '../../hooks/useDraftInput';

interface LabeledTextAreaProps {
	label?: string | undefined;
	tooltip?: string | undefined;
	value: string;
	rows?: number;
	disabled?: boolean;
	onChange?: ((value: string) => void) | undefined;
	onBlur?: ((value: string) => void) | undefined;
}

const LabeledTextArea: React.FC<LabeledTextAreaProps> = ({
	label,
	tooltip,
	value,
	rows = 2,
	disabled = false,
	onChange,
	onBlur,
}) => {
	const draftInput = useDraftInput({ value, onChange, onBlur });

	const normalLabelStyle: React.CSSProperties = {
		display: 'block',
		marginBottom: '0.5rem',
		fontWeight: 'bold',
	};

	const textAreaStyle: React.CSSProperties = {
		width: '100%',
		background: 'var(--background-alt)',
		color: 'var(--text)',
		border: '1px solid var(--text)',
		borderRadius: '4px',
		padding: '8px',
		boxSizing: 'border-box',
		resize: 'vertical',
	};

	const textarea = (
		<textarea
			rows={rows}
			disabled={disabled}
			value={draftInput.value}
			onChange={e => draftInput.onChange?.(e.target.value)}
			onBlur={e => draftInput.onBlur?.(e.target.value)}
			style={textAreaStyle}
		/>
	);

	if (!label) {
		return textarea;
	}

	return (
		<div title={tooltip ?? label} style={{ flex: 1 }}>
			<label style={normalLabelStyle}>
				{label}
				{textarea}
			</label>
		</div>
	);
};

export default LabeledTextArea;
