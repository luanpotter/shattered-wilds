import { Box, HexGrid, Point } from '@shattered-wilds/commons';
import { GameMap, MapDrawing } from '@shattered-wilds/d12';
import React from 'react';

import { findEmoji } from '../../utils/emoji';

import { HexAreaComponent } from './HexAreaComponent';

const UNKNOWN_ICON = '❓';

const computeHexCenterLatticeOffset = ({ hexGrid, dragBox }: { hexGrid: HexGrid; dragBox: Box | null }) => {
	if (!dragBox) {
		return { q: 0, r: 0 };
	}
	const startHex = hexGrid.pixelToAxial(dragBox.start);
	const endHex = hexGrid.pixelToAxial(dragBox.end);
	return {
		q: endHex.q - startHex.q,
		r: endHex.r - startHex.r,
	};
};

export const DrawingComponent: React.FC<{
	hexGrid: HexGrid;
	drawing: MapDrawing;
	dragBox: Box | null;
	isSelected: boolean;
	map: GameMap;
}> = ({ hexGrid, drawing, dragBox, isSelected, map }): React.ReactNode => {
	if (drawing.type === 'area') {
		// Calculate hex offset for dragging - snap to hex center lattice
		const offset = computeHexCenterLatticeOffset({ hexGrid, dragBox });

		return (
			<HexAreaComponent
				hexes={drawing.hexes}
				mapSize={map.size}
				offset={offset}
				color={drawing.color}
				isSelected={isSelected}
				isDragging={dragBox !== null}
			/>
		);
	} else if (drawing.type === 'line') {
		// lines need a more complex drag offset to aligned to the hex-vertex lattice and ensure a path exists
		const offsetX = dragBox ? dragBox.end.x - dragBox.start.x : 0;
		const offsetY = dragBox ? dragBox.end.y - dragBox.start.y : 0;
		const start = hexGrid.vertexToPixel(drawing.start);
		const end = hexGrid.vertexToPixel(drawing.end);
		// Apply offset and snap to nearest valid vertices
		const rawStart = { x: start.x + offsetX, y: start.y + offsetY };
		const rawEnd = { x: end.x + offsetX, y: end.y + offsetY };
		const adjustedStart = dragBox ? hexGrid.findNearestVertex(rawStart) : start;
		const adjustedEnd = dragBox ? hexGrid.findNearestVertex(rawEnd) : end;
		const pathVertices = hexGrid.findVertexPath(adjustedStart, adjustedEnd);
		return (
			<g>
				{/* Selection highlight (rendered behind) */}
				{isSelected && (
					<polyline
						points={pathVertices.map((v: Point) => `${v.x},${v.y}`).join(' ')}
						fill='none'
						stroke='var(--accent)'
						strokeWidth='1.2'
						strokeLinecap='round'
						strokeLinejoin='round'
						opacity={0.5}
					/>
				)}
				<polyline
					points={pathVertices.map((v: Point) => `${v.x},${v.y}`).join(' ')}
					fill='none'
					stroke={drawing.color}
					strokeWidth='0.4'
					strokeLinecap='round'
					strokeLinejoin='round'
					opacity={dragBox ? 0.6 : 1}
				/>
			</g>
		);
	}
	if (drawing.type === 'stamp') {
		const offset = computeHexCenterLatticeOffset({ hexGrid, dragBox });
		const adjustedHex = { q: drawing.hex.q + offset.q, r: drawing.hex.r + offset.r };
		const center = hexGrid.axialToPixel(adjustedHex);
		// Size is 40% of hex height (which is 2 * hexRadius * sqrt(3)/2 for pointy-top)
		const hexHeight = 10 * Math.sqrt(3);
		const iconSize = hexHeight * 0.4;
		return (
			<g>
				{/* Selection circle highlight */}
				{isSelected && (
					<circle
						cx={center.x}
						cy={center.y}
						r={iconSize / 2 + 1}
						fill='none'
						stroke='var(--accent)'
						strokeWidth='0.6'
						opacity={0.5}
					/>
				)}
				<text
					x={center.x}
					y={center.y}
					fontSize={iconSize * 0.8}
					fill='var(--text)'
					textAnchor='middle'
					dominantBaseline='central'
					opacity={dragBox ? 0.6 : 1}
					style={{ pointerEvents: 'none', userSelect: 'none' }}
				>
					{findEmoji(drawing.icon)?.emoji ?? UNKNOWN_ICON}
				</text>
			</g>
		);
	}
	return null;
};
