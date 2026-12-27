import { getEnumKeys, getRecordKeys } from '@shattered-wilds/commons';
import { CharacterSheet, DerivedStatType, Resource, RESOURCES, StatType } from '@shattered-wilds/d12';
import { Component, type ComponentType, type ReactNode, useEffect, useState } from 'react';

import { ActionsTab } from './actions-tab.js';
import { ArcaneTab } from './arcane-tab.js';
import { CircumstanceChips } from './circumstance-chips.js';
import { CircumstancesTab } from './circumstances-tab.js';
import { DivineTab } from './divine-tab.js';
import { EquipmentTab } from './equipment-tab.js';
import { FeatsTab } from './feats-tab.js';
import { MiscTab } from './misc-tab.js';
import { PersonalityTab } from './personality-tab.js';
import { SheetActions } from './sheet-actions.js';
import { Clickable, ROLL_HINT } from './sheet-fields.js';
import { type Sheet, SheetContext, type SheetState, type SheetTab, type SheetTarget, useSheet } from './sheet-state.js';
import { StatsTab } from './stats-tab.js';

export interface TabProps {
	/** Everything saved for the character, by key. */
	props: Record<string, string>;
}

interface TabDefinition {
	title: string;
	icon: string;
	Content: ComponentType<TabProps>;
	isAvailable?: (characterSheet: CharacterSheet) => boolean;
}

const DebugTab = ({ props }: TabProps) => (
	<div className='debug-section'>
		<ul>
			{Object.entries(props).map(([key, value]) => (
				<li key={key}>
					<code>{key}</code>: {value}
				</li>
			))}
		</ul>
	</div>
);

const isCaster = ({ characterClass }: CharacterSheet): boolean => {
	return StatType.mindAttributes.includes(characterClass.definition.primaryAttribute.name);
};

const isMystic = ({ characterClass }: CharacterSheet): boolean => {
	return StatType.soulAttributes.includes(characterClass.definition.primaryAttribute.name);
};

const TABS: Record<SheetTab, TabDefinition> = {
	stats: { title: 'Stats', icon: 'fa-sitemap', Content: StatsTab },
	circumstances: { title: 'Circumstances', icon: 'fa-sliders', Content: CircumstancesTab },
	feats: { title: 'Feats', icon: 'fa-star', Content: FeatsTab },
	equipment: { title: 'Equipment', icon: 'fa-sword', Content: EquipmentTab },
	actions: { title: 'Actions', icon: 'fa-fist-raised', Content: ActionsTab },
	arcane: { title: 'Arcane', icon: 'fa-magic', Content: ArcaneTab, isAvailable: isCaster },
	divine: { title: 'Divine', icon: 'fa-praying-hands', Content: DivineTab, isAvailable: isMystic },
	personality: { title: 'Personality', icon: 'fa-theater-masks', Content: PersonalityTab },
	misc: { title: 'Misc', icon: 'fa-sticky-note', Content: MiscTab },
	debug: { title: 'Debug', icon: 'fa-bug', Content: DebugTab },
};

interface CharacterViewProps extends Omit<Sheet, 'state' | 'updateState'>, TabProps {
	initialState: SheetState;
	onStateChange: (state: SheetState) => void;
}

export const CharacterView = ({ props, initialState, onStateChange, ...sheet }: CharacterViewProps) => {
	const [state, setState] = useState(initialState);
	useEffect(() => onStateChange(state), [state, onStateChange]);

	const updateState = (changes: Partial<SheetState>) => setState(current => ({ ...current, ...changes }));

	return (
		<SheetContext value={{ ...sheet, state, updateState }}>
			<div className='character-info'>
				<CharacterHeader />
				<DerivedStats />
				<Resources />
				<CircumstanceChips />
			</div>
			<Tabs props={props} />
		</SheetContext>
	);
};

export const NoCharacter = (target: SheetTarget) => (
	<>
		<p>No character data imported yet. Use the Import button to load a character.</p>
		<ImportButton {...target} />
	</>
);

const ImportButton = (target: SheetTarget) => (
	<button type='button' onClick={() => SheetActions.importCharacter(target)}>
		<i className='fas fa-upload'></i> Import
	</button>
);

const CharacterHeader = () => {
	const { parent, actor, characterSheet } = useSheet();
	const { name, race, characterClass, level } = characterSheet;
	const races = [race.primaryRace, race.halfRace].filter(Boolean).join(' / ');

	return (
		<div className='character-header'>
			<div className='character-title'>
				<strong>{name}</strong> - {races} {characterClass.characterClass} (Level {level})
			</div>
			<div className='header-controls'>
				<ImportButton parent={parent} actor={actor} />
				<button type='button' onClick={() => SheetActions.exportCharacter({ parent, actor })}>
					<i className='fas fa-download'></i> Export
				</button>
			</div>
		</div>
	);
};

const DerivedStats = () => {
	const sheet = useSheet();
	const { characterSheet } = sheet;
	const statTree = characterSheet.getStatTree();
	const movement = statTree.getDistance(DerivedStatType.Movement);
	const influenceRange = statTree.getDistance(DerivedStatType.InfluenceRange);
	const initiative = statTree.getModifier(DerivedStatType.Initiative);

	return (
		<div className='derived-stats-row'>
			<DerivedStat name='Size' value={characterSheet.size} />
			<DerivedStat name='Movement' value={movement.value.description} title={movement.description} />
			<DerivedStat name='Influence Range' value={influenceRange.value.description} title={influenceRange.description} />
			<HeaderStat name='Initiative'>
				<Clickable
					className='derived-stat-value clickable'
					title={`${initiative.description} • ${ROLL_HINT}`}
					onClick={modifiers => SheetActions.rollStat(sheet, DerivedStatType.Initiative, modifiers)}
				>
					{initiative.value.description}
					<i className='fas fa-dice-d12 dice-icon'></i>
				</Clickable>
			</HeaderStat>
		</div>
	);
};

const DerivedStat = ({ name, value, title }: { name: string; value: string; title?: string }) => (
	<HeaderStat name={name}>
		<span className='derived-stat-value' title={title ?? `Character ${name.toLowerCase()}: ${value}`}>
			{value}
		</span>
	</HeaderStat>
);

const Resources = () => (
	<div className='resources-row'>
		{getEnumKeys(Resource).map(resource => (
			<ResourceBar key={resource} resource={resource} />
		))}
	</div>
);

const ResourceBar = ({ resource }: { resource: Resource }) => {
	const sheet = useSheet();
	const { fullName, shortCode, color } = RESOURCES[resource];
	const { current, max } = sheet.characterSheet.getResource(resource);
	const progress = max > 0 ? current / max : 0;

	return (
		<div className='resource-bar-container'>
			<span className='resource-label' title={fullName}>
				{shortCode}
			</span>
			<div className='resource-bar'>
				<div className='resource-bar-fill' style={{ width: `${progress * 100}%`, backgroundColor: color }}></div>
				<div className='resource-bar-text'>
					{current}/{max}
				</div>
			</div>
			<button
				type='button'
				className='resource-btn'
				aria-label={`Decrease ${fullName}`}
				onClick={() => SheetActions.changeResource(sheet, resource, -1)}
			>
				<i className='fas fa-minus'></i>
			</button>
			<button
				type='button'
				className='resource-btn'
				aria-label={`Increase ${fullName}`}
				onClick={() => SheetActions.changeResource(sheet, resource, 1)}
			>
				<i className='fas fa-plus'></i>
			</button>
		</div>
	);
};

/** A label with its value below. */
const HeaderStat = ({ name, children }: { name: string; children: ReactNode }) => (
	<div className='derived-stat-item'>
		<span className='derived-stat-label'>{name}</span>
		{children}
	</div>
);

const Tabs = ({ props }: TabProps) => {
	const { characterSheet, state, updateState } = useSheet();
	const tabs = getRecordKeys(TABS).filter(tab => TABS[tab].isAvailable?.(characterSheet) ?? true);
	const activeTab = tabs.includes(state.tab) ? state.tab : 'stats'; // another class might have been imported
	const { Content } = TABS[activeTab];

	return (
		<div className='tabs-container'>
			<div className='tab-buttons'>
				{tabs.map(tab => (
					<button
						key={tab}
						type='button'
						className={`tab-button ${tab === activeTab ? 'active' : ''}`}
						title={TABS[tab].title}
						onClick={() => updateState({ tab })}
					>
						<i className={`fas ${TABS[tab].icon}`}></i>
					</button>
				))}
			</div>
			<TabErrorBoundary key={activeTab}>
				<div className='tab-content'>
					<Content props={props} />
				</div>
			</TabErrorBoundary>
		</div>
	);
};

/** If a tab fails to render, the rest of the sheet can still be used. React already logs the error. */
class TabErrorBoundary extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
	override state = { hasFailed: false };

	static getDerivedStateFromError() {
		return { hasFailed: true };
	}

	override render() {
		if (!this.state.hasFailed) return this.props.children;
		return <p className='tab-empty'>Failed to show this tab. See the console for details.</p>;
	}
}
