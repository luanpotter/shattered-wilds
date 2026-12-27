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
import { useState } from 'react';

import { ApplicationV2Instance } from '../foundry-shim.js';
import { Checkbox, OptionalNumberField, Select } from './form-fields.js';
import { ModalColumns, ModalForm, ModalRow, ModalSection } from './modal-form.js';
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
	const canUseLuck = BonusDice.canUseLuck(check);

	const [useExtra, setUseExtra] = useState(false);
	const [extraAttribute, setExtraAttribute] = useState(extraAttributes[0]);
	const [useLuck, setUseLuck] = useState(false);
	const [circumstanceModifier, setCircumstanceModifier] = useState<number>();
	const [targetDC, setTargetDC] = useState(initialTargetDC);

	const getAttribute = (name: string) => extraAttributes.find(attribute => attribute.name === name)!;

	const buildRoll = (): DiceRoll => ({
		characterName: characterSheet.name,
		check: addCircumstanceModifier(check, circumstanceModifier ?? 0),
		extra:
			useExtra && extraAttribute
				? { name: extraAttribute.name, value: statTree.valueOf(extraAttribute).value }
				: undefined,
		luck: useLuck ? { value: fortune } : undefined,
		targetDC,
	});

	return (
		<ModalForm submitLabel='Roll' onSubmit={() => void onRoll(buildRoll())} onCancel={onCancel}>
			<div>
				{check.statModifier.breakdown().map(({ name, value }) => (
					<ModalRow key={name} label={name}>
						{value}
					</ModalRow>
				))}
				<ModalRow label='Total' variant='total'>
					{check.modifierValue.description}
				</ModalRow>
			</div>

			<ModalColumns>
				<OptionalNumberField
					label='Circumstance Modifier'
					title='Additional bonus or penalty to the roll'
					placeholder='None'
					value={circumstanceModifier}
					onChange={setCircumstanceModifier}
				/>
				<OptionalNumberField
					label='Target DC'
					title='Difficulty Class to beat, if known'
					placeholder='None'
					min={1}
					value={targetDC}
					onChange={setTargetDC}
				/>
			</ModalColumns>

			{(extraAttribute || canUseLuck) && (
				<ModalSection title='Bonus Dice'>
					{extraAttribute && (
						<ModalColumns>
							<Checkbox
								label='Use Extra Die'
								title='The Extra Die must roll ≤ the selected attribute'
								value={useExtra}
								onChange={setUseExtra}
							/>
							<Select
								aria-label='Attribute'
								value={extraAttribute.name}
								options={extraAttributes.map(({ name }) => name)}
								describe={name => `${name} (${statTree.valueOf(getAttribute(name)).value})`}
								disabled={!useExtra}
								onChange={name => setExtraAttribute(getAttribute(name))}
							/>
						</ModalColumns>
					)}
					{canUseLuck && (
						<Checkbox
							label={`Use Luck Die (Fortune: ${fortune})`}
							title='The Luck Die must roll ≤ Fortune'
							value={useLuck}
							onChange={setUseLuck}
						/>
					)}
				</ModalSection>
			)}
		</ModalForm>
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
