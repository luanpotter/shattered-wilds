import { AppliedCircumstance, CircumstancesSection, Condition, CONSEQUENCES } from '@shattered-wilds/d12';
import { type KeyboardEvent, useState } from 'react';

import { CircumstanceKind, CONDITION_KIND, CONSEQUENCE_KIND } from '../helpers/circumstances.js';
import { RichText } from '../helpers/rich-text-view.js';
import { SheetActions } from './sheet-actions.js';
import { TextInput } from './sheet-fields.js';
import { useSheet } from './sheet-state.js';

const CONDITION_ICONS: Record<Condition, string> = {
	[Condition.Blessed]: 'fa-sun',
	[Condition.Blinded]: 'fa-eye-slash',
	[Condition.Distracted]: 'fa-dizzy',
	[Condition.Distraught]: 'fa-heart-broken',
	[Condition.Frightened]: 'fa-ghost',
	[Condition.Immobilized]: 'fa-chain',
	[Condition.Incapacitated]: 'fa-skull',
	[Condition.OffGuard]: 'fa-shield-slash',
	[Condition.Prone]: 'fa-person-falling',
	[Condition.Silenced]: 'fa-volume-mute',
	[Condition.Unconscious]: 'fa-bed',
};

export const CircumstancesTab = () => {
	const { characterSheet } = useSheet();
	const { conditions, consequences, otherCircumstances } = CircumstancesSection.create({ characterSheet });

	return (
		<>
			<RestButtons />
			<hr />
			<CircumstanceCards
				kind={CONDITION_KIND}
				circumstances={conditions}
				getIcon={condition => CONDITION_ICONS[condition]}
			/>
			<hr />
			<CircumstanceCards
				kind={CONSEQUENCE_KIND}
				circumstances={consequences}
				describeRank={({ name, rank }) => CONSEQUENCES[name].descriptionForRank?.(rank)}
			/>
			<hr />
			<OtherCircumstances circumstances={otherCircumstances} />
		</>
	);
};

const RestButtons = () => {
	const sheet = useSheet();
	return (
		<div className='rest-buttons'>
			<button type='button' className='rest-button' onClick={() => SheetActions.endTurn(sheet)}>
				<i className='fas fa-hourglass-end'></i> End Turn
			</button>
			<button type='button' className='rest-button' onClick={() => SheetActions.shortRest(sheet)}>
				<i className='fas fa-coffee'></i> Short Rest
			</button>
			<button type='button' className='rest-button' onClick={() => SheetActions.longRest(sheet)}>
				<i className='fas fa-moon'></i> Long Rest
			</button>
		</div>
	);
};

interface CircumstanceCardsProps<T extends string> {
	kind: CircumstanceKind<T>;
	circumstances: AppliedCircumstance<T>[];
	getIcon?: (name: T) => string;
	describeRank?: (circumstance: AppliedCircumstance<T>) => string | undefined;
}

const CircumstanceCards = <T extends string>({ circumstances, ...cardProps }: CircumstanceCardsProps<T>) => {
	const sheet = useSheet();
	const { kind } = cardProps;

	return (
		<>
			<div className='circumstances-section-header'>
				<h3>{kind.label}s</h3>
				<button
					type='button'
					className='add-circumstance-btn'
					title={`Add ${kind.label}`}
					onClick={() => SheetActions.addCircumstance(sheet, kind)}
				>
					<i className='fas fa-plus'></i>
				</button>
			</div>
			<div className='circumstance-cards'>
				{circumstances.map(circumstance => (
					<CircumstanceCard key={circumstance.name} {...cardProps} circumstance={circumstance} />
				))}
				{circumstances.length === 0 && <div className='no-circumstances'>No {kind.prop}</div>}
			</div>
		</>
	);
};

interface CircumstanceCardProps<T extends string> extends Omit<CircumstanceCardsProps<T>, 'circumstances'> {
	circumstance: AppliedCircumstance<T>;
}

const CircumstanceCard = <T extends string>({
	kind,
	circumstance,
	getIcon,
	describeRank,
}: CircumstanceCardProps<T>) => {
	const sheet = useSheet();
	const { name, rank } = circumstance;
	const { ranked, description } = kind.definitions[name];
	const rankDescription = ranked && describeRank?.(circumstance);
	const adjustRank = (delta: number) => SheetActions.adjustCircumstanceRank(sheet, kind, { name, delta });

	return (
		<div className='circumstance-card'>
			<div className='circumstance-card-header'>
				{getIcon && <i className={`fas ${getIcon(name)}`}></i>}
				<span className='circumstance-card-title'>
					{name}
					{ranked && ` (${rank})`}
				</span>
				<button
					type='button'
					className='circumstance-remove-btn'
					title='Remove'
					onClick={() => SheetActions.removeCircumstance(sheet, kind, name)}
				>
					<i className='fas fa-times'></i>
				</button>
			</div>
			{ranked && (
				<div className='circumstance-rank-controls'>
					<button
						type='button'
						className='resource-btn'
						aria-label={`Decrease ${name} rank`}
						onClick={() => adjustRank(-1)}
					>
						<i className='fas fa-minus'></i>
					</button>
					<span>Rank: {rank}</span>
					<button
						type='button'
						className='resource-btn'
						aria-label={`Increase ${name} rank`}
						onClick={() => adjustRank(1)}
					>
						<i className='fas fa-plus'></i>
					</button>
				</div>
			)}
			{rankDescription && <div className='circumstance-rank-description'>{rankDescription}</div>}
			<RichText className='circumstance-card-body' text={description.firstParagraph()} />
		</div>
	);
};

const OtherCircumstances = ({ circumstances }: { circumstances: string[] }) => {
	const sheet = useSheet();
	const [added, setAdded] = useState('');

	const add = () => {
		const circumstance = added.trim();
		if (!circumstance) return;
		setAdded('');
		void SheetActions.addOtherCircumstance(sheet, circumstance);
	};
	const remove = (index: number, circumstance: string) => {
		void SheetActions.removeOtherCircumstance(sheet, index, circumstance);
	};
	const update = (index: number, from: string, to: string) => {
		if (from === to) return;
		if (!to) return remove(index, from);
		void SheetActions.updateOtherCircumstance(sheet, index, { from, to });
	};

	return (
		<>
			<div className='circumstances-section-header'>
				<h3>Other Circumstances</h3>
			</div>
			<div className='other-circumstances'>
				<div className='other-circumstance-row'>
					<TextInput
						placeholder='Add new circumstance...'
						aria-label='New circumstance'
						value={added}
						onChange={event => setAdded(event.target.value)}
						onKeyDown={event => onEnter(event, add)}
					/>
					<button type='button' className='add-circumstance-btn' title='Add circumstance' onClick={add}>
						<i className='fas fa-plus'></i>
					</button>
				</div>
				{circumstances.map((circumstance, index) => (
					<div
						key={`${index}-${circumstance}`} // so that the input is reset whenever the saved text changes
						className='other-circumstance-row'
					>
						<TextInput
							aria-label={`Circumstance ${index + 1}`}
							defaultValue={circumstance}
							onBlur={event => update(index, circumstance, event.target.value.trim())}
							onKeyDown={event => onEnter(event, () => event.currentTarget.blur())}
						/>
						<button
							type='button'
							className='circumstance-remove-btn'
							title='Remove circumstance'
							onClick={() => remove(index, circumstance)}
						>
							<i className='fas fa-trash'></i>
						</button>
					</div>
				))}
			</div>
		</>
	);
};

const onEnter = (event: KeyboardEvent, run: () => void): void => {
	if (event.key !== 'Enter') return;
	event.preventDefault(); // Foundry sheets are forms, which this would submit
	run();
};
