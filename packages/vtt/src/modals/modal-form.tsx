import { type FormEvent, type ReactNode, useId } from 'react';

import { Button } from './button.js';

interface ModalFormProps {
	submitLabel: string;
	cancelLabel?: string;
	canSubmit?: boolean;
	/** For questions that should not be answered by accident. */
	isCancelFocused?: boolean;
	onSubmit: () => void;
	onCancel: () => void;
	/** Shown apart from the usual ones. */
	extraButtons?: ReactNode;
	children: ReactNode;
}

/** The content of every modal, so that they all look the same. */
export const ModalForm = ({
	submitLabel,
	cancelLabel = 'Cancel',
	canSubmit = true,
	isCancelFocused = false,
	onSubmit,
	onCancel,
	extraButtons,
	children,
}: ModalFormProps) => {
	const handleSubmit = (event: FormEvent) => {
		event.preventDefault();
		onSubmit();
	};

	return (
		<form className='sw-modal' onSubmit={handleSubmit}>
			<div className='sw-modal__body'>{children}</div>
			<footer className='sw-modal__footer'>
				<div className='sw-modal__extra-buttons'>{extraButtons}</div>
				<Button data-autofocus={isCancelFocused || undefined} onClick={onCancel}>
					{cancelLabel}
				</Button>
				<Button type='submit' variant='primary' disabled={!canSubmit}>
					{submitLabel}
				</Button>
			</footer>
		</form>
	);
};

interface ModalSectionProps {
	title: string;
	/** Shown next to the title. */
	actions?: ReactNode;
	children: ReactNode;
}

/** A group of related fields, separated from what is above it. */
export const ModalSection = ({ title, actions, children }: ModalSectionProps) => {
	const titleId = useId();
	return (
		<section className='sw-section' aria-labelledby={titleId}>
			<header className='sw-section__header'>
				<h4 id={titleId}>{title}</h4>
				{actions}
			</header>
			{children}
		</section>
	);
};

/** Shows fields side by side, while they fit. */
export const ModalColumns = ({ children }: { children: ReactNode }) => <div className='sw-columns'>{children}</div>;

export const ModalText = ({ children }: { children: ReactNode }) => <div className='sw-text'>{children}</div>;

interface ModalRowProps {
	label: string;
	/** Shown in smaller text after the label. */
	note?: string;
	variant?: 'total' | 'error';
	/** The value, aligned to the right. */
	children: ReactNode;
}

/** A line of a list of names and values. */
export const ModalRow = ({ label, note, variant, children }: ModalRowProps) => (
	<div className={variant ? `sw-row sw-row--${variant}` : 'sw-row'}>
		<span>
			{label} {note && <small>{note}</small>}
		</span>
		<div className='sw-row__value'>{children}</div>
	</div>
);
