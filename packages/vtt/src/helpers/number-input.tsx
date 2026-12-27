import { type ComponentProps, type KeyboardEvent, useState } from 'react';

interface NumberInputProps<T> extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'min' | 'max'> {
	value: T;
	/** Cannot be more than 1, or typing the first digit of a larger number would be rejected. */
	min?: number;
	max?: number;
	onChange: (value: T) => void;
}

export const NumberInput = ({ onChange, ...props }: NumberInputProps<number>) => (
	<OptionalNumberInput
		{...props}
		required
		onChange={value => onChange(value!)} // it is not called when empty, as it is required
	/>
);

/**
 * A whole number, that can have a sign. Anything else cannot even be typed.
 * It is not a `type='number'` because some browsers accept any text on those, and do not tell us what was typed.
 */
export const OptionalNumberInput = ({
	value,
	min = -Infinity,
	max = Infinity,
	required = false,
	onChange,
	className = '',
	...inputProps
}: NumberInputProps<number | undefined>) => {
	const [typed, setTyped] = useState<string>(); // kept as is, or a sign would disappear while typing

	const isIncomplete = (text: string) => ONLY_SIGN.test(text) || (required && text === '');
	const isUpToDate = typed !== undefined && (isIncomplete(typed) || TypedNumber.parse(typed) === value);
	const text = isUpToDate ? typed : `${value ?? ''}`;

	const change = (newText: string) => {
		if (!TypedNumber.isAllowed(newText, { min, max })) return;
		setTyped(newText);
		if (!isIncomplete(newText)) onChange(TypedNumber.parse(newText));
	};

	const handleKeyDown = (event: KeyboardEvent) => {
		const step = ARROW_STEPS.get(event.key);
		if (!step) return;
		event.preventDefault(); // or it also moves the cursor
		change(`${(value ?? 0) + step}`);
	};

	return (
		<input
			{...inputProps}
			// blocks the form around it, if there is one
			ref={input => input?.setCustomValidity(ONLY_SIGN.test(text) ? 'Type a number after the sign.' : '')}
			className={`sw-input ${className}`}
			type='text'
			autoComplete='off'
			required={required}
			value={text}
			onChange={event => change(event.target.value.trim())}
			onKeyDown={handleKeyDown}
			onBlur={() => isIncomplete(text) && setTyped(undefined)} // back to the last valid value
		/>
	);
};

const SIGNED_DIGITS = /^[+-]?\d*$/;
const ONLY_SIGN = /^[+-]$/;
const ARROW_STEPS = new Map([
	['ArrowUp', 1],
	['ArrowDown', -1],
]);

const TypedNumber = {
	/** Whether it is a valid number, or the start of one. */
	isAllowed(text: string, { min, max }: { min: number; max: number }): boolean {
		if (!SIGNED_DIGITS.test(text) || (text.startsWith('-') && min >= 0)) return false;
		if (text === '' || ONLY_SIGN.test(text)) return true;
		return min <= Number(text) && Number(text) <= max;
	},

	parse(text: string): number | undefined {
		return text === '' ? undefined : Number(text);
	},
};
