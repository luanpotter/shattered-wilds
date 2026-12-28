import { getRecordKeys } from '@shattered-wilds/commons';
import { CharacterSheet, FeatsSection } from '@shattered-wilds/d12';
import React from 'react';
import {
	FaBolt,
	FaBrain,
	FaBug,
	FaCog,
	FaMagic,
	FaPen,
	FaShieldAlt,
	FaSitemap,
	FaSlidersH,
	FaStar,
	FaSun,
	FaThLarge,
} from 'react-icons/fa';

import { useModals } from '../hooks/useModals';
import { useUIStateFactory } from '../hooks/useUIState';
import { useStore } from '../store';
import { Character } from '../types/ui';

import { CircumstanceChips } from './circumstances/CircumstanceChips';
import { DerivedStatsRowComponent } from './DerivedStatsRowComponent';
import { ResourcesRowComponent } from './ResourcesRowComponent';
import { ActionsSectionComponent } from './sections/ActionsSectionComponent';
import { ArcaneSectionComponent } from './sections/ArcaneSectionComponent';
import { CircumstancesSectionComponent } from './sections/CircumstancesSectionComponent';
import { DebugSection } from './sections/DebugSection';
import { DivineSectionComponent } from './sections/DivineSectionComponent';
import { EquipmentSection } from './sections/EquipmentSection';
import { FeatsSectionComponent } from './sections/FeatsSectionComponent';
import { MiscSectionComponent } from './sections/MiscSectionComponent';
import { PersonalitySectionComponent } from './sections/PersonalitySectionComponent';
import { StatsSectionComponent } from './sections/StatsSectionComponent';
import Block from './shared/Block';
import { Button } from './shared/Button';
import { LabeledCheckbox } from './shared/LabeledCheckbox';
import LabeledInput from './shared/LabeledInput';
import { Tabs } from './shared/Tabs';

type SectionKey =
	| 'stats'
	| 'circumstances'
	| 'feats'
	| 'equipment'
	| 'actions'
	| 'arcane'
	| 'divine'
	| 'personality'
	| 'misc'
	| 'debug';

interface SectionDefinition {
	label: string;
	icon: React.ComponentType<{ size?: number }>;
	Content: React.ComponentType<{ characterId: string }>;
	isAvailable?: (sheet: CharacterSheet) => boolean;
	getWarning?: (sheet: CharacterSheet) => string | undefined;
}

const getFeatsWarning = (sheet: CharacterSheet): string | undefined => {
	return FeatsSection.create(sheet).hasWarnings ? 'Feats have warnings' : undefined;
};

const SECTIONS: Record<SectionKey, SectionDefinition> = {
	stats: {
		label: 'Stats',
		icon: FaSitemap,
		Content: StatsSectionComponent,
		getWarning: sheet => {
			return sheet.getStatTree().root.childrenHaveUnallocatedPoints ? 'Unallocated stat points' : undefined;
		},
	},
	circumstances: { label: 'Circumstances', icon: FaSlidersH, Content: CircumstancesSectionComponent },
	feats: { label: 'Feats', icon: FaStar, Content: FeatsSectionComponent, getWarning: getFeatsWarning },
	equipment: {
		label: 'Equipment',
		icon: FaShieldAlt,
		Content: EquipmentSection,
		getWarning: ({ equipment }) => (equipment.warnings().length > 0 ? 'Equipment has warnings' : undefined),
	},
	actions: { label: 'Actions', icon: FaBolt, Content: ActionsSectionComponent },
	arcane: {
		label: 'Arcane',
		icon: FaMagic,
		Content: ArcaneSectionComponent,
		isAvailable: ({ isCaster }) => isCaster,
	},
	divine: {
		label: 'Divine',
		icon: FaSun,
		Content: DivineSectionComponent,
		isAvailable: ({ isMystic }) => isMystic,
	},
	personality: { label: 'Personality', icon: FaBrain, Content: PersonalitySectionComponent },
	misc: { label: 'Misc', icon: FaPen, Content: MiscSectionComponent },
	debug: { label: 'Debug', icon: FaBug, Content: DebugSection },
};

interface CharacterSheetViewProps {
	character: Character;
	/** Only pages have a tab with all the sections; in modals, only the section scrolls, and not the header. */
	variant: 'page' | 'modal';
}

/** Everything about a character, with what is needed the most always visible at the top. */
export const CharacterSheetView: React.FC<CharacterSheetViewProps> = ({ character, variant }) => {
	const isPage = variant === 'page';
	const characterId = character.id;
	const { useState } = useUIStateFactory(`sheet-${variant}-${characterId}`);
	const [selectedTab, setSelectedTab] = useState<SectionKey | 'all'>('tab', isPage ? 'all' : 'stats');

	const sheet = CharacterSheet.from(character.props);
	const sections = getRecordKeys(SECTIONS).filter(key => SECTIONS[key].isAvailable?.(sheet) ?? true);
	const tabs = [
		...(isPage ? [{ key: 'all' as const, label: 'All', icon: FaThLarge }] : []),
		...sections.map(key => ({
			key,
			label: SECTIONS[key].label,
			icon: SECTIONS[key].icon,
			warning: SECTIONS[key].getWarning?.(sheet),
		})),
	];
	// The class might have changed since it was selected
	const activeTab = tabs.some(({ key }) => key === selectedTab) ? selectedTab : tabs[0]!.key;
	const visibleSections = activeTab === 'all' ? sections.filter(key => key !== 'debug') : [activeTab];

	const modalStyle: React.CSSProperties = { height: '100%', boxSizing: 'border-box', padding: '4px' };
	const modalContentStyle: React.CSSProperties = { flex: 1, minHeight: 0, overflowY: 'auto' };

	return (
		<div style={{ display: 'flex', flexDirection: 'column', ...(!isPage && modalStyle) }}>
			<div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '4px' }}>
				<IdentityRow character={character} sheet={sheet} />
				<DerivedStatsRowComponent characterId={characterId} sheet={sheet} />
				<ResourcesRowComponent character={character} sheet={sheet} />
				<CircumstanceChips character={character} sheet={sheet} onSelect={() => setSelectedTab('circumstances')} />
			</div>

			<Tabs tabs={tabs} activeKey={activeTab} onChange={setSelectedTab} iconSize={16} iconsOnly />

			<div style={isPage ? {} : modalContentStyle}>
				{visibleSections.map(key => {
					const { Content } = SECTIONS[key];
					const content = <Content key={key} characterId={characterId} />;
					// Borders are only needed to tell sections apart
					return activeTab === 'all' ? <Block key={key}>{content}</Block> : content;
				})}
			</div>
		</div>
	);
};

const IdentityRow = ({ character, sheet }: { character: Character; sheet: CharacterSheet }) => {
	const updateCharacterName = useStore(state => state.updateCharacterName);
	const updateCharacterAutomaticMode = useStore(state => state.updateCharacterAutomaticMode);
	const editMode = useStore(state => state.editMode);
	const { openRaceSetupModal, openClassSetupModal, openFeatsSetupModal } = useModals();
	const characterId = character.id;
	const raceAndUpbringing = describeRaceAndUpbringing(sheet);

	const rename = (value: string) => {
		const name = value.trim();
		if (name) updateCharacterName(character, name);
	};

	return (
		<div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
			<LabeledInput variant='inline' label='Name' value={character.props.name} onBlur={rename} disabled={!editMode} />
			<LabeledInput
				variant='inline'
				label='Race'
				value={raceAndUpbringing}
				tooltip={raceAndUpbringing} // it might not fit
				disabled
				onClick={() => openRaceSetupModal({ characterId })}
			/>
			<LabeledInput
				variant='inline'
				label='Class'
				value={sheet.characterClass?.toString() ?? 'None'}
				disabled
				onClick={() => openClassSetupModal({ characterId })}
			/>
			<Button
				variant='inline'
				title='Feats'
				icon={FaCog}
				onClick={() => openFeatsSetupModal({ characterId })}
				warning={editMode ? getFeatsWarning(sheet) : undefined}
			/>
			<LabeledCheckbox
				label='Auto Mode'
				checked={character.automaticMode ?? false}
				onChange={checked => updateCharacterAutomaticMode(character, checked)}
			/>
		</div>
	);
};

const describeRaceAndUpbringing = ({ race, upbringing }: CharacterSheet): string => {
	if (!race && !upbringing) return 'None';
	return `${race ?? 'None'} (${upbringing ?? 'no upbringing'})`;
};
