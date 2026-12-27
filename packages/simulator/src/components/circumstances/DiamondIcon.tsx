import React from 'react';

export const DiamondIcon: React.FC<{ filled: boolean; color: string; size: number }> = ({ filled, color, size }) => (
	<svg width={size} height={size} viewBox='0 0 20 20' style={{ display: 'block', transition: 'all 0.2s ease' }}>
		<path
			d='M 10 2 L 18 10 L 10 18 L 2 10 Z'
			fill={filled ? color : 'transparent'}
			stroke='var(--text)'
			strokeWidth='2'
			style={{ transition: 'fill 0.2s ease' }}
		/>
	</svg>
);
