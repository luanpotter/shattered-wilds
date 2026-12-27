import { type ComponentProps, type KeyboardEvent, type MouseEvent, useId } from 'react';

import { NumberInput } from '../helpers/number-input.js';
import type { ClickModifiers } from './sheet-actions.js';

export const ROLL_HINT = 'Click for modal • Shift+Click for quick roll';

interface ClickableProps extends Omit<ComponentProps<'div'>, 'onClick' | 'onKeyDown' | 'role' | 'tabIndex'> {
	onClick: (modifiers: ClickModifiers) => void;
}

/** A button for things that do not look like one, as Foundry styles every actual `button`. */
export const Clickable = ({ onClick, ...divProps }: ClickableProps) => {
	const handleClick = (event: MouseEvent) => {
		const isFromLink = (event.target as Element).closest('a'); // it already opens its own page
		if (!isFromLink) onClick(event);
	};
	const handleKeyDown = (event: KeyboardEvent) => {
		const isFromChild = event.target !== event.currentTarget; // such as a button inside of it
		if (isFromChild || !['Enter', ' '].includes(event.key)) return;

		event.preventDefault();
		event.stopPropagation(); // or it could also trigger one of Foundry's shortcuts
		onClick(event);
	};
	return <div {...divProps} role='button' tabIndex={0} onClick={handleClick} onKeyDown={handleKeyDown} />;
};

export const TextInput = (props: Omit<ComponentProps<'input'>, 'type' | 'className'>) => (
	<input {...props} type='text' className='sw-input' />
);

interface OptionSelectProps<T> extends Omit<ComponentProps<'select'>, 'value' | 'onChange'> {
	options: readonly T[];
	selectedIndex: number;
	describe: (option: T) => string;
	onChange: (option: T, index: number) => void;
}

/** A dropdown for options of any type, which are identified by their position. */
export const OptionSelect = <T,>({
	options,
	selectedIndex,
	describe,
	onChange,
	className = '',
	...selectProps
}: OptionSelectProps<T>) => {
	const select = (index: number) => onChange(options[index]!, index);
	return (
		<select
			{...selectProps}
			className={`sw-input ${className}`}
			value={selectedIndex}
			onChange={event => select(Number(event.target.value))}
		>
			{options.map((option, index) => (
				<option key={index} value={index}>
					{describe(option)}
				</option>
			))}
		</select>
	);
};

interface HeaderFieldProps {
	label: string;
	title?: string;
}

export const HeaderValue = ({ label, title, value }: HeaderFieldProps & { value: string }) => (
	<div className='header-input'>
		<span className='header-label'>{label}</span>
		<span className='header-value' title={title}>
			{value}
		</span>
	</div>
);

export const HeaderNumber = ({ label, ...inputProps }: HeaderFieldProps & ComponentProps<typeof NumberInput>) => {
	const id = useId();
	return (
		<div className='header-input'>
			<label className='header-label' htmlFor={id}>
				{label}
			</label>
			<NumberInput {...inputProps} id={id} />
		</div>
	);
};

export const HeaderSelect = <T,>({ label, ...selectProps }: HeaderFieldProps & OptionSelectProps<T>) => {
	const id = useId();
	return (
		<div className='header-dropdown'>
			<label className='header-label' htmlFor={id}>
				{label}
			</label>
			<OptionSelect {...selectProps} id={id} />
		</div>
	);
};
