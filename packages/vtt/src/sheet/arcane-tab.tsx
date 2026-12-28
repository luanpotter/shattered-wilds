import { getEnumKeys } from '@shattered-wilds/commons';
import {
	ArcaneSection,
	ArcaneSectionDefaults,
	ArcaneSpellComponentOption,
	ArcaneSpellComponentType,
	CharacterSheet,
	Distance,
} from '@shattered-wilds/d12';

import { RichText } from '../helpers/rich-text-view.js';
import { ActionRowView, CostBox } from './action-row-view.js';
import { SheetActions } from './sheet-actions.js';
import { Clickable, HeaderNumber, HeaderSelect, HeaderValue, OptionSelect, ROLL_HINT } from './sheet-fields.js';
import { type ArcaneState, useSheet } from './sheet-state.js';

const SPELL_NAME = 'Fundamental Arcane Spell';

export const ArcaneTab = () => {
	const { characterSheet, state, updateState } = useSheet();
	const { arcane } = state;
	const { componentIndexes, augmentationValues } = arcane;
	const update = (changes: Partial<ArcaneState>) => updateState({ arcane: { ...arcane, ...changes } });

	const section = useArcaneSection();
	const { baseModifier, influenceRange, combinedModifier } = section;

	return (
		<div className='actions-section'>
			<div className='actions-header-section'>
				<div className='actions-header-controls'>
					<HeaderValue label='Base Mod' title={baseModifier.description} value={baseModifier.value.description} />
					<HeaderValue label='Range Inc' title={influenceRange.description} value={influenceRange.value.description} />
					<HeaderNumber label='Target (Hexes)' min={0} value={arcane.range} onChange={range => update({ range })} />
					<HeaderValue
						label='Combined Mod'
						title={combinedModifier.description}
						value={combinedModifier.value.description}
					/>
				</div>
				<div className='actions-header-controls'>
					{getEnumKeys(ArcaneSpellComponentType).map(type => {
						const options = ArcaneSection.getComponentsForFlavor(characterSheet)[type];
						if (!options) return null;
						return (
							<HeaderSelect
								key={type}
								label={type}
								options={options}
								selectedIndex={getComponentIndex(characterSheet, options, componentIndexes[type])}
								describe={component => component.name}
								onChange={(_, index) => update({ componentIndexes: { ...componentIndexes, [type]: index } })}
							/>
						);
					})}
				</div>
				{section.componentWarnings.map(warning => (
					<div key={warning} className='arcane-warning'>
						⚠️ {warning}
					</div>
				))}
			</div>

			<hr className='actions-divider' />
			<FundamentalSpell section={section} update={update} />

			<div className='actions-content'>
				{section.spells.map(spell => (
					<ActionRowView
						key={spell.slug}
						row={spell}
						onVariableChange={(key, value) => {
							const values = { ...augmentationValues[spell.slug], [key]: value };
							update({ augmentationValues: { ...augmentationValues, [spell.slug]: values } });
						}}
					/>
				))}
			</div>
		</div>
	);
};

const useArcaneSection = (): ArcaneSection => {
	const { actor, characterSheet, state } = useSheet();
	const { arcane } = state;
	const { castingTime } = arcane;

	const components = ArcaneSection.getComponentsForFlavor(characterSheet);
	const getComponent = (type: ArcaneSpellComponentType): ArcaneSpellComponentOption | null => {
		const options = components[type] ?? [];
		return options[getComponentIndex(characterSheet, options, arcane.componentIndexes[type])] ?? null;
	};
	const focusCosts = ArcaneSection.getFocusCostOptions({ sheet: characterSheet, castingTime });

	return ArcaneSection.create({
		characterId: actor.id,
		sheet: characterSheet,
		inputValues: {
			selectedRange: Distance.of(arcane.range),
			selectedSchool: arcane.school,
			selectedAttackOption: arcane.attackOption,
			selectedCastingTime: castingTime,
			selectedFocusCost:
				focusCosts[getValidIndex(focusCosts, arcane.focusCostIndex)] ?? ArcaneSectionDefaults.INITIAL_FOCUS_COST,
			selectedSomaticComponent: getComponent(ArcaneSpellComponentType.Somatic),
			selectedVerbalComponent: getComponent(ArcaneSpellComponentType.Verbal),
			selectedFocalComponent: getComponent(ArcaneSpellComponentType.Focal),
			spellAugmentationValues: arcane.augmentationValues,
		},
	});
};

/** Falls back to the first option if there are now less of them, such as after changing the casting time. */
const getValidIndex = (options: readonly unknown[], index: number): number => (index < options.length ? index : 0);

/** Falls back to the default if none was selected, or if there are now less of them, such as after unequipping an item. */
const getComponentIndex = (
	characterSheet: CharacterSheet,
	options: readonly ArcaneSpellComponentOption[],
	index: number | undefined,
): number => {
	if (index !== undefined && index < options.length) return index;
	return ArcaneSectionDefaults.getComponentIndex(characterSheet, options);
};

interface FundamentalSpellProps {
	section: ArcaneSection;
	update: (changes: Partial<ArcaneState>) => void;
}

const FundamentalSpell = ({ section, update }: FundamentalSpellProps) => {
	const sheet = useSheet();
	const { castingTime, focusCostIndex, school, attackOption } = sheet.state.arcane;
	const { castingTimeOptions, focusCostOptions, schoolOptions, attackOptions, fundamentalCheck } = section;
	const { statModifier } = fundamentalCheck;

	return (
		<div className='action-item'>
			<CostBox cost={section.fundamentalSpellCost} actionName={SPELL_NAME} />

			<div className='action-details'>
				<div className='action-header'>
					<span className='action-name'>{SPELL_NAME}</span>
				</div>
				<RichText className='action-description' text={section.fundamentalDescription} />
			</div>

			<div className='action-parameter'>
				<div className='parameter-box spell-controls'>
					<div className='parameter-title'>CASTING</div>
					<OptionSelect
						className='spell-select'
						aria-label='Casting Time'
						options={castingTimeOptions}
						selectedIndex={castingTimeOptions.indexOf(castingTime)}
						describe={option => option.name}
						// it limits the focus cost
						onChange={option => update({ castingTime: option, focusCostIndex: 0 })}
					/>
					<OptionSelect
						className='spell-select'
						aria-label='Focus Cost'
						options={focusCostOptions}
						selectedIndex={getValidIndex(focusCostOptions, focusCostIndex)}
						describe={option => option.name}
						onChange={(_, index) => update({ focusCostIndex: index })}
					/>
				</div>
			</div>

			<div className='action-parameter'>
				<div className='parameter-box spell-controls'>
					<div className='parameter-title'>FILTERS</div>
					<OptionSelect
						className='spell-select'
						aria-label='Filter by School'
						options={schoolOptions}
						selectedIndex={schoolOptions.indexOf(school)}
						describe={option => option}
						onChange={option => update({ school: option })}
					/>
					<OptionSelect
						className='spell-select'
						aria-label='Filter Attacks'
						options={attackOptions}
						selectedIndex={attackOptions.indexOf(attackOption)}
						describe={option => option}
						onChange={option => update({ attackOption: option })}
					/>
				</div>
			</div>

			<div className='action-parameter'>
				<Clickable
					className='parameter-box check-parameter'
					title={`${statModifier.description} • ${ROLL_HINT}`}
					onClick={modifiers => SheetActions.roll(sheet, fundamentalCheck, modifiers, ArcaneSection.BASE_DC)}
				>
					<div className='parameter-title'>
						{statModifier.name} ({statModifier.baseValue.description})
					</div>
					<div className='parameter-value'>
						{statModifier.value.description} | DC {ArcaneSection.BASE_DC} <i className='fas fa-dice-d12 dice-icon'></i>
					</div>
				</Clickable>
			</div>
		</div>
	);
};
