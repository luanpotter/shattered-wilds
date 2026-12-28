import { joinHumanReadableList, numberToOrdinal, Prose, prose, slugify } from '@shattered-wilds/commons';
import { CharacterSheet } from '../../character/character-sheet.js';
import {
	ARCANE_COMPONENT_ITEMS,
	ARCANE_SPELL_COMPONENTS,
	ArcaneSpellComponentOption,
	ArcaneSpellComponentType,
	ArcaneSpellDefinition,
	ArcaneSpellSchool,
	PREDEFINED_ARCANE_SPELLS,
} from '../../core/arcane.js';
import { ClassDefinition } from '../../core/classes.js';
import { CheckFactory } from '../../engine/check-factory.js';
import { Check } from '../../stats/check.js';
import { DerivedStatType } from '../../stats/derived-stat.js';
import { Resource, ResourceCost } from '../../stats/resources.js';
import { CircumstanceModifier, ModifierSource, StatModifier } from '../../stats/stat-tree.js';
import { Bonus, Distance } from '../../stats/value.js';
import {
	ActionRow,
	ActionRowBox,
	ActionRowCost,
	ActionRowValueBox,
	ActionRowVariableBox,
} from '../common/action-row.js';

export type ArcaneSectionSchoolOption = 'All Schools' | ArcaneSpellSchool;
export type ArcaneSectionCastingTimeOption = { name: string; value: number; modifier: Bonus; maxFocusCost?: number };
export type ArcaneSectionFocusCostOption = { name: string; value: number; modifier: Bonus };
export type ArcaneSectionAttackOption = 'All Spells' | 'Only Attacks' | 'Only Utility';

export type ArcaneSectionInfluenceRange = {
	value: Distance;
	description: string;
	rangeIncrementModifier: CircumstanceModifier;
};

export type ArcaneSectionInputValues = {
	selectedRange: Distance;
	selectedSchool: ArcaneSectionSchoolOption;
	selectedAttackOption: ArcaneSectionAttackOption;
	selectedCastingTime: ArcaneSectionCastingTimeOption;
	selectedFocusCost: ArcaneSectionFocusCostOption;
	selectedSomaticComponent: ArcaneSpellComponentOption | null;
	selectedVerbalComponent: ArcaneSpellComponentOption | null;
	selectedFocalComponent: ArcaneSpellComponentOption | null;
	spellAugmentationValues: Record<string, Record<string, number>>;
};

/** The apps only show this section to casters, and those always have a class. */
const getCasterClass = ({ name, characterClass }: CharacterSheet): ClassDefinition => {
	if (!characterClass) throw new Error(`Not a caster: ${name}`);
	return characterClass.definition;
};

export class ArcaneSectionDefaults {
	static readonly INITIAL_RANGE = Distance.of(0);
	static readonly INITIAL_SCHOOL: ArcaneSectionSchoolOption = 'All Schools';
	static readonly INITIAL_ATTACK_OPTION: ArcaneSectionAttackOption = 'All Spells';
	static readonly INITIAL_CASTING_TIME_INDEX = 1; // 2 AP
	static readonly INITIAL_FOCUS_COST_INDEX = 0; // 1 FP

	static get INITIAL_CASTING_TIME(): ArcaneSectionCastingTimeOption {
		return ArcaneSection.allCastingTimeOptions[ArcaneSectionDefaults.INITIAL_CASTING_TIME_INDEX]!;
	}

	static get INITIAL_FOCUS_COST(): ArcaneSectionFocusCostOption {
		return ArcaneSection.focusCostOption(ArcaneSectionDefaults.INITIAL_FOCUS_COST_INDEX + 1);
	}

	/** The last one that the character can use, as those from the equipment come after the basic ones. */
	static getComponentIndex(sheet: CharacterSheet, options: readonly ArcaneSpellComponentOption[]): number {
		const { flavor } = getCasterClass(sheet);
		return options.findLastIndex(({ flavors }) => flavors.includes(flavor));
	}

	static createDefaultInputValues(sheet: CharacterSheet): ArcaneSectionInputValues {
		const components = ArcaneSection.getComponentsForFlavor(sheet);
		const getComponent = (type: ArcaneSpellComponentType): ArcaneSpellComponentOption | null => {
			const options = components[type] ?? [];
			return options[ArcaneSectionDefaults.getComponentIndex(sheet, options)] ?? null;
		};
		return {
			selectedRange: ArcaneSectionDefaults.INITIAL_RANGE,
			selectedSchool: ArcaneSectionDefaults.INITIAL_SCHOOL,
			selectedAttackOption: ArcaneSectionDefaults.INITIAL_ATTACK_OPTION,
			selectedCastingTime: ArcaneSectionDefaults.INITIAL_CASTING_TIME,
			selectedFocusCost: ArcaneSectionDefaults.INITIAL_FOCUS_COST,
			selectedSomaticComponent: getComponent(ArcaneSpellComponentType.Somatic),
			selectedVerbalComponent: getComponent(ArcaneSpellComponentType.Verbal),
			selectedFocalComponent: getComponent(ArcaneSpellComponentType.Focal),
			spellAugmentationValues: {},
		};
	}
}

// TODO: we should remove this once the migration is complete
export class ArcaneSectionSpellAugmentation {
	key: string;
	type: string;
	typeValue: string;
	shortDescription: string;
	variable: boolean;
	value: number;
	bonus: Bonus;
	tooltip: string;

	constructor({
		key,
		type,
		typeValue,
		shortDescription,
		variable,
		value,
		bonus,
		tooltip,
	}: {
		key: string;
		type: string;
		typeValue: string;
		shortDescription: string;
		variable: boolean;
		value: number;
		bonus: Bonus;
		tooltip: string;
	}) {
		this.key = key;
		this.type = type;
		this.typeValue = typeValue;
		this.shortDescription = shortDescription;
		this.variable = variable;
		this.value = value;
		this.bonus = bonus;
		this.tooltip = tooltip;
	}

	get description(): string {
		return `Augmentation [${this.type}: ${this.shortDescription}]`;
	}

	toModifier(): CircumstanceModifier {
		return new CircumstanceModifier({
			source: ModifierSource.Augmentation,
			name: this.description,
			value: this.bonus,
		});
	}

	toBox(): ActionRowBox {
		return new ActionRowBox({
			key: this.key,
			labels: [`${this.type}:`, this.typeValue],
			tooltip: this.tooltip,
			data: this.variable
				? new ActionRowVariableBox({ value: this.bonus, inputValue: this.value })
				: new ActionRowValueBox({ value: this.bonus }),
		});
	}
}

export class ArcaneSection {
	static readonly allSchoolOptions: readonly ArcaneSectionSchoolOption[] = [
		'All Schools' as const,
		...(Object.values(ArcaneSpellSchool) as ArcaneSpellSchool[]),
	];

	static readonly allAttackOptions: readonly ArcaneSectionAttackOption[] = [
		'All Spells',
		'Only Attacks',
		'Only Utility',
	];

	static readonly allCastingTimeOptions: readonly ArcaneSectionCastingTimeOption[] = [
		{ name: '1 AP', value: 1, modifier: Bonus.of(-12), maxFocusCost: 1 },
		{ name: '2 AP', value: 2, modifier: Bonus.zero(), maxFocusCost: 2 },
		{ name: '3 AP', value: 3, modifier: Bonus.of(2), maxFocusCost: 3 },
		{ name: '4 AP', value: 4, modifier: Bonus.of(4), maxFocusCost: 4 },
		{ name: 'Ritual', value: 0, modifier: Bonus.of(6) },
	];

	static readonly EXTRA_FOCUS_MODIFIER = Bonus.of(1);

	/** The minimum for any spell to work, even if no one resists it. */
	static readonly BASE_DC = 15;

	/** The first FP is the basic cost, each extra one adds to the modifier. */
	static focusCostOption(amount: number): ArcaneSectionFocusCostOption {
		const modifier = Bonus.of((amount - 1) * ArcaneSection.EXTRA_FOCUS_MODIFIER.value);
		return { name: `${amount} FP`, value: amount, modifier };
	}

	/** Up to the AP used, or all the FP the character can have for a Ritual. */
	static getFocusCostOptions({
		sheet,
		castingTime,
	}: {
		sheet: CharacterSheet;
		castingTime: ArcaneSectionCastingTimeOption;
	}): readonly ArcaneSectionFocusCostOption[] {
		const max = castingTime.maxFocusCost ?? sheet.getResource(Resource.FocusPoint).max;
		return Array.from({ length: max }, (_, idx) => ArcaneSection.focusCostOption(idx + 1));
	}

	private static componentsForFlavor = ({
		sheet,
	}: {
		sheet: CharacterSheet;
	}): Partial<Record<ArcaneSpellComponentType, readonly ArcaneSpellComponentOption[]>> => {
		const { flavor } = getCasterClass(sheet);
		const intrinsicComponents = ARCANE_SPELL_COMPONENTS.filter(component => component.flavors.includes(flavor));
		const equipmentComponents = sheet.equipment.arcaneComponentModes().map(item => item.toOption());
		const allComponents = [...intrinsicComponents, ...equipmentComponents];
		return Object.groupBy(allComponents, component => component.type);
	};

	static getComponentsForFlavor(
		sheet: CharacterSheet,
	): Partial<Record<ArcaneSpellComponentType, readonly ArcaneSpellComponentOption[]>> {
		return ArcaneSection.componentsForFlavor({ sheet });
	}

	private static getUsedComponents = (inputValues: ArcaneSectionInputValues): ArcaneSpellComponentOption[] => {
		const { selectedSomaticComponent, selectedVerbalComponent, selectedFocalComponent } = inputValues;
		return [selectedSomaticComponent, selectedVerbalComponent, selectedFocalComponent]
			.filter(component => component !== null)
			.filter(({ isNone }) => !isNone);
	};

	/** These do not prevent casting, so that the DM can still allow it. */
	private static getComponentWarnings = (
		sheet: CharacterSheet,
		components: readonly ArcaneSpellComponentOption[],
	): string[] => {
		const { flavor } = getCasterClass(sheet);
		if (components.length === 0) {
			return ['Every spell needs at least one component'];
		}

		return components
			.filter(({ flavors }) => !flavors.includes(flavor))
			.map(({ name, type, flavors }) => {
				const casters = joinHumanReadableList(flavors.map(allowed => `${allowed}s`));
				return `${name}: only ${casters} can use ${ARCANE_COMPONENT_ITEMS[type].plural}`;
			});
	};

	private static computeInfluenceRange = ({
		sheet,
		inputValues,
	}: {
		sheet: CharacterSheet;
		inputValues: ArcaneSectionInputValues;
	}): ArcaneSectionInfluenceRange => {
		const tree = sheet.getStatTree();
		const { value, description } = tree.getDistance(DerivedStatType.InfluenceRange);
		const { selectedRange } = inputValues;
		const rangeIncrements = Math.max(0, Math.floor((selectedRange.value - 1) / value.value));

		const rangeIncrementModifier = new CircumstanceModifier({
			source: ModifierSource.Circumstance,
			name: `${numberToOrdinal(rangeIncrements)} Range Increment Penalty`,
			value: Bonus.of(rangeIncrements * -3),
		});

		return { value, description, rangeIncrementModifier };
	};

	/** A short reminder, as the lexicon has the full descriptions of the spell and of each school. */
	private static describeFundamentalSpell = (school: ArcaneSectionSchoolOption): Prose => {
		if (school === 'All Schools') return prose`The basic **Arcane** spell that all others are based on.`;
		return prose`The basic **Arcane** spell that all other [[${school}]] spells are based on.`;
	};

	private static filterSpells = (inputValues: ArcaneSectionInputValues): ArcaneSpellDefinition[] => {
		const { selectedSchool, selectedAttackOption } = inputValues;

		return Object.values(PREDEFINED_ARCANE_SPELLS)
			.filter(spell => {
				if (selectedSchool === 'All Schools') {
					return true;
				}
				return spell.school === selectedSchool;
			})
			.filter(spell => {
				switch (selectedAttackOption) {
					case 'All Spells':
						return true;
					case 'Only Attacks':
						return spell.isAttack;
					case 'Only Utility':
						return !spell.isAttack;
					default:
						throw selectedAttackOption satisfies never;
				}
			});
	};

	private static computeSpells = ({
		sheet,
		inputValues,
		fundamentalModifiers,
	}: {
		sheet: CharacterSheet;
		inputValues: ArcaneSectionInputValues;
		fundamentalModifiers: CircumstanceModifier[];
	}): ActionRow[] => {
		const tree = sheet.getStatTree();
		const { primaryAttribute } = getCasterClass(sheet);
		const filteredSpells = ArcaneSection.filterSpells(inputValues);

		return filteredSpells.map(spell => {
			const slug = slugify(spell.name);
			const augmentations = spell.augmentations.map(augmentation => {
				const value = inputValues.spellAugmentationValues[slug]?.[augmentation.key] ?? 1;
				const bonus = augmentation.computeBonus(value);
				return new ArcaneSectionSpellAugmentation({
					key: augmentation.key,
					type: augmentation.type,
					typeValue: augmentation.value,
					shortDescription: augmentation.shortDescription,
					variable: augmentation.variable,
					value,
					bonus,
					tooltip: augmentation.getTooltip(value),
				});
			});

			const spellModifiers = [...fundamentalModifiers, ...augmentations.map(aug => aug.toModifier())];

			const finalModifier = tree.getModifier(primaryAttribute, spellModifiers);
			const checkFactory = new CheckFactory({ characterSheet: sheet });
			const check = checkFactory.spell({
				spellName: spell.name,
				statModifier: finalModifier,
			});

			return new ActionRow({
				slug,
				title: spell.name,
				traits: [spell.school, ...spell.traits],
				description: spell.description,
				cost: undefined, // we only show the cost boxes on the fundamental spell row
				boxes: [
					...augmentations.map(aug => aug.toBox()),
					ActionRowBox.fromCheck({
						key: 'check',
						check,
						// beating the Base DC is not enough for an attack, as the target can still resist
						targetDC: spell.isAttack ? undefined : ArcaneSection.BASE_DC,
						errors: [],
					}),
				],
			});
		});
	};

	schoolOptions: readonly ArcaneSectionSchoolOption[];
	castingTimeOptions: readonly ArcaneSectionCastingTimeOption[];
	focusCostOptions: readonly ArcaneSectionFocusCostOption[];
	attackOptions: readonly ArcaneSectionAttackOption[];

	components: readonly ArcaneSpellComponentOption[];
	componentWarnings: string[];
	influenceRange: ArcaneSectionInfluenceRange;
	baseModifier: StatModifier;
	combinedModifier: StatModifier;
	fundamentalDescription: Prose;
	fundamentalCheck: Check;
	fundamentalSpellCost: ActionRowCost;
	spells: ActionRow[];

	constructor({
		schoolOptions,
		castingTimeOptions,
		focusCostOptions,
		components,
		componentWarnings,
		influenceRange,
		baseModifier,
		combinedModifier,
		fundamentalDescription,
		fundamentalCheck,
		fundamentalSpellCost,
		spells,
	}: {
		schoolOptions: readonly ArcaneSectionSchoolOption[];
		castingTimeOptions: readonly ArcaneSectionCastingTimeOption[];
		focusCostOptions: readonly ArcaneSectionFocusCostOption[];
		components: readonly ArcaneSpellComponentOption[];
		componentWarnings: string[];
		influenceRange: ArcaneSectionInfluenceRange;
		baseModifier: StatModifier;
		combinedModifier: StatModifier;
		fundamentalDescription: Prose;
		fundamentalCheck: Check;
		fundamentalSpellCost: ActionRowCost;
		spells: ActionRow[];
	}) {
		this.schoolOptions = schoolOptions;
		this.castingTimeOptions = castingTimeOptions;
		this.focusCostOptions = focusCostOptions;
		this.components = components;
		this.componentWarnings = componentWarnings;
		this.attackOptions = ArcaneSection.allAttackOptions;
		this.influenceRange = influenceRange;
		this.baseModifier = baseModifier;
		this.combinedModifier = combinedModifier;
		this.fundamentalDescription = fundamentalDescription;
		this.fundamentalCheck = fundamentalCheck;
		this.fundamentalSpellCost = fundamentalSpellCost;
		this.spells = spells;
	}

	static create({
		characterId,
		sheet,
		inputValues,
	}: {
		characterId: string;
		sheet: CharacterSheet;
		inputValues: ArcaneSectionInputValues;
	}): ArcaneSection {
		const tree = sheet.getStatTree();
		const { primaryAttribute } = getCasterClass(sheet);
		const influenceRange = ArcaneSection.computeInfluenceRange({ sheet, inputValues });

		const components = ArcaneSection.getUsedComponents(inputValues);
		const combinedModifiers = [
			influenceRange.rangeIncrementModifier,
			...components.map(component => component.toComponentModifier()),
		];

		const fundamentalModifiers = [
			...combinedModifiers,
			inputValues.selectedCastingTime.modifier.value !== 0
				? new CircumstanceModifier({
						source: ModifierSource.Augmentation,
						name: `Casting Time: ${inputValues.selectedCastingTime.name}`,
						value: inputValues.selectedCastingTime.modifier,
					})
				: undefined,
			inputValues.selectedFocusCost.modifier.value !== 0
				? new CircumstanceModifier({
						source: ModifierSource.Augmentation,
						name: `Focus Cost: ${inputValues.selectedFocusCost.name}`,
						value: inputValues.selectedFocusCost.modifier,
					})
				: undefined,
		].filter((e): e is CircumstanceModifier => e !== undefined);

		const baseModifier = tree.getModifier(primaryAttribute);
		const combinedModifier = tree.getModifier(primaryAttribute, combinedModifiers);
		const fundamentalModifier = tree.getModifier(primaryAttribute, fundamentalModifiers);

		const checkFactory = new CheckFactory({ characterSheet: sheet });
		const fundamentalCheck = checkFactory.spell({
			spellName: 'Fundamental Arcane Spell',
			statModifier: fundamentalModifier,
		});

		const costs = [
			new ResourceCost({ resource: Resource.ActionPoint, amount: inputValues.selectedCastingTime.value }),
			new ResourceCost({ resource: Resource.FocusPoint, amount: inputValues.selectedFocusCost.value }),
		];

		const fundamentalSpellCost = new ActionRowCost({
			characterId: characterId,
			characterSheet: sheet,
			name: 'Arcane Spell',
			actionCosts: costs,
		});

		const spells = ArcaneSection.computeSpells({ sheet, inputValues, fundamentalModifiers });

		return new ArcaneSection({
			schoolOptions: ArcaneSection.allSchoolOptions,
			castingTimeOptions: ArcaneSection.allCastingTimeOptions,
			focusCostOptions: ArcaneSection.getFocusCostOptions({ sheet, castingTime: inputValues.selectedCastingTime }),
			components,
			componentWarnings: ArcaneSection.getComponentWarnings(sheet, components),
			influenceRange,
			baseModifier,
			combinedModifier,
			fundamentalDescription: ArcaneSection.describeFundamentalSpell(inputValues.selectedSchool),
			fundamentalCheck,
			fundamentalSpellCost,
			spells,
		});
	}
}
