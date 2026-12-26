import { Color, Rgb } from '@shattered-wilds/commons';
import React, { useState, useEffect, useCallback, useRef } from 'react';

import { Button } from '../shared/Button';

interface ColorPickerModalProps {
	currentColor: string;
	onSelect: (color: string) => void;
	onClose: () => void;
}

// Preset colors from CSS variables and some useful additions
const PRESET_COLORS = [
	// UI colors
	{ label: 'Primary', value: '#4a9eff' },
	{ label: 'Accent', value: '#ffb300' },
	{ label: 'Error', value: '#ff6b6b' },
	{ label: 'Text', value: '#ffffff' },
	// Basic colors
	{ label: 'Red', value: '#ff0000' },
	{ label: 'Green', value: '#00ff00' },
	{ label: 'Blue', value: '#0000ff' },
	{ label: 'Yellow', value: '#ffff00' },
	{ label: 'Cyan', value: '#00ffff' },
	{ label: 'Magenta', value: '#ff00ff' },
	{ label: 'Orange', value: '#ff8800' },
	{ label: 'Purple', value: '#8800ff' },
	{ label: 'Pink', value: '#ff88cc' },
	{ label: 'Lime', value: '#88ff00' },
	{ label: 'Teal', value: '#00ff88' },
	{ label: 'Sky', value: '#0088ff' },
	// Darker variants
	{ label: 'Dark Red', value: '#880000' },
	{ label: 'Dark Green', value: '#008800' },
	{ label: 'Dark Blue', value: '#000088' },
	{ label: 'Brown', value: '#884400' },
	// Grays
	{ label: 'Black', value: '#000000' },
	{ label: 'Dark Gray', value: '#444444' },
	{ label: 'Gray', value: '#888888' },
	{ label: 'Light Gray', value: '#cccccc' },
];

const WHITE: Rgb = { r: 255, g: 255, b: 255 };

export const ColorPickerModal: React.FC<ColorPickerModalProps> = ({ currentColor, onSelect, onClose }) => {
	const [hsv, setHsv] = useState(() => Color.rgbToHsv(Color.hexToRgb(currentColor) ?? WHITE));
	// What is typed in the hex input, while it is not a valid color yet
	const [hexDraft, setHexDraft] = useState<string | null>(null);

	const rgb = Color.hsvToRgb(hsv);
	const currentHex = Color.rgbToHex(rgb);

	const svPickerRef = useRef<HTMLDivElement>(null);
	const hueSliderRef = useRef<HTMLDivElement>(null);
	const [isDraggingSV, setIsDraggingSV] = useState(false);
	const [isDraggingHue, setIsDraggingHue] = useState(false);

	const updateFromSVPicker = useCallback((clientX: number, clientY: number) => {
		if (!svPickerRef.current) return;
		const rect = svPickerRef.current.getBoundingClientRect();
		const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
		const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
		setHsv(({ h }) => ({ h, s: x, v: 1 - y }));
		setHexDraft(null);
	}, []);

	const updateFromHueSlider = useCallback((clientX: number) => {
		if (!hueSliderRef.current) return;
		const rect = hueSliderRef.current.getBoundingClientRect();
		const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
		setHsv(({ s, v }) => ({ h: x, s, v }));
		setHexDraft(null);
	}, []);

	// Mouse handlers for SV picker
	const handleSVMouseDown = (e: React.MouseEvent) => {
		setIsDraggingSV(true);
		updateFromSVPicker(e.clientX, e.clientY);
	};

	// Mouse handlers for hue slider
	const handleHueMouseDown = (e: React.MouseEvent) => {
		setIsDraggingHue(true);
		updateFromHueSlider(e.clientX);
	};

	// Global mouse move/up handlers
	useEffect(() => {
		const handleMouseMove = (e: MouseEvent) => {
			if (isDraggingSV) {
				updateFromSVPicker(e.clientX, e.clientY);
			}
			if (isDraggingHue) {
				updateFromHueSlider(e.clientX);
			}
		};

		const handleMouseUp = () => {
			setIsDraggingSV(false);
			setIsDraggingHue(false);
		};

		if (isDraggingSV || isDraggingHue) {
			document.addEventListener('mousemove', handleMouseMove);
			document.addEventListener('mouseup', handleMouseUp);
		}

		return () => {
			document.removeEventListener('mousemove', handleMouseMove);
			document.removeEventListener('mouseup', handleMouseUp);
		};
	}, [isDraggingSV, isDraggingHue, updateFromSVPicker, updateFromHueSlider]);

	const selectRgb = (newRgb: Rgb) => {
		setHsv(Color.rgbToHsv(newRgb));
		setHexDraft(null);
	};

	const handleRgbChange = (channel: keyof Rgb, valueStr: string) => {
		const val = Math.max(0, Math.min(255, parseInt(valueStr) || 0));
		selectRgb({ ...rgb, [channel]: val });
	};

	const handleHexChange = (hex: string) => {
		const newRgb = Color.hexToRgb(hex);
		if (newRgb) {
			selectRgb(newRgb);
		} else {
			setHexDraft(hex);
		}
	};

	const handleConfirm = () => {
		onSelect(currentHex);
		onClose();
	};

	const hueColor = Color.rgbToHex(Color.hsvToRgb({ h: hsv.h, s: 1, v: 1 }));

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
			{/* Visual Color Picker */}
			<div style={{ display: 'flex', gap: '12px' }}>
				{/* Saturation/Value picker */}
				<div
					ref={svPickerRef}
					onMouseDown={handleSVMouseDown}
					style={{
						width: '200px',
						height: '150px',
						position: 'relative',
						cursor: 'crosshair',
						background: `linear-gradient(to top, black, transparent), linear-gradient(to right, white, ${hueColor})`,
						borderRadius: '4px',
						border: '1px solid var(--text)',
					}}
				>
					{/* Picker indicator */}
					<div
						style={{
							position: 'absolute',
							left: `${hsv.s * 100}%`,
							top: `${(1 - hsv.v) * 100}%`,
							width: '12px',
							height: '12px',
							border: '2px solid white',
							borderRadius: '50%',
							transform: 'translate(-50%, -50%)',
							boxShadow: '0 0 2px rgba(0,0,0,0.5)',
							pointerEvents: 'none',
						}}
					/>
				</div>

				{/* Current color preview */}
				<div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
					<div
						style={{
							width: '60px',
							height: '60px',
							backgroundColor: currentHex,
							borderRadius: '4px',
							border: '1px solid var(--text)',
						}}
					/>
					<div style={{ fontSize: '12px', textAlign: 'center' }}>{currentHex}</div>
				</div>
			</div>

			{/* Hue slider */}
			<div
				ref={hueSliderRef}
				onMouseDown={handleHueMouseDown}
				style={{
					width: '100%',
					height: '20px',
					position: 'relative',
					cursor: 'pointer',
					background: 'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
					borderRadius: '4px',
					border: '1px solid var(--text)',
				}}
			>
				<div
					style={{
						position: 'absolute',
						left: `${hsv.h * 100}%`,
						top: '50%',
						width: '6px',
						height: '24px',
						backgroundColor: 'white',
						border: '1px solid black',
						borderRadius: '2px',
						transform: 'translate(-50%, -50%)',
						pointerEvents: 'none',
					}}
				/>
			</div>

			{/* RGB and Hex inputs */}
			<div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
				<div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
					<span style={{ fontSize: '12px' }}>R:</span>
					<input
						type='number'
						min={0}
						max={255}
						value={rgb.r}
						onChange={e => handleRgbChange('r', e.target.value)}
						style={{ width: '50px' }}
						aria-label='Red'
					/>
				</div>
				<div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
					<span style={{ fontSize: '12px' }}>G:</span>
					<input
						type='number'
						min={0}
						max={255}
						value={rgb.g}
						onChange={e => handleRgbChange('g', e.target.value)}
						style={{ width: '50px' }}
						aria-label='Green'
					/>
				</div>
				<div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
					<span style={{ fontSize: '12px' }}>B:</span>
					<input
						type='number'
						min={0}
						max={255}
						value={rgb.b}
						onChange={e => handleRgbChange('b', e.target.value)}
						style={{ width: '50px' }}
						aria-label='Blue'
					/>
				</div>
				<div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
					<span style={{ fontSize: '12px' }}>Hex:</span>
					<input
						type='text'
						value={hexDraft ?? currentHex}
						onChange={e => handleHexChange(e.target.value)}
						style={{ width: '80px' }}
						aria-label='Hex color'
					/>
				</div>
			</div>

			{/* Preset palette */}
			<div>
				<div style={{ fontSize: '12px', marginBottom: '8px', color: 'var(--text)' }}>Presets:</div>
				<div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
					{PRESET_COLORS.map(preset => (
						<button
							key={preset.value}
							onClick={() => handleHexChange(preset.value)}
							onDoubleClick={() => {
								onSelect(preset.value);
								onClose();
							}}
							title={preset.label}
							aria-label={`Select ${preset.label}`}
							style={{
								width: '24px',
								height: '24px',
								backgroundColor: preset.value,
								borderRadius: '4px',
								border:
									currentHex.toLowerCase() === preset.value.toLowerCase() ? '2px solid white' : '1px solid var(--text)',
								cursor: 'pointer',
								padding: 0,
							}}
						/>
					))}
				</div>
			</div>

			{/* Action buttons */}
			<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: 'auto' }}>
				<Button variant='inline' onClick={onClose} title='Cancel' />
				<Button variant='inline' onClick={handleConfirm} title='Select' />
			</div>
		</div>
	);
};
