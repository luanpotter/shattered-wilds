import { type ComponentProps, useId, useState } from 'react';

interface FieldProps<T> {
	label: string;
	value: T;
	onChange: (value: T) => void;
}

type InputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange'>;

export const TextField = ({ label, value, onChange, ...inputProps }: FieldProps<string> & InputProps) => {
	const id = useId();
	return (
		<div className='sw-form-field'>
			<label htmlFor={id}>{label}</label>
			<input
				{...inputProps}
				id={id}
				className='sw-input'
				type='text'
				value={value}
				onChange={event => onChange(event.target.value)}
			/>
		</div>
	);
};

export const TextAreaField = ({ label, value, onChange }: FieldProps<string>) => {
	const id = useId();
	return (
		<div className='sw-form-field'>
			<label htmlFor={id}>{label}</label>
			<textarea id={id} className='sw-textarea' value={value} onChange={event => onChange(event.target.value)} />
		</div>
	);
};

/** While what is typed is not a valid number, `onChange` is not called, and the form around it cannot be submitted. */
export const NumberField = ({ label, value, onChange, ...inputProps }: FieldProps<number> & InputProps) => {
	const id = useId();
	const [invalidText, setInvalidText] = useState<string>();

	const handleChange = ({ value: text, validity }: HTMLInputElement) => {
		if (!validity.valid) {
			setInvalidText(text);
			return;
		}
		setInvalidText(undefined);
		onChange(Number(text));
	};

	return (
		<div className='sw-form-field'>
			<label htmlFor={id}>{label}</label>
			<input
				{...inputProps}
				id={id}
				className='sw-input'
				type='number'
				required
				value={invalidText ?? value}
				onChange={event => handleChange(event.target)}
			/>
		</div>
	);
};

interface SelectProps<T extends string> extends Omit<ComponentProps<'select'>, 'value' | 'onChange'> {
	value: T;
	options: readonly T[];
	describe?: (option: T) => string;
	onChange: (value: T) => void;
}

export const Select = <T extends string>({
	value,
	options,
	describe = option => option,
	onChange,
	...selectProps
}: SelectProps<T>) => (
	<select
		{...selectProps}
		className='sw-select'
		value={value}
		onChange={event => onChange(options.find(option => option === event.target.value)!)}
	>
		{options.map(option => (
			<option key={option} value={option}>
				{describe(option)}
			</option>
		))}
	</select>
);

export const SelectField = <T extends string>({ label, ...selectProps }: { label: string } & SelectProps<T>) => {
	const id = useId();
	return (
		<div className='sw-form-field'>
			<label htmlFor={id}>{label}</label>
			<Select {...selectProps} id={id} />
		</div>
	);
};
