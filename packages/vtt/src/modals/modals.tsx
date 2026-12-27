import { useId, useState } from 'react';

import { ApplicationV2Instance } from '../foundry-shim.js';
import { ModalForm } from './modal-form.js';
import { ReactModal } from './react-modal.js';

interface ConfirmOptions {
	parent: ApplicationV2Instance;
	title: string;
	message: string;
}

export const confirmAction = async ({ parent, title, message }: ConfirmOptions): Promise<boolean> => {
	const confirmed = await ReactModal.ask<boolean>({
		id: 'sw-confirm-modal',
		parent,
		title,
		width: 400,
		render: answer => <Confirmation message={message} onAnswer={answer} />,
	});
	return confirmed ?? false;
};

const Confirmation = ({ message, onAnswer }: { message: string; onAnswer: (confirmed: boolean) => void }) => (
	<>
		<p>{message}</p>
		<footer className='sw-modal__footer'>
			<button type='button' className='sw-button sw-button--primary' onClick={() => onAnswer(true)}>
				Yes
			</button>
			<button type='button' className='sw-button' data-autofocus onClick={() => onAnswer(false)}>
				No
			</button>
		</footer>
	</>
);

interface PromptOptions {
	parent: ApplicationV2Instance;
	title: string;
	label: string;
}

/** Asks for a text; resolves to `undefined` if cancelled or blank. */
export const promptText = async ({ parent, title, label }: PromptOptions): Promise<string | undefined> => {
	const text = await ReactModal.ask<string>({
		id: 'sw-prompt-modal',
		parent,
		title,
		width: 400,
		render: answer => <TextPrompt label={label} onAnswer={answer} />,
	});
	return text?.trim() || undefined;
};

const TextPrompt = ({ label, onAnswer }: { label: string; onAnswer: (text: string | undefined) => void }) => {
	const id = useId();
	const [text, setText] = useState('');

	return (
		<ModalForm submitLabel='OK' onSubmit={() => onAnswer(text)} onCancel={() => onAnswer(undefined)}>
			<div className='sw-form-field'>
				<label htmlFor={id}>{label}</label>
				<input
					id={id}
					className='sw-input'
					type='text'
					data-autofocus
					value={text}
					onChange={event => setText(event.target.value)}
				/>
			</div>
		</ModalForm>
	);
};
