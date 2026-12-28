import type { Emoji } from 'emoji-lens';
import React, { useState, useEffect, useRef } from 'react';

import { getEmojiSuggestions, recordEmojiUsage } from '../../utils/emoji';
import { Button } from '../shared/Button';

interface IconSelectionModalProps {
	currentIcon: string | null;
	onSelect: (icon: string) => void;
	onClose: () => void;
}

export const IconSelectionModal: React.FC<IconSelectionModalProps> = ({ currentIcon, onSelect, onClose }) => {
	const [searchQuery, setSearchQuery] = useState(currentIcon ?? '');
	const suggestions = getEmojiSuggestions(searchQuery);
	const [firstSuggestion] = suggestions;
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		inputRef.current?.focus();
		inputRef.current?.select();
	}, []);

	const handleSelect = (selected: Emoji) => {
		recordEmojiUsage(selected);
		onSelect(selected.emoji);
		onClose();
	};

	const handleConfirm = () => {
		if (firstSuggestion) {
			handleSelect(firstSuggestion);
		}
	};

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === 'Enter') {
			handleConfirm();
		}
	};

	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%', minWidth: '320px' }}>
			{/* Search input */}
			<input
				ref={inputRef}
				type='text'
				value={searchQuery}
				onChange={e => setSearchQuery(e.target.value)}
				onKeyDown={handleKeyDown}
				placeholder='Search emojis...'
				autoComplete='off'
				style={{ width: '100%', boxSizing: 'border-box' }}
			/>

			{/* Emoji suggestions */}
			<div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', minHeight: '72px' }}>
				{suggestions.length > 0 ? (
					suggestions.map(suggestion => (
						<button
							key={suggestion.emoji}
							onClick={() => handleSelect(suggestion)}
							title={suggestion.name}
							aria-label={`Select ${suggestion.name}`}
							style={{
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center',
								flex: '1 1 56px',
								height: '56px',
								fontSize: '32px',
								borderRadius: '6px',
								border: '1px solid var(--text)',
								background: 'var(--background-alt)',
								cursor: 'pointer',
								padding: 0,
							}}
						>
							{suggestion.emoji}
						</button>
					))
				) : (
					<div style={{ color: 'var(--text)', opacity: 0.6 }}>No matches found.</div>
				)}
			</div>

			{/* Action buttons */}
			<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: 'auto' }}>
				<Button variant='inline' onClick={onClose} title='Cancel' />
				<Button
					variant='inline'
					onClick={handleConfirm}
					title={firstSuggestion ? `Stamp ${firstSuggestion.emoji}` : 'Stamp'}
					disabled={!firstSuggestion}
				/>
			</div>
		</div>
	);
};
