import React from 'react';

export const Warning: React.FC<{ text: string }> = ({ text }) => (
	<div style={{ color: 'var(--error-color)', fontSize: '0.9em' }}>⚠️ {text}</div>
);
