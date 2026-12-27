import { type ComponentProps, type ReactNode, useId, useState } from 'react';

interface FieldProps<T> {
	label: string;
	value: T;
	onChange: (value: T) => void;
}

type InputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange'>;

const Field = ({ label, id, children }: { label: string; id: string; children: ReactNode }) => (
	<div className='sw-field'>
		<label htmlFor={id}>{label}</label>
		{children}
	</div>
);

export const TextField = ({ label, value, onChange, ...inputProps }: FieldProps<string> & InputProps) => {
	const id = useId();
	return (
		<Field label={label} id={id}>
			<input
				{...inputProps}
				id={id}
				className='sw-input'
				type='text'
				value={value}
				onChange={event => onChange(event.target.value)}
			/>
		</Field>
	);
};

export const TextAreaField = ({ label, value, onChange }: FieldProps<string>) => {
	const id = useId();
	return (
		<Field label={label} id={id}>
			<textarea
				id={id}
				className='sw-input sw-input--multiline'
				value={value}
				onChange={event => onChange(event.target.value)}
			/>
		</Field>
	);
};

export const NumberField = ({ onChange, ...props }: FieldProps<number> & InputProps) => (
	<OptionalNumberField
		{...props}
		required
		onChange={value => onChange(value!)} // it is not called when empty, as that is not valid
	/>
);

/** While what is typed is not a valid number, `onChange` is not called, and the form around it cannot be submitted. */
export const OptionalNumberField = ({
	label,
	value,
	onChange,
	...inputProps
}: FieldProps<number | undefined> & InputProps) => {
	const id = useId();
	const [invalidText, setInvalidText] = useState<string>();

	const handleChange = ({ value: text, validity }: HTMLInputElement) => {
		if (!validity.valid) {
			setInvalidText(text);
			return;
		}
		setInvalidText(undefined);
		onChange(text === '' ? undefined : Number(text));
	};

	return (
		<Field label={label} id={id}>
			<input
				{...inputProps}
				id={id}
				className='sw-input'
				type='number'
				value={invalidText ?? value ?? ''}
				onChange={event => handleChange(event.target)}
			/>
		</Field>
	);
};

export const Checkbox = ({ label, value, onChange, title }: FieldProps<boolean> & { title?: string }) => (
	<label className='sw-checkbox' title={title}>
		<input type='checkbox' checked={value} onChange={event => onChange(event.target.checked)} />
		<span>{label}</span>
	</label>
);

interface CheckboxListProps<T extends string> {
	options: readonly T[];
	selected: T[];
	onChange: (selected: T[]) => void;
}

export const CheckboxList = <T extends string>({ options, selected, onChange }: CheckboxListProps<T>) => {
	const toggle = (option: T, isSelected: boolean) => {
		onChange(isSelected ? [...selected, option] : selected.filter(other => other !== option));
	};
	return (
		<div className='sw-checkbox-list'>
			{options.map(option => (
				<Checkbox
					key={option}
					label={option}
					value={selected.includes(option)}
					onChange={isSelected => toggle(option, isSelected)}
				/>
			))}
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
		className='sw-input'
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
		<Field label={label} id={id}>
			<Select {...selectProps} id={id} />
		</Field>
	);
};
