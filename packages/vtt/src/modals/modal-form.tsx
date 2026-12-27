import type { FormEvent, ReactNode } from 'react';

interface ModalFormProps {
	submitLabel: string;
	onSubmit: () => void;
	onCancel: () => void;
	/** Shown before the usual ones. */
	extraButtons?: ReactNode;
	children: ReactNode;
}

/** The content of a modal that is a simple form. */
export const ModalForm = ({ submitLabel, onSubmit, onCancel, extraButtons, children }: ModalFormProps) => {
	const handleSubmit = (event: FormEvent) => {
		event.preventDefault();
		onSubmit();
	};

	return (
		<form onSubmit={handleSubmit}>
			<div className='sw-modal__body'>{children}</div>
			<footer className='sw-modal__footer'>
				{extraButtons}
				<button type='button' className='sw-button' onClick={onCancel}>
					Cancel
				</button>
				<button type='submit' className='sw-button sw-button--primary'>
					{submitLabel}
				</button>
			</footer>
		</form>
	);
};
