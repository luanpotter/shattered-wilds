import {
	ActionRow,
	ActionRowBox,
	ActionRowCheckBox,
	ActionRowCost,
	ActionRowVariableBox,
	ARCANE_SCHOOLS,
	RESOURCES,
} from '@shattered-wilds/d12';
import { Fragment, useState } from 'react';

import { NumberInput } from '../helpers/number-input.js';
import { RichText } from '../helpers/rich-text-view.js';
import { useIsCut } from '../helpers/use-is-cut.js';
import { type ClickModifiers, SheetActions } from './sheet-actions.js';
import { Clickable, ROLL_HINT } from './sheet-fields.js';
import { useSheet } from './sheet-state.js';

interface ActionRowViewProps {
	row: ActionRow;
	/** Called when the value typed in one of the boxes changes; only spells have those. */
	onVariableChange?: (key: string, value: number) => void;
}

/** An action, spell or divine channeling. */
export const ActionRowView = ({ row, onVariableChange }: ActionRowViewProps) => {
	const { cost, title, boxes } = row;
	return (
		<div className='action-item'>
			{cost && cost.actionCosts.length > 0 && <CostBox cost={cost} actionName={title} />}
			<ActionDetails row={row} />
			{boxes.map(box => (
				<div key={box.key} className='action-parameter'>
					<ParameterBox box={box} onChange={value => onVariableChange?.(box.key, value)} />
				</div>
			))}
		</div>
	);
};

/** Expands when clicked, if there is anything else to show. */
const ActionDetails = ({ row: { title, traits, description } }: { row: ActionRow }) => {
	const [isExpanded, setIsExpanded] = useState(false);
	const { isCut, ref } = useIsCut();

	const content = (
		<>
			<div className='action-header'>
				<div className='action-name-traits'>
					<span className='action-name'>{title}</span>
					{traits.map(trait => (
						<span key={trait} className={Object.hasOwn(ARCANE_SCHOOLS, trait) ? 'school' : 'trait'}>
							{trait}
						</span>
					))}
				</div>
			</div>
			{isExpanded ? (
				<RichText key='full' className='action-description' text={description} />
			) : (
				<RichText
					key='summary'
					ref={ref}
					className='action-description collapsed'
					text={description.firstParagraph()}
				/>
			)}
		</>
	);

	const canExpand = isExpanded || isCut || description.hasMoreParagraphs();
	if (!canExpand) return <div className='action-details'>{content}</div>;

	return (
		<Clickable
			className='action-details clickable'
			title={isExpanded ? 'Click to show less' : 'Click to show the full description'}
			aria-expanded={isExpanded}
			onClick={() => setIsExpanded(!isExpanded)}
		>
			{content}
		</Clickable>
	);
};

export const CostBox = ({ cost, actionName }: { cost: ActionRowCost; actionName: string }) => {
	const sheet = useSheet();
	const { actionCosts, canAfford } = cost;
	const costs = actionCosts.map(({ resource, amount }) => ({
		text: `${amount} ${RESOURCES[resource].shortCode}`,
		isInsufficient: sheet.characterSheet.getResource(resource).current < amount,
	}));

	return (
		<Clickable
			className='action-cost-box clickable'
			title={costs.map(({ text }) => text).join('\n')}
			onClick={() => SheetActions.consumeResources(sheet, { costs: actionCosts, actionName })}
		>
			<div className={`action-cost-title ${canAfford ? '' : 'insufficient'}`}>COST</div>
			{costs.map(({ text, isInsufficient }) => (
				<div key={text} className={`action-cost-value ${isInsufficient ? 'insufficient' : ''}`}>
					{text}
				</div>
			))}
		</Clickable>
	);
};

const ParameterBox = ({ box, onChange }: { box: ActionRowBox; onChange: (value: number) => void }) => {
	const { labels, tooltip, data } = box;

	if (data instanceof ActionRowCheckBox) {
		return <CheckBox box={box} data={data} />;
	}

	if (data instanceof ActionRowVariableBox) {
		return (
			<div className='parameter-box value-parameter' title={tooltip}>
				<ParameterTitle labels={labels} />
				<div className='augmentation-input-row'>
					<NumberInput
						className='augmentation-input'
						aria-label={labels.join(' ')}
						min={1}
						value={data.inputValue}
						onChange={onChange}
					/>
					<span className='augmentation-equals'> = </span>
					<span className='augmentation-bonus'>{data.value.description}</span>
				</div>
			</div>
		);
	}

	return (
		<div className='parameter-box value-parameter' title={tooltip}>
			<ParameterTitle labels={labels} />
			<div className='parameter-value'>{data.value.description}</div>
		</div>
	);
};

const CheckBox = ({ box, data }: { box: ActionRowBox; data: ActionRowCheckBox }) => {
	const sheet = useSheet();
	const { check, targetDC, errors, attack } = data;
	const { weaponIndex } = sheet.state.actions;
	const [error] = errors; // it can still be rolled, and the attack popup switches to a weapon that works
	const errorClass = error ? 'action-box-error' : '';
	const value = check.statModifier.value.description + (targetDC === undefined ? '' : ` | DC ${targetDC}`);

	const roll = (modifiers: ClickModifiers) => {
		if (attack) return SheetActions.attack(sheet, { weaponIndex, ...attack }, modifiers);
		return SheetActions.roll(sheet, check, modifiers, targetDC);
	};

	return (
		<Clickable
			className='parameter-box check-parameter'
			title={`${error?.tooltip ?? box.tooltip}\n${ROLL_HINT}`}
			onClick={roll}
		>
			<ParameterTitle labels={error ? [error.title] : box.labels} className={errorClass} />
			<div className={`parameter-value ${errorClass}`}>
				{error?.text ?? value} <i className='fas fa-dice-d12 dice-icon'></i>
			</div>
		</Clickable>
	);
};

const ParameterTitle = ({ labels, className = '' }: { labels: string[]; className?: string }) => (
	<>
		{labels.map(label => (
			<Fragment key={label}>
				<span className={`parameter-title ${className}`}>{label}</span>
				<br />
			</Fragment>
		))}
	</>
);
