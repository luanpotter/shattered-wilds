import { getEnumKeys } from '@shattered-wilds/commons';
import {
	ACTIONS,
	AttackChoices,
	AttackPlan,
	AttackSetups,
	CharacterSheet,
	PassiveCoverType,
	Ranged,
} from '@shattered-wilds/d12';
import React from 'react';

import { LabeledCheckbox } from '../shared/LabeledCheckbox';
import LabeledDropdown from '../shared/LabeledDropdown';
import NumberStepper from '../shared/NumberStepper';

interface AttackFieldsProps {
	sheet: CharacterSheet;
	plan: AttackPlan;
	choices: AttackChoices;
	onChange: (choices: AttackChoices) => void;
	isPaying: boolean;
	onChangeIsPaying: (isPaying: boolean) => void;
}

/** Everything that is picked for an attack, both from the sheet and on the map. */
export const AttackFields: React.FC<AttackFieldsProps> = ({
	sheet,
	plan,
	choices,
	onChange,
	isPaying,
	onChangeIsPaying,
}) => {
	const { options, weapon, setup, action, isRanged, range, error } = plan;
	const update = (changes: Partial<AttackChoices>) => onChange({ ...choices, ...changes });
	const missing = plan.describeMissing(sheet);

	return (
		<>
			<LabeledDropdown
				label='Weapon'
				variant='inline'
				value={weapon}
				options={options.weapons}
				describe={weapon => weapon.description}
				onChange={weapon => update({ weaponIndex: options.weapons.indexOf(weapon) })}
			/>
			<div style={{ display: 'flex', gap: '8px' }}>
				<LabeledDropdown
					label='Setup'
					variant='inline'
					value={setup}
					options={options.setups}
					describe={AttackSetups.describe}
					onChange={setup => update({ setup })}
				/>
				<LabeledDropdown
					label='Action'
					variant='inline'
					value={action}
					options={options.actions}
					describe={action => ACTIONS[action].name}
					onChange={action => update({ action })}
				/>
			</div>
			{isRanged && (
				<div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
					<NumberStepper
						label='Distance'
						min={1}
						value={range}
						describe={value => `${value}`}
						onChange={range => update({ range })}
					/>
					<LabeledDropdown
						label='Cover'
						variant='inline'
						value={choices.cover}
						options={getEnumKeys(PassiveCoverType)}
						describe={Ranged.describeCover}
						onChange={cover => update({ cover })}
					/>
					<NumberStepper
						label='Height'
						value={choices.heightIncrements}
						onChange={heightIncrements => update({ heightIncrements })}
					/>
				</div>
			)}
			<div style={{ fontSize: '0.9em' }}>{plan.traits.join(' · ')}</div>
			<div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
				<LabeledCheckbox label={plan.payment} checked={isPaying} onChange={onChangeIsPaying} />
				{missing && <Warning text={missing} />}
			</div>
			{error && <Warning text={error} />}
		</>
	);
};

export const Warning = ({ text }: { text: string }) => (
	<div style={{ color: 'var(--error-color)', fontSize: '0.9em' }}>⚠️ {text}</div>
);
