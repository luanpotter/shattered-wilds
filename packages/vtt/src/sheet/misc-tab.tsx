import type { TabProps } from './character-view.js';
import { SheetActions } from './sheet-actions.js';
import { useSheet } from './sheet-state.js';

const PLACEHOLDER = [
	'Use this space for any additional character notes, backstory details,',
	'or other miscellaneous information.',
].join(' ');

export const MiscTab = ({ props: { misc = '' } }: TabProps) => {
	const sheet = useSheet();

	const save = (text: string) => {
		if (text !== misc) void SheetActions.saveMiscNotes(sheet, text);
	};

	return (
		<div className='misc-section'>
			<h3>Misc Notes</h3>
			<textarea
				key={misc} // so that it is reset whenever the saved text changes
				className='misc-textarea'
				aria-label='Misc Notes'
				rows={12}
				placeholder={PLACEHOLDER}
				defaultValue={misc}
				onBlur={event => save(event.target.value.trim())}
			/>
		</div>
	);
};
