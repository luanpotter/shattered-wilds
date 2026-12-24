import {
	DistanceInput,
	DropdownInput,
	FixedBonusInput,
	FixedDistanceInput,
	NumberInput,
	ResourceInput,
	SectionInput,
} from '@shattered-wilds/d12';

/**
 * Compares objects (e.g. Armor, Shield, WeaponModeOption) by their contents, and anything else by value.
 */
const isSameOption = (option: unknown, current: unknown): boolean => {
	if (!option || typeof option !== 'object') {
		return option === current;
	}
	try {
		return JSON.stringify(option) === JSON.stringify(current);
	} catch {
		// If JSON fails, fall back to reference equality
		return option === current;
	}
};

/**
 * Prepares a SectionInput for rendering in the VTT template.
 * Returns a generic data structure that can be rendered by the template.
 */
export function prepareInputForTemplate(input: SectionInput): Record<string, unknown> {
	if (input instanceof FixedDistanceInput) {
		return {
			type: 'fixed',
			key: input.key,
			label: input.label,
			tooltip: input.tooltip,
			value: input.getAsString(),
		};
	}

	if (input instanceof FixedBonusInput) {
		return {
			type: 'fixed',
			key: input.key,
			label: input.label,
			tooltip: input.tooltip,
			value: input.getAsString(),
		};
	}

	if (input instanceof ResourceInput) {
		// Resources are not shown in VTT since they're already in the main section
		// and the VTT character sheet has limited space
		return {
			type: 'resource',
			key: input.key,
			resource: input.resource,
			hidden: true,
		};
	}

	if (input instanceof NumberInput) {
		return {
			type: 'number',
			key: input.key,
			label: input.label,
			tooltip: input.tooltip,
			value: input.getter(),
		};
	}

	if (input instanceof DistanceInput) {
		return {
			type: 'number',
			key: input.key,
			label: input.label,
			tooltip: input.tooltip,
			value: input.getter().value,
		};
	}

	if (input instanceof DropdownInput) {
		const currentValue = input.getter();
		const options = input.options.map((option, index) => ({
			value: index,
			label: input.describe(option),
			selected: isSameOption(option, currentValue),
		}));

		return {
			type: 'dropdown',
			key: input.key,
			label: input.label,
			tooltip: input.tooltip,
			options,
		};
	}

	// Fallback for unknown input types
	console.warn(`Unknown input type: ${input.constructor.name}`);
	return {
		type: 'unknown',
		key: input.key,
		label: 'label' in input ? (input as { label: string }).label : 'Unknown',
		value: 'Unknown input type',
	};
}
