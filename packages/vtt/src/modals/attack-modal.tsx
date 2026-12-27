import { getEnumKeys } from '@shattered-wilds/commons';
import {
	ACTIONS,
	AttackChoices,
	AttackPlan,
	AttackSetups,
	CharacterSheet,
	HEIGHT_INCREMENTS_TOOLTIP,
	PassiveCoverType,
	Ranged,
} from '@shattered-wilds/d12';
import { useState } from 'react';

import { ApplicationV2Instance } from '../foundry-shim.js';
import { CheckBreakdown } from './check-breakdown.js';
import { Checkbox, SelectField, StepperField } from './form-fields.js';
import { ModalColumns, ModalForm, ModalText } from './modal-form.js';
import { ReactModal } from './react-modal.js';

type AttackHandler = (plan: AttackPlan, isPaying: boolean) => Promise<void>;

interface AttackModalOptions {
	parent: ApplicationV2Instance;
	characterSheet: CharacterSheet;
	/** What was clicked to open it. */
	initialChoices: AttackChoices;
	onContinue: AttackHandler;
}

/** Everything about the attack itself. The dice popup, which is the same for all rolls, comes after it. */
export const openAttackModal = async ({
	parent,
	characterSheet,
	initialChoices,
	onContinue,
}: AttackModalOptions): Promise<void> => {
	await ReactModal.open({
		id: 'sw-attack-modal',
		parent,
		title: 'Attack',
		width: 400,
		render: close => {
			const closeAndContinue: AttackHandler = async (plan, isPaying) => {
				close();
				await onContinue(plan, isPaying);
			};
			return (
				<AttackForm
					characterSheet={characterSheet}
					initialChoices={initialChoices}
					onCancel={close}
					onContinue={closeAndContinue}
				/>
			);
		},
	});
};

interface AttackFormProps {
	characterSheet: CharacterSheet;
	initialChoices: AttackChoices;
	onCancel: () => void;
	onContinue: AttackHandler;
}

const AttackForm = ({ characterSheet, initialChoices, onCancel, onContinue }: AttackFormProps) => {
	const [choices, setChoices] = useState(initialChoices);
	const [isPaying, setIsPaying] = useState(true);
	const plan = new AttackPlan(characterSheet, choices);
	const { options, weapon, setup, action, isRanged, range } = plan;

	const update = (changes: Partial<AttackChoices>) => setChoices({ ...choices, ...changes });
	const missing = plan.describeMissing(characterSheet);

	return (
		<ModalForm
			submitLabel='Continue'
			canSubmit={!isPaying || plan.canAfford}
			onSubmit={() => void onContinue(plan, isPaying)}
			onCancel={onCancel}
		>
			<SelectField
				label='Weapon'
				value={`${options.weapons.indexOf(weapon)}`}
				options={options.weapons.map((_, index) => `${index}`)}
				describe={index => options.weapons[Number(index)]!.description}
				onChange={index => update({ weaponIndex: Number(index) })}
			/>
			<ModalColumns>
				<SelectField
					label='Setup'
					value={setup}
					options={options.setups}
					describe={AttackSetups.describe}
					onChange={setup => update({ setup })}
				/>
				<SelectField
					label='Action'
					value={action}
					options={options.actions}
					describe={action => ACTIONS[action].name}
					onChange={action => update({ action })}
				/>
			</ModalColumns>
			{isRanged && (
				<ModalColumns>
					<StepperField
						label='Distance'
						title='How many hexes away the target is'
						min={1}
						value={range}
						onChange={range => update({ range })}
					/>
					<SelectField
						label='Cover'
						value={choices.cover}
						options={getEnumKeys(PassiveCoverType)}
						describe={Ranged.describeCover}
						onChange={cover => update({ cover })}
					/>
					<StepperField
						label='Height'
						title={HEIGHT_INCREMENTS_TOOLTIP}
						value={choices.heightIncrements}
						onChange={heightIncrements => update({ heightIncrements })}
					/>
				</ModalColumns>
			)}

			<ModalText>{plan.traits.join(' · ')}</ModalText>
			<CheckBreakdown check={plan.check} />

			<Checkbox label={plan.payment} error={missing} value={isPaying} onChange={setIsPaying} />
		</ModalForm>
	);
};
