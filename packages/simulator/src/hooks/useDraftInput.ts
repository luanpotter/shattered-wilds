import { useState } from 'react';

interface DraftInputProps {
	value: string;
	onChange?: ((value: string) => void) | undefined;
	onBlur?: ((value: string) => void) | undefined;
}

/**
 * For inputs that only save on blur (i.e. have no `onChange`), keeps what is being typed as a draft until then.
 * Otherwise, the props are used as is.
 */
export const useDraftInput = ({ value, onChange, onBlur }: DraftInputProps): DraftInputProps => {
	const [draft, setDraft] = useState<string | null>(null);

	if (onChange || !onBlur) {
		return { value, onChange, onBlur };
	}

	const currentValue = draft ?? value;
	const save = () => {
		onBlur(currentValue);
		setDraft(null);
	};
	return { value: currentValue, onChange: setDraft, onBlur: save };
};
