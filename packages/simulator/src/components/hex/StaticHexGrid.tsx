import { MapGrid } from '@shattered-wilds/d12';
import React from 'react';

/** Hexes are drawn slightly smaller than they are, to leave a gap between them. */
const HEX_SCALE = Math.sqrt(3) / 2;

const StaticHexGridComponent: React.FC<{ hexGrid: MapGrid }> = ({ hexGrid }) => {
	const vertices = hexGrid.getHexVertices({ q: 0, r: 0 });
	const hexPath = `M${vertices.map(({ x, y }) => `${x * HEX_SCALE},${y * HEX_SCALE}`).join(' L')} Z`;

	return (
		<g>
			{hexGrid.getHexes().map(hex => {
				const hexDesc = `${hex.q},${hex.r}`;
				const { x, y } = hexGrid.axialToPixel(hex);
				return (
					<path
						key={hexDesc}
						d={hexPath}
						transform={`translate(${x},${y})`}
						fill='var(--background-alt)'
						stroke='var(--text)'
						strokeWidth={0.3}
						strokeOpacity={0.3}
						data-hex={hexDesc}
					/>
				);
			})}
		</g>
	);
};

export const StaticHexGrid = React.memo(StaticHexGridComponent);
