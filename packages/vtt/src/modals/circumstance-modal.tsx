import { Comparing, getRecordValues } from '@shattered-wilds/commons';
import { AppliedCircumstance } from '@shattered-wilds/d12';
import { useId, useState } from 'react';

import { ApplicationV2Instance, showNotification } from '../foundry-shim.js';
import { CircumstanceDefinition, CircumstanceKind } from '../helpers/circumstances.js';
import { processRichText } from '../helpers/rich-text.js';
import { ModalForm } from './modal-form.js';
import { ReactModal } from './react-modal.js';

interface CircumstanceModalOptions<T extends string> {
	parent: ApplicationV2Instance;
	kind: CircumstanceKind<T>;
	existing: AppliedCircumstance<T>[];
}

/** Asks for a circumstance to add; resolves to `undefined` if cancelled. */
export const askForCircumstance = async <T extends string>({
	parent,
	kind: { label, prop, definitions },
	existing,
}: CircumstanceModalOptions<T>): Promise<AppliedCircumstance<T> | undefined> => {
	const existingNames = existing.map(c => c.name);
	const available = getRecordValues(definitions)
		.filter(def => !existingNames.includes(def.name))
		.sort(Comparing.asc(def => def.name, Comparing.text));

	if (available.length === 0) {
		showNotification('warn', `All ${prop} already applied`);
		return undefined;
	}

	return ReactModal.ask<AppliedCircumstance<T>>({
		id: 'sw-circumstance-modal',
		parent,
		title: `Add ${label}`,
		width: 400,
		render: answer => <CircumstanceForm label={label} available={available} onAnswer={answer} />,
	});
};

interface CircumstanceFormProps<T extends string> {
	label: string;
	/** What can be added; cannot be empty. */
	available: CircumstanceDefinition<T>[];
	onAnswer: (circumstance: AppliedCircumstance<T> | undefined) => void;
}

const CircumstanceForm = <T extends string>({ label, available, onAnswer }: CircumstanceFormProps<T>) => {
	const nameId = useId();
	const rankId = useId();
	const [selected, setSelected] = useState(available[0]!);
	const [rank, setRank] = useState('1');

	const { name, ranked, description } = selected;
	const select = (name: string) => setSelected(available.find(def => def.name === name)!);
	const submit = () => onAnswer({ name, rank: ranked ? Number(rank) : 0 });

	return (
		<ModalForm submitLabel='Add' onSubmit={submit} onCancel={() => onAnswer(undefined)}>
			<div className='sw-form-field'>
				<label htmlFor={nameId}>{label}</label>
				<select
					id={nameId}
					className='sw-select'
					data-autofocus
					value={name}
					onChange={event => select(event.target.value)}
				>
					{available.map(def => (
						<option key={def.name} value={def.name}>
							{def.name}
							{def.ranked ? ' ★' : ''}
						</option>
					))}
				</select>
			</div>
			{ranked && (
				<div className='sw-form-field'>
					<label htmlFor={rankId}>Rank</label>
					<input
						id={rankId}
						className='sw-input'
						type='number'
						required
						min={1}
						max={10}
						value={rank}
						onChange={event => setRank(event.target.value)}
					/>
				</div>
			)}
			{/* game text is always safe to render */}
			<div className='sw-panel sw-panel--text' dangerouslySetInnerHTML={{ __html: processRichText(description) }} />
		</ModalForm>
	);
};
