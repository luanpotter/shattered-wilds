import { type ComponentProps, type ReactNode, useId } from 'react';

import { NumberInput, OptionalNumberInput } from '../helpers/number-input.js';
import { Button } from './button.js';
import { ModalColumns } from './modal-form.js';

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

export const NumberField = ({ label, ...inputProps }: { label: string } & ComponentProps<typeof NumberInput>) => {
	const id = useId();
	return (
		<Field label={label} id={id}>
			<NumberInput {...inputProps} id={id} />
		</Field>
	);
};

export const OptionalNumberField = ({
	label,
	...inputProps
}: { label: string } & ComponentProps<typeof OptionalNumberInput>) => {
	const id = useId();
	return (
		<Field label={label} id={id}>
			<OptionalNumberInput {...inputProps} id={id} />
		</Field>
	);
};

type StepperFieldProps = { label: string } & Omit<ComponentProps<typeof NumberInput>, 'max'>;

/** A number with buttons to change it by 1. */
export const StepperField = ({ label, value, min = -Infinity, onChange, ...inputProps }: StepperFieldProps) => {
	const id = useId();
	return (
		<Field label={label} id={id}>
			<ModalColumns>
				<Button
					icon='fa-minus'
					aria-label={`Decrease ${label}`}
					disabled={value <= min}
					onClick={() => onChange(value - 1)}
				/>
				<NumberInput {...inputProps} id={id} min={min} value={value} onChange={onChange} />
				<Button icon='fa-plus' aria-label={`Increase ${label}`} onClick={() => onChange(value + 1)} />
			</ModalColumns>
		</Field>
	);
};

interface CheckboxProps extends FieldProps<boolean> {
	title?: string;
	/** Shown after the label. */
	error?: string | undefined;
}

export const Checkbox = ({ label, value, onChange, title, error }: CheckboxProps) => (
	<label className='sw-checkbox' title={title}>
		<input type='checkbox' checked={value} onChange={event => onChange(event.target.checked)} />
		<span>{label}</span>
		{error && <span className='sw-checkbox__error'>{error}</span>}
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
