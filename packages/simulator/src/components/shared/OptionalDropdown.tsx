import LabeledDropdown from './LabeledDropdown';

const NONE = 'None';

/** A dropdown for something that might not be chosen, and that can be cleared. */
export const OptionalDropdown = <T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T | undefined;
	options: readonly T[];
	onChange: (value: T | undefined) => void;
}) => (
	<LabeledDropdown<T | typeof NONE>
		label={label}
		value={value ?? NONE}
		options={[NONE, ...options]}
		onChange={option => onChange(option === NONE ? undefined : option)}
	/>
);
