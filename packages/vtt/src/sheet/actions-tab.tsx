import { getEnumKeys } from '@shattered-wilds/commons';
import {
	ActionsSection,
	ActionType,
	DropdownInput,
	FixedInput,
	ResourceInput,
	SectionInput,
	TextInput,
} from '@shattered-wilds/d12';

import { ActionInputs, isSameOption } from './action-inputs.js';
import { ActionRowView } from './action-row-view.js';
import { HeaderNumber, HeaderSelect, HeaderValue } from './sheet-fields.js';
import { type ActionsState, useSheet } from './sheet-state.js';

const ACTION_TYPE_ICONS: Record<ActionType, string> = {
	[ActionType.Movement]: 'fa-running',
	[ActionType.Attack]: 'fa-fist-raised',
	[ActionType.Defense]: 'fa-shield',
	[ActionType.Support]: 'fa-hand-holding',
	[ActionType.Heroic]: 'fa-star',
	[ActionType.Meta]: 'fa-cog',
};

export const ActionsTab = () => {
	const { actor, characterSheet, state, updateState } = useSheet();
	const { equipment } = characterSheet;
	const { tab, showAll } = state.actions;
	const update = (changes: Partial<ActionsState>) => updateState({ actions: { ...state.actions, ...changes } });

	const { tabs } = ActionsSection.create({
		characterId: actor.id,
		characterSheet,
		showAll,
		inputValues: ActionInputs.toValues(state.actions, equipment),
		update: values => update(ActionInputs.fromValues(values, equipment)),
	});
	const { actions, inputs } = tabs[tab];
	const visibleInputs = inputs.filter(input => !(input instanceof ResourceInput)); // they are always at the top

	return (
		<div className='actions-section'>
			<div className='actions-header'>
				<h3>Actions</h3>
				<label className='actions-show-all' title='Show actions regardless of cost or selection requirements'>
					<input type='checkbox' checked={showAll} onChange={event => update({ showAll: event.target.checked })} />
					Show All
				</label>
			</div>

			<div className='actions-tabs'>
				{getEnumKeys(ActionType).map(type => (
					<button
						key={type}
						type='button'
						className={`actions-tab-button ${type === tab ? 'active' : ''}`}
						onClick={() => update({ tab: type })}
					>
						<i className={`fas ${ACTION_TYPE_ICONS[type]}`}></i> {type}
					</button>
				))}
			</div>

			<div className='actions-content'>
				{visibleInputs.length > 0 && (
					<div className='actions-header-section'>
						<div className='actions-header-controls'>
							{visibleInputs.map(input => (
								<ActionInput key={input.key} input={input} />
							))}
						</div>
					</div>
				)}
				<hr className='actions-divider' />
				{actions.map(action => (
					<ActionRowView key={action.slug} row={action} />
				))}
				{actions.length === 0 && <p className='tab-empty'>No actions available for this category.</p>}
			</div>
		</div>
	);
};

const ActionInput = ({ input }: { input: SectionInput }) => {
	const { label, tooltip } = input;

	if (input instanceof FixedInput) {
		return <HeaderValue label={label} title={tooltip} value={input.getAsString()} />;
	}
	if (input instanceof TextInput) {
		return (
			<HeaderNumber
				label={label}
				title={tooltip}
				value={Number(input.getAsRaw())}
				onChange={value => input.setFromString(`${value}`)}
			/>
		);
	}
	if (input instanceof DropdownInput) {
		const { options, describe, getter, setter } = input;
		const selected = getter();
		return (
			<HeaderSelect
				label={label}
				title={tooltip}
				options={options}
				selectedIndex={options.findIndex(option => isSameOption(option, selected))}
				describe={describe}
				onChange={setter}
			/>
		);
	}
	throw new Error(`Unknown input type: ${input.constructor.name}`);
};
