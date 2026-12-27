import { getRecordValues } from '@shattered-wilds/commons';
import { AppliedCircumstance } from '@shattered-wilds/d12';
import { Comparing, Ordering } from 'comparrot';
import { useState } from 'react';

import { ApplicationV2Instance, showNotification } from '../foundry-shim.js';
import { CircumstanceDefinition, CircumstanceKind } from '../helpers/circumstances.js';
import { RichText } from '../helpers/rich-text-view.js';
import { NumberField, SelectField } from './form-fields.js';
import { ModalColumns, ModalForm, ModalText } from './modal-form.js';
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
		.sort(Comparing.asc(def => def.name, Ordering.text()));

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
	const [name, setName] = useState(available[0]!.name);
	const [rank, setRank] = useState(1);

	const getDefinition = (name: T) => available.find(def => def.name === name)!;
	const { ranked, description } = getDefinition(name);
	const submit = () => onAnswer({ name, rank: ranked ? rank : 0 });

	return (
		<ModalForm submitLabel='Add' onSubmit={submit} onCancel={() => onAnswer(undefined)}>
			<ModalColumns>
				<SelectField
					label={label}
					data-autofocus
					value={name}
					options={available.map(def => def.name)}
					describe={option => `${option}${getDefinition(option).ranked ? ' ★' : ''}`}
					onChange={setName}
				/>
				{ranked && <NumberField label='Rank' min={1} max={10} value={rank} onChange={setRank} />}
			</ModalColumns>
			<ModalText>
				<RichText text={description} />
			</ModalText>
		</ModalForm>
	);
};
