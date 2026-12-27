import {
	Bonus,
	CharacterSheet,
	Check,
	CircumstanceModifier,
	DiceRoll,
	ModifierSource,
	StatHierarchy,
	StatType,
} from '@shattered-wilds/d12';
import { type FormEvent, type ReactNode, useId, useState } from 'react';

import { ApplicationV2Instance } from '../foundry-shim.js';
import { ReactModal } from './react-modal.js';

interface DiceModalOptions {
	parent: ApplicationV2Instance;
	characterSheet: CharacterSheet;
	check: Check;
	targetDC: number | undefined;
	onRoll: (roll: DiceRoll) => Promise<unknown>;
}

export const openDiceModal = async ({
	parent,
	characterSheet,
	check,
	targetDC,
	onRoll,
}: DiceModalOptions): Promise<void> => {
	await ReactModal.open({
		id: 'sw-dice-modal',
		parent,
		title: `Roll ${check.descriptor} Check`,
		width: 400,
		render: close => {
			const rollAndClose = async (roll: DiceRoll) => {
				await onRoll(roll);
				close();
			};
			return (
				<DiceForm
					characterSheet={characterSheet}
					check={check}
					initialTargetDC={targetDC}
					onCancel={close}
					onRoll={rollAndClose}
				/>
			);
		},
	});
};

interface DiceFormProps {
	characterSheet: CharacterSheet;
	check: Check;
	initialTargetDC: number | undefined;
	onCancel: () => void;
	onRoll: (roll: DiceRoll) => Promise<void>;
}

const DiceForm = ({ characterSheet, check, initialTargetDC, onCancel, onRoll }: DiceFormProps) => {
	const statTree = characterSheet.getStatTree();
	const fortune = statTree.valueOf(StatType.Fortune).value;
	const extraAttributes = BonusDice.getExtraAttributes(check);

	const [useExtra, setUseExtra] = useState(false);
	const [extraAttribute, setExtraAttribute] = useState(extraAttributes[0]);
	const [useLuck, setUseLuck] = useState(false);
	const [circumstanceModifier, setCircumstanceModifier] = useState('0');
	const [targetDC, setTargetDC] = useState(initialTargetDC?.toString() ?? '');

	const buildRoll = (): DiceRoll => ({
		characterName: characterSheet.name,
		check: addCircumstanceModifier(check, Number(circumstanceModifier)),
		extra:
			useExtra && extraAttribute
				? { name: extraAttribute.name, value: statTree.valueOf(extraAttribute).value }
				: undefined,
		luck: useLuck ? { value: fortune } : undefined,
		targetDC: targetDC ? Number(targetDC) : undefined,
	});

	const handleSubmit = (event: FormEvent) => {
		event.preventDefault();
		void onRoll(buildRoll());
	};

	return (
		<div className='dice-roll-modal'>
			<form className='dice-roll-form' onSubmit={handleSubmit}>
				<div className='roll-header'>
					<h3>
						{check.descriptor} Check [{check.modifierValue.description}]
					</h3>
					{check.statModifier.breakdown().map(({ name, value }) => (
						<div key={name}>
							<strong>{name}:</strong> {value}
						</div>
					))}
				</div>

				<div className='roll-options'>
					{extraAttribute && (
						<BonusDie label='Use Extra Die' checked={useExtra} onChange={setUseExtra}>
							<AttributeSelect
								options={extraAttributes}
								value={extraAttribute}
								describe={attribute => `${attribute.name} (${statTree.valueOf(attribute).value})`}
								disabled={!useExtra}
								onChange={setExtraAttribute}
							/>
							<small className='help-text'>Extra die must roll ≤ selected attribute</small>
						</BonusDie>
					)}

					{BonusDice.canUseLuck(check) && (
						<BonusDie label='Use Luck Die' checked={useLuck} onChange={setUseLuck}>
							<small className='help-text'>Luck die must roll ≤ Fortune ({fortune})</small>
						</BonusDie>
					)}

					<NumberField
						label='Circumstance Modifier:'
						help='Additional bonus/penalty to the roll'
						value={circumstanceModifier}
						onChange={setCircumstanceModifier}
					/>
					<NumberField
						label='Target DC (optional):'
						help='Difficulty Class to beat'
						placeholder='Leave empty for no target'
						min={1}
						value={targetDC}
						onChange={setTargetDC}
					/>
				</div>

				<div className='modal-actions'>
					<button type='button' className='btn btn-secondary' onClick={onCancel}>
						<i className='fas fa-times'></i> Cancel
					</button>
					<button type='submit' className='btn btn-primary'>
						<i className='fas fa-dice-d12'></i> Roll Dice
					</button>
				</div>
			</form>
		</div>
	);
};

/** Which dice can be added to a check, on top of the usual two. */
const BonusDice = {
	/** The attributes that can be used for the Extra Die: for skills only, any but the skill's own. */
	getExtraAttributes({ statModifier: { statType } }: Check): StatType[] {
		if (!(statType instanceof StatType) || statType.hierarchy !== StatHierarchy.Skill) {
			return [];
		}
		return StatType.attributes.filter(attribute => attribute !== statType.parent);
	},

	/** Luck cannot be used to help itself. */
	canUseLuck({ statModifier: { statType } }: Check): boolean {
		if (!(statType instanceof StatType)) {
			return true;
		}
		return statType !== StatType.LCK && statType.parent !== StatType.LCK;
	},
};

const addCircumstanceModifier = (check: Check, value: number): Check => {
	if (value === 0) {
		return check;
	}
	const modifier = { name: 'CM', source: ModifierSource.Circumstance, value: Bonus.of(value) };
	return check.withAdditionalCM(new CircumstanceModifier(modifier));
};

interface BonusDieProps {
	label: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
	children: ReactNode;
}

const BonusDie = ({ label, checked, onChange, children }: BonusDieProps) => (
	<div className='option-group'>
		<label className='checkbox-container'>
			<input type='checkbox' checked={checked} onChange={event => onChange(event.target.checked)} />
			<span className='checkmark'></span>
			{label}
		</label>
		<div className='sub-option'>{children}</div>
	</div>
);

interface AttributeSelectProps {
	options: StatType[];
	value: StatType;
	describe: (attribute: StatType) => string;
	disabled: boolean;
	onChange: (attribute: StatType) => void;
}

const AttributeSelect = ({ options, value, describe, disabled, onChange }: AttributeSelectProps) => {
	const id = useId();
	const select = (name: string) => onChange(options.find(option => option.name === name)!);

	return (
		<>
			<label htmlFor={id}>Attribute:</label>
			<select id={id} value={value.name} disabled={disabled} onChange={event => select(event.target.value)}>
				{options.map(option => (
					<option key={option.name} value={option.name}>
						{describe(option)}
					</option>
				))}
			</select>
		</>
	);
};

interface NumberFieldProps {
	label: string;
	help: string;
	placeholder?: string;
	min?: number;
	value: string;
	onChange: (value: string) => void;
}

const NumberField = ({ label, help, value, onChange, ...inputProps }: NumberFieldProps) => {
	const id = useId();
	return (
		<div className='option-group'>
			<label htmlFor={id}>{label}</label>
			<input
				id={id}
				type='number'
				step={1}
				value={value}
				onChange={event => onChange(event.target.value)}
				{...inputProps}
			/>
			<small className='help-text'>{help}</small>
		</div>
	);
};
