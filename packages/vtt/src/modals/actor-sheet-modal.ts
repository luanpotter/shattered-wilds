import {
	ActionRow,
	ActionRowCheckBox,
	ActionsSection,
	ActionTabInputValues,
	ActionType,
	ArcaneSection,
	ArcaneSectionDefaults,
	ArcaneSectionInputValues,
	ArcaneSpellComponentType,
	ArmorModeOption,
	CharacterSheet,
	Check,
	CheckFactory,
	CheckMode,
	CheckNature,
	CircumstanceModifier,
	Circumstances,
	CircumstancesSection,
	Condition,
	CONDITIONS,
	Consequence,
	CONSEQUENCES,
	DerivedStatType,
	Distance,
	DistanceInput,
	DivineSection,
	DropdownInput,
	Equipment,
	FeatsSection,
	NodeStatModifier,
	NumberInput,
	PassiveCoverType,
	Resource,
	RESOURCES,
	ShieldModeOption,
	StatNode,
	StatType,
	WeaponModeOption,
} from '@shattered-wilds/d12';
import { prepareActionRow } from '../action-row-renderer.js';
import { ActorLike, createHandlebarsActorSheetBase, getActorById, showNotification } from '../foundry-shim.js';
import {
	exportActorPropsToShareString,
	getCharacterProps,
	importActorPropsFromShareString,
	parseCharacterProps,
	parseCharacterSheet,
} from '../helpers/character.js';
import {
	applyRestToProps,
	CircumstanceKind,
	CONDITION_KIND,
	CONSEQUENCE_KIND,
	getCircumstances,
	updateCircumstances,
	updateOtherCircumstances,
} from '../helpers/circumstances.js';
import { syncConditionsToTokens } from '../helpers/conditions.js';
import { rollDice } from '../helpers/dice.js';
import {
	changeActorResource,
	performLongRest,
	syncResourcesToSystemData,
	updateActorProps,
} from '../helpers/resources.js';
import { prepareInputForTemplate } from '../input-renderer.js';
import { configureDefaultTokenBars } from '../token-bars.js';
import { askForCircumstance } from './circumstance-modal.js';
import { openConsumeResourceModal } from './consume-resource-modal.js';
import { prepareEquipmentDisplayData } from './equipment-display-data.js';
import { EquipmentEditorModal } from './equipment-editor-modal.js';
import { confirmAction, promptText } from './modals.js';

const HandlebarsActorSheetBase = createHandlebarsActorSheetBase();

/** The target is the element with the `data-action`. */
type ClickAction = (this: SWActorSheetV2, event: PointerEvent, target: HTMLElement) => Promise<void> | void;

export class SWActorSheetV2 extends HandlebarsActorSheetBase {
	#activeTab: string = 'stats'; // Store the current active tab
	/** The positions of the equipment items that are expanded, to keep them so when rendering again. */
	#expandedItems = new Set<number>();
	#context: Record<string, unknown> | null = null; // Cache the prepared context

	// Actions-specific UI state
	#actionsUIState = {
		activeTab: ActionType.Movement as string,
		showAll: true,
		selectedRange: null as Distance | null,
		selectedDefenseRealm: StatType.Body,
		selectedPassiveCover: PassiveCoverType.None as PassiveCoverType,
		heightIncrements: '',
		selectedWeaponIndex: 0, // Index into weapon modes array (0 = Unarmed)
		selectedArmor: null as number | null,
		selectedShield: null as number | null,
	};

	// Arcane-specific UI state
	#arcaneUIState = {
		selectedRange: Distance.of(0),
		selectedSchoolIndex: 0, // Index into allSchoolOptions (0 = All Schools)
		selectedAttackOptionIndex: 0, // Index into allAttackOptions (0 = All Spells)
		selectedCastingTimeIndex: ArcaneSectionDefaults.INITIAL_CASTING_TIME_INDEX,
		selectedFocusCostIndex: ArcaneSectionDefaults.INITIAL_FOCUS_COST_INDEX,
		selectedSomaticComponentIndex: 0,
		selectedVerbalComponentIndex: 0,
		selectedFocalComponentIndex: 0,
		spellAugmentationValues: {} as Record<string, Record<string, number>>,
	};

	private getCurrentActor(): ActorLike {
		return this.actor;
	}

	private getCurrentActorId(): string | undefined {
		return this.getCurrentActor()?.id;
	}

	private getCharacterSheet(): CharacterSheet | undefined {
		const actor = this.getCurrentActor();
		return actor ? parseCharacterSheet(actor) : undefined;
	}

	private getSelectedWeapon(): WeaponModeOption | null {
		const characterSheet = this.getCharacterSheet();
		if (!characterSheet) return null;

		const weaponModes = characterSheet.equipment.weaponOptions();
		return weaponModes[this.#actionsUIState.selectedWeaponIndex] || null;
	}

	private getSelectedArmor(): ArmorModeOption | 'None' {
		const characterSheet = this.getCharacterSheet();
		if (!characterSheet) return 'None';

		const armorOptions = characterSheet.equipment.armorOptions();

		if (this.#actionsUIState.selectedArmor !== null && this.#actionsUIState.selectedArmor < armorOptions.length) {
			const armor = armorOptions[this.#actionsUIState.selectedArmor];
			return armor ?? 'None';
		}
		return 'None';
	}

	private getSelectedShield(): ShieldModeOption | 'None' {
		const characterSheet = this.getCharacterSheet();
		if (!characterSheet) return 'None';

		const shieldOptions = characterSheet.equipment.shieldOptions();

		if (this.#actionsUIState.selectedShield !== null && this.#actionsUIState.selectedShield < shieldOptions.length) {
			const shield = shieldOptions[this.#actionsUIState.selectedShield];
			return shield ?? 'None';
		}
		return 'None';
	}

	private createActionTabInputValues(): ActionTabInputValues {
		const selectedWeapon = this.getSelectedWeapon();
		return new ActionTabInputValues({
			selectedWeaponMode: selectedWeapon || WeaponModeOption.unarmed,
			selectedRangeValue: this.#actionsUIState.selectedRange?.value ?? 0,
			selectedDefenseRealm: this.#actionsUIState.selectedDefenseRealm,
			selectedPassiveCover: this.#actionsUIState.selectedPassiveCover,
			heightIncrements: Number(this.#actionsUIState.heightIncrements) || 0,
			selectedArmor: this.getSelectedArmor(),
			selectedShield: this.getSelectedShield(),
		});
	}

	private createActionsSectionUpdateCallback(
		characterSheet: CharacterSheet,
	): (updatedValues: ActionTabInputValues) => void {
		return updatedValues => {
			// Update the UI state with the new values
			const weaponModes = characterSheet.equipment.weaponOptions();
			const weaponIndex = weaponModes.findIndex(
				w => w.item === updatedValues.selectedWeaponMode.item && w.mode === updatedValues.selectedWeaponMode.mode,
			);
			if (weaponIndex >= 0) {
				this.#actionsUIState.selectedWeaponIndex = weaponIndex;
			}

			this.#actionsUIState.selectedRange = Distance.of(updatedValues.selectedRangeValue);
			this.#actionsUIState.selectedDefenseRealm = updatedValues.selectedDefenseRealm;
			this.#actionsUIState.selectedPassiveCover = updatedValues.selectedPassiveCover;
			this.#actionsUIState.heightIncrements = String(updatedValues.heightIncrements);

			// Update armor and shield indices
			const armors = characterSheet.equipment.armorOptions();
			const shields = characterSheet.equipment.shieldOptions();

			if (updatedValues.selectedArmor !== 'None') {
				const armorIndex = armors.findIndex(a => a === updatedValues.selectedArmor);
				if (armorIndex >= 0) {
					this.#actionsUIState.selectedArmor = armorIndex;
				}
			} else {
				this.#actionsUIState.selectedArmor = null;
			}

			if (updatedValues.selectedShield !== 'None') {
				const shieldIndex = shields.findIndex(s => s === updatedValues.selectedShield);
				if (shieldIndex >= 0) {
					this.#actionsUIState.selectedShield = shieldIndex;
				}
			} else {
				this.#actionsUIState.selectedShield = null;
			}
		};
	}

	private createActionsSection(characterSheet: CharacterSheet, readOnly: boolean = false): ActionsSection {
		const inputValues = this.createActionTabInputValues();
		return ActionsSection.create({
			characterId: this.getCurrentActorId() || '',
			characterSheet,
			showAll: this.#actionsUIState.showAll,
			inputValues,
			update: readOnly ? () => {} : this.createActionsSectionUpdateCallback(characterSheet),
		});
	}

	static override get DEFAULT_OPTIONS(): Record<string, unknown> {
		return { window: { title: 'Shattered Wilds' }, actions: SWActorSheetV2.CLICK_ACTIONS };
	}

	/** What Foundry runs when something with each `data-action` is clicked; if they are nested, only the innermost one. */
	private static readonly CLICK_ACTIONS: Record<string, ClickAction> = {
		'sw-import'() {
			return this.handleImport();
		},
		'sw-export'() {
			return this.handleExport();
		},
		'select-tab'(_, { dataset }) {
			this.selectTab(dataset.tab!);
		},

		// Circumstances
		'resource-change'(_, { dataset }) {
			return this.handleResourceChange(dataset.resource as Resource, Number(dataset.delta));
		},
		'end-turn'() {
			return this.handleEndTurn();
		},
		'short-rest'() {
			return this.handleShortRest();
		},
		'long-rest'() {
			return this.handleLongRest();
		},
		'add-condition'() {
			return this.handleAddCircumstance(CONDITION_KIND);
		},
		'remove-condition'(_, { dataset }) {
			return this.handleRemoveCircumstance(CONDITION_KIND, dataset.condition as Condition);
		},
		'adjust-condition-rank'(_, { dataset: { condition, delta } }) {
			return this.handleAdjustCircumstanceRank(CONDITION_KIND, condition as Condition, Number(delta));
		},
		'add-consequence'() {
			return this.handleAddCircumstance(CONSEQUENCE_KIND);
		},
		'remove-consequence'(_, { dataset }) {
			return this.handleRemoveCircumstance(CONSEQUENCE_KIND, dataset.consequence as Consequence);
		},
		'adjust-consequence-rank'(_, { dataset: { consequence, delta } }) {
			return this.handleAdjustCircumstanceRank(CONSEQUENCE_KIND, consequence as Consequence, Number(delta));
		},
		'add-other-circumstance'() {
			return this.handleAddOtherCircumstance();
		},
		'remove-other-circumstance'(_, { dataset }) {
			return this.handleRemoveOtherCircumstance(Number(dataset.circumstanceIndex));
		},

		// Stats
		'roll-stat'({ shiftKey }, { dataset }) {
			return this.handleRawStatRoll({ statType: this.parseStatType(dataset.statType!), useModal: !shiftKey });
		},
		'roll-initiative'({ shiftKey }) {
			return this.handleRawStatRoll({ statType: DerivedStatType.Initiative, useModal: !shiftKey });
		},

		// Equipment
		'add-equipment-item'() {
			return this.openEquipmentEditor();
		},
		'edit-equipment-item'(_, { dataset }) {
			return this.openEquipmentEditor(Number(dataset.itemIndex));
		},
		'toggle-equipment'(_, header) {
			this.toggleExpandedItem(header);
		},
		'toggle-equipped'(_, { dataset }) {
			return this.handleToggleEquipped(Number(dataset.itemIndex));
		},
		'roll-weapon-attack'({ shiftKey }, { dataset }) {
			const weaponMode = this.getCharacterSheet()?.equipment.weaponOptions()[Number(dataset.weaponModeOptionIdx)];
			return this.handleWeaponAttack({ weaponMode, useModal: !shiftKey });
		},
		'roll-shield-block'({ shiftKey }, { dataset }) {
			return this.handleShieldBlock({ itemIndex: Number(dataset.itemIndex), useModal: !shiftKey });
		},
		'roll-shield-bash'({ shiftKey }) {
			return this.handleWeaponAttack({ weaponMode: WeaponModeOption.shieldBash, useModal: !shiftKey });
		},

		// Actions, spells and divine channeling
		'select-actions-tab'(_, { dataset }) {
			this.selectActionsTab(dataset.tab!);
		},
		'consume-action-cost'(_, { dataset }) {
			return this.handleConsumeActionCost(dataset.actionSlug);
		},
		'roll-check'({ shiftKey }, { dataset: { actionSlug, parameterIndex } }) {
			return this.handleCheckRoll({
				slug: actionSlug,
				parameterIndex: Number(parameterIndex),
				useModal: !shiftKey,
			});
		},
		'consume-spell-cost'() {
			return this.handleConsumeSpellCost();
		},
		'fundamental-spell-roll'({ shiftKey }) {
			return this.handleFundamentalSpellRoll({ useModal: !shiftKey });
		},
	};

	static PARTS = {
		content: { template: 'systems/shattered-wilds/templates/actor-sheet.html' },
	};

	override async _prepareContext(): Promise<Record<string, unknown>> {
		const actorLike = this.actor;
		const currentActorId = actorLike?.id;

		const actor = actorLike || getActorById(currentActorId);

		// Get character props using robust method with multiple fallbacks
		const props = actor ? parseCharacterProps(actor) : {};
		const characterSheet = actor ? parseCharacterSheet(actor) : undefined;

		// Use centralized character parsing logic
		const resources: Record<string, { current: number; max: number }> = {};
		let resourcesArray: Array<{ key: string; fullName: string; shortCode: string; current: number; max: number }> = [];
		let statTreeData: unknown = null;

		try {
			if (characterSheet) {
				// Configure default token bars (one-time setup)
				await configureDefaultTokenBars(actor);

				// Sync resources to actor system data for token bars
				await syncResourcesToSystemData(actor, characterSheet);

				// Sync conditions to token status effects; the sheet does not need to wait for it, nor break if it fails
				syncConditionsToTokens(actor, characterSheet).catch(err => {
					console.warn('Failed to sync conditions to tokens:', err);
				});

				// Prepare resources data for template
				Object.values(Resource).forEach(resource => {
					resources[resource] = characterSheet.getResource(resource);
				});

				// Prepare resources array for compact display
				resourcesArray = Object.values(Resource).map(resource => {
					const resourceData = characterSheet.getResource(resource);
					const definition = RESOURCES[resource];
					return {
						key: resource,
						fullName: definition.fullName,
						shortCode: definition.shortCode,
						current: resourceData.current,
						max: resourceData.max,
					};
				});

				// Prepare stat tree data for template
				const statTree = characterSheet.getStatTree();
				const prepareNodeData = (node: StatNode, modifier: NodeStatModifier) => {
					const tooltip = modifier.appliedModifiers.map((mod: CircumstanceModifier) => mod.description);

					// Check for warnings: level capping OR unallocated points
					const hasLevelCapWarning = modifier.wasLevelCapped;
					const hasUnallocatedPointsWarning = node.childrenHaveUnallocatedPoints;
					const hasWarning = hasLevelCapWarning || hasUnallocatedPointsWarning;

					// Add warning-specific tooltip information
					if (hasLevelCapWarning) {
						tooltip.push(
							`This stat was capped from ${modifier.baseValuePreCap.description} to ${modifier.baseValue.description}.`,
						);
					}
					if (hasUnallocatedPointsWarning) {
						if (node.hasUnallocatedPoints) {
							tooltip.push(
								`Contains ${node.unallocatedPoints} unallocated points.`,
								`${node.allocatedPoints} / ${node.allocatablePoints} points allocated.`,
							);
						} else {
							tooltip.push('Children contain unallocated points.');
						}
					}

					return {
						type: node.type,
						node,
						modifier,
						points: node.points,
						tooltip: tooltip.join('\n'),
						hasWarning,
						hasTooltip: tooltip.length > 0 || hasWarning,
					};
				};

				statTreeData = {
					level: prepareNodeData(statTree.root, statTree.getNodeModifier(statTree.root)),
					realms: StatType.realms.map(realmType => {
						const realmNode = statTree.getNode(realmType);
						const realmModifier = statTree.getNodeModifier(realmNode);
						return {
							...prepareNodeData(realmNode, realmModifier),
							attributes: realmNode.children.map(attrNode => {
								const attrModifier = statTree.getNodeModifier(attrNode);
								return {
									...prepareNodeData(attrNode, attrModifier),
									skills: attrNode.children.map(skillNode => {
										const skillModifier = statTree.getNodeModifier(skillNode);
										return prepareNodeData(skillNode, skillModifier);
									}),
								};
							}),
						};
					}),
				};
			}
		} catch (err) {
			console.warn('Failed to create CharacterSheet from props:', err);
		}

		// Prepare derived stats data for template
		const derivedStatsData: Array<{
			key: string;
			name: string;
			value: string;
			description: string;
			clickable: boolean;
		}> = [];
		if (characterSheet) {
			const statTree = characterSheet.getStatTree();

			// Race (from character sheet)
			derivedStatsData.push({
				key: 'race',
				name: 'Race',
				value: characterSheet.race?.primaryRace || 'Unknown',
				description: `Character race: ${characterSheet.race?.primaryRace || 'Unknown'}`,
				clickable: false,
			});

			// Class (from character sheet)
			derivedStatsData.push({
				key: 'class',
				name: 'Class',
				value: characterSheet.characterClass?.characterClass || 'Unknown',
				description: `Character class: ${characterSheet.characterClass?.characterClass || 'Unknown'}`,
				clickable: false,
			});

			// Size (from character sheet)
			derivedStatsData.push({
				key: 'size',
				name: 'Size',
				value: characterSheet.size,
				description: `Character size: ${characterSheet.size}`,
				clickable: false,
			});

			// Movement (computed)
			const movement = statTree.getDistance(DerivedStatType.Movement);
			derivedStatsData.push({
				key: 'movement',
				name: 'Movement',
				value: movement.value.description,
				description: movement.description,
				clickable: false,
			});

			// Influence Range (computed)
			const influenceRange = statTree.getDistance(DerivedStatType.InfluenceRange);
			derivedStatsData.push({
				key: 'influenceRange',
				name: 'Influence Range',
				value: influenceRange.value.description,
				description: influenceRange.description,
				clickable: false,
			});

			// Initiative (computed and clickable)
			const initiative = statTree.getModifier(DerivedStatType.Initiative);
			derivedStatsData.push({
				key: 'initiative',
				name: 'Initiative',
				value: initiative.value.description,
				description: initiative.description,
				clickable: true,
			});
		}

		const context = {
			actor,
			flags: actor?.flags ?? {},
			characterSheet,
			props,
			resources,
			resourcesArray,
			derivedStatsData,
			statTreeData,
			featsData: this.prepareFeatsData(characterSheet),
			personalityData: this.preparePersonalityData(characterSheet),
			miscData: this.prepareMiscData(characterSheet),
			equipmentData: prepareEquipmentDisplayData(characterSheet, this.#expandedItems),
			actionsData: this.prepareActionsData(characterSheet),
			arcaneData: this.prepareArcaneData(characterSheet),
			divineData: this.prepareDivineData(characterSheet),
			circumstanceData: this.prepareCircumstanceData(characterSheet),
			activeTab: this.#activeTab,
			isStatsTabActive: this.#activeTab === 'stats',
			isCircumstancesTabActive: this.#activeTab === 'circumstances',
			isFeatsTabActive: this.#activeTab === 'feats',
			isPersonalityTabActive: this.#activeTab === 'personality',
			isMiscTabActive: this.#activeTab === 'misc',
			isEquipmentTabActive: this.#activeTab === 'equipment',
			isActionsTabActive: this.#activeTab === 'actions',
			isArcaneTabActive: this.#activeTab === 'arcane',
			isDivineTabActive: this.#activeTab === 'divine',
			isDebugTabActive: this.#activeTab === 'debug',
		};
		this.#context = context;
		return context;
	}

	prepareFeatsData(characterSheet: CharacterSheet | undefined): Record<string, unknown> | null {
		if (!characterSheet) {
			return null;
		}
		try {
			const featsSection = FeatsSection.create(characterSheet);
			return {
				isEmpty: featsSection.isEmpty,
				warnings: featsSection.warnings,
				featsOrSlotsByLevel: featsSection.featsOrSlotsByLevel,
			};
		} catch (err) {
			console.warn('Failed to create feats section:', err);
			return null;
		}
	}

	preparePersonalityData(characterSheet: CharacterSheet | undefined): Record<string, unknown> | null {
		if (!characterSheet) {
			return null;
		}

		// Get the actor to access props
		const actorLike = this.actor;
		const currentActorId = actorLike?.id;
		const actor = actorLike || getActorById(currentActorId);

		if (!actor) {
			return null;
		}

		// Extract personality traits from character props
		const props = parseCharacterProps(actor);
		const personalityTraits = [
			{
				key: 'calling',
				label: 'Calling',
				value: props['calling'] ?? '',
				description: "Your character's motivation for reaching the Citadel",
			},
			{
				key: 'vice',
				label: 'Vice',
				value: props['vice'] ?? '',
				description: 'An indulgence, temptation, or flaw your character has difficulty resisting',
			},
			{
				key: 'aversion',
				label: 'Aversion',
				value: props['aversion'] ?? '',
				description: 'Something your character cannot bring themselves to do',
			},
			{
				key: 'tenet',
				label: 'Tenet',
				value: props['tenet'] ?? '',
				description: 'Rules and edicts your character must always follow',
			},
			{
				key: 'leanings',
				label: 'Leanings',
				value: props['leanings'] ?? '',
				description: "Personality traits that guide your character's behavior",
			},
		];

		// Check if all personality traits are empty
		const isEmpty = personalityTraits.every(trait => !trait.value.trim());

		return {
			isEmpty,
			traits: personalityTraits,
		};
	}

	prepareMiscData(characterSheet: CharacterSheet | undefined): Record<string, unknown> | null {
		if (!characterSheet) {
			return null;
		}

		// Get the actor to access props
		const actorLike = this.actor;
		const currentActorId = actorLike?.id;
		const actor = actorLike || getActorById(currentActorId);

		if (!actor) {
			return null;
		}

		// Extract misc prop
		const props = parseCharacterProps(actor);
		const miscValue = props['misc'] ?? '';

		return {
			value: miscValue,
			isEmpty: !miscValue,
		};
	}

	prepareActionsData(characterSheet: CharacterSheet | undefined): Record<string, unknown> | null {
		if (!characterSheet) {
			return null;
		}

		try {
			const actionsSection = this.createActionsSection(characterSheet);

			// Prepare action types as tabs for VTT template compatibility
			const actionTypes = Object.values(ActionType);
			const actionTabs = actionTypes.map(type => {
				const tab = actionsSection.tabs[type];

				// Use generic input renderer for all inputs
				const inputs = tab.inputs.map(input => prepareInputForTemplate(input)).filter(input => !input.hidden);

				return {
					key: type,
					label: type,
					icon: this.getActionTypeIcon(type),
					active: this.#actionsUIState.activeTab === type,
					actions: tab.actions.map(actionTabItem => prepareActionRow(actionTabItem, characterSheet)),
					inputs: inputs.length > 0 ? inputs : null,
				};
			});

			return {
				showAll: this.#actionsUIState.showAll,
				tabs: actionTabs,
				uiState: this.#actionsUIState,
			};
		} catch (err) {
			console.warn('Failed to prepare actions data:', err);
			return null;
		}
	}

	prepareArcaneData(characterSheet: CharacterSheet | undefined) {
		if (!characterSheet) {
			return null;
		}

		// Check if character is a caster
		const { primaryAttribute } = characterSheet.characterClass.definition;
		if (!StatType.mindAttributes.includes(primaryAttribute.name)) {
			return null; // not a caster
		}

		try {
			const componentOptions = ArcaneSection.getComponentsForFlavor(characterSheet);

			// Build selected components from indices
			const selectedSomaticComponent =
				componentOptions[ArcaneSpellComponentType.Somatic]?.[this.#arcaneUIState.selectedSomaticComponentIndex] ?? null;
			const selectedVerbalComponent =
				componentOptions[ArcaneSpellComponentType.Verbal]?.[this.#arcaneUIState.selectedVerbalComponentIndex] ?? null;
			const selectedFocalComponent =
				componentOptions[ArcaneSpellComponentType.Focal]?.[this.#arcaneUIState.selectedFocalComponentIndex] ?? null;

			const selectedSchool =
				ArcaneSection.allSchoolOptions[this.#arcaneUIState.selectedSchoolIndex] ?? ArcaneSectionDefaults.INITIAL_SCHOOL;
			const selectedAttackOption =
				ArcaneSection.allAttackOptions[this.#arcaneUIState.selectedAttackOptionIndex] ??
				ArcaneSectionDefaults.INITIAL_ATTACK_OPTION;
			const selectedCastingTime =
				ArcaneSection.allCastingTimeOptions[this.#arcaneUIState.selectedCastingTimeIndex] ??
				ArcaneSectionDefaults.INITIAL_CASTING_TIME;
			const focusCostOptions = ArcaneSection.getFocusCostOptions({
				sheet: characterSheet,
				castingTime: selectedCastingTime,
			});
			const selectedFocusCost =
				focusCostOptions[this.#arcaneUIState.selectedFocusCostIndex] ?? ArcaneSectionDefaults.INITIAL_FOCUS_COST;

			const inputValues: ArcaneSectionInputValues = {
				selectedRange: this.#arcaneUIState.selectedRange,
				selectedSchool,
				selectedAttackOption,
				selectedCastingTime,
				selectedFocusCost,
				selectedSomaticComponent,
				selectedVerbalComponent,
				selectedFocalComponent,
				spellAugmentationValues: this.#arcaneUIState.spellAugmentationValues,
			};

			const arcaneSection = ArcaneSection.create({
				characterId: this.getCurrentActorId() || '',
				sheet: characterSheet,
				inputValues,
			});

			// Prepare header controls
			const header = {
				baseModifier: {
					name: arcaneSection.baseModifier.name,
					value: arcaneSection.baseModifier.value.description,
					description: arcaneSection.baseModifier.description,
				},
				influenceRange: {
					value: arcaneSection.influenceRange.value.description,
					description: arcaneSection.influenceRange.description,
				},
				selectedRange: this.#arcaneUIState.selectedRange.value,
				combinedModifier: {
					value: arcaneSection.combinedModifier.value.description,
					description: arcaneSection.combinedModifier.description,
				},
				// Dropdown options
				schoolOptions: arcaneSection.schoolOptions.map((school, index) => ({
					value: index,
					label: school,
					selected: index === this.#arcaneUIState.selectedSchoolIndex,
				})),
				attackOptions: arcaneSection.attackOptions.map((option, index) => ({
					value: index,
					label: option,
					selected: index === this.#arcaneUIState.selectedAttackOptionIndex,
				})),
				castingTimeOptions: arcaneSection.castingTimeOptions.map((option, index) => ({
					value: index,
					label: option.name,
					selected: index === this.#arcaneUIState.selectedCastingTimeIndex,
				})),
				focusCostOptions: arcaneSection.focusCostOptions.map((option, index) => ({
					value: index,
					label: option.name,
					selected: index === this.#arcaneUIState.selectedFocusCostIndex,
				})),
				somaticComponentOptions: componentOptions[ArcaneSpellComponentType.Somatic]?.map((comp, index) => ({
					value: index,
					label: comp.name,
					selected: index === this.#arcaneUIState.selectedSomaticComponentIndex,
				})),
				verbalComponentOptions: componentOptions[ArcaneSpellComponentType.Verbal]?.map((comp, index) => ({
					value: index,
					label: comp.name,
					selected: index === this.#arcaneUIState.selectedVerbalComponentIndex,
				})),
				focalComponentOptions: componentOptions[ArcaneSpellComponentType.Focal]?.map((comp, index) => ({
					value: index,
					label: comp.name,
					selected: index === this.#arcaneUIState.selectedFocalComponentIndex,
				})),
			};

			// Prepare costs
			const costs = arcaneSection.fundamentalSpellCost.actionCosts.map(cost => {
				const resource = characterSheet.getResource(cost.resource);
				const insufficient = resource.current < cost.amount;
				return {
					resource: cost.resource,
					amount: cost.amount,
					value: `${cost.amount} ${RESOURCES[cost.resource].shortCode}`,
					insufficient,
				};
			});

			const costTooltip = costs.map(c => c.value).join('\n');
			const canAfford = costs.every(c => !c.insufficient);

			const fundamentalCheck = arcaneSection.fundamentalCheck;

			const spells = arcaneSection.spells.map(row => {
				const variableValues = this.#arcaneUIState.spellAugmentationValues[row.slug];
				return prepareActionRow(row, characterSheet, variableValues ? { variableValues } : {});
			});

			return {
				arcaneSection,
				header,
				costs,
				costTooltip,
				canAfford,
				fundamentalCheck,
				spells,
			};
		} catch (err) {
			console.warn('Failed to prepare arcane data:', err);
			return null;
		}
	}

	prepareDivineData(characterSheet: CharacterSheet | undefined) {
		if (!characterSheet) {
			return null;
		}

		try {
			const divineSection = DivineSection.create({
				characterId: this.getCurrentActorId() || '',
				characterSheet,
			});

			if (!divineSection) {
				return null;
			}

			// Prepare header data (base modifier and influence range)
			const header = {
				baseModifier: {
					name: divineSection.baseModifier.name,
					value: divineSection.baseModifier.value.description,
					description: divineSection.baseModifier.description,
				},
				influenceRange: {
					value: divineSection.influenceRange.value.description,
					description: divineSection.influenceRange.description,
				},
			};

			// Prepare the pure divine channeling action row
			const pureDivineChanneling = prepareActionRow(divineSection.pureDivineChanneling, characterSheet);

			return {
				divineSection,
				header,
				pureDivineChanneling,
			};
		} catch (err) {
			console.warn('Failed to prepare divine data:', err);
			return null;
		}
	}

	prepareCircumstanceData(characterSheet: CharacterSheet | undefined): Record<string, unknown> | null {
		if (!characterSheet) {
			return null;
		}

		try {
			const circumstancesSection = CircumstancesSection.create({ characterSheet });

			// Prepare resource data
			const resources = Object.values(Resource).map(resource => {
				const value = circumstancesSection.resources[resource];
				const definition = RESOURCES[resource];
				return {
					key: resource,
					shortName: definition.shortName,
					shortCode: definition.shortCode,
					fullName: definition.fullName,
					color: definition.color,
					current: value.current,
					max: value.max,
					progress: value.max > 0 ? value.current / value.max : 0,
				};
			}); // Prepare conditions data with ranks
			const conditions = circumstancesSection.conditions.map(c => {
				const def = CONDITIONS[c.name];
				return {
					key: c.name,
					name: c.name,
					rank: c.rank,
					description: def.description.firstParagraph(),
					ranked: def.ranked,
					icon: this.getConditionIcon(c.name),
				};
			});

			// Prepare consequences data with ranks
			const consequences = circumstancesSection.consequences.map(c => {
				const def = CONSEQUENCES[c.name];
				return {
					key: c.name,
					name: c.name,
					rank: c.rank,
					description: def.description.firstParagraph(),
					ranked: def.ranked,
					rankDescription: def.descriptionForRank?.(c.rank),
				};
			});

			// Prepare other circumstances
			const otherCircumstances = circumstancesSection.otherCircumstances;

			return {
				resources,
				conditions,
				consequences,
				otherCircumstances,
			};
		} catch (err) {
			console.warn('Failed to create circumstances section:', err);
			return null;
		}
	}

	private getActionTypeIcon(type: ActionType): string {
		switch (type) {
			case ActionType.Movement:
				return 'fas fa-running';
			case ActionType.Attack:
				return 'fas fa-fist-raised';
			case ActionType.Defense:
				return 'fas fa-shield';
			case ActionType.Support:
				return 'fas fa-hand-holding';
			case ActionType.Heroic:
				return 'fas fa-star';
			case ActionType.Meta:
				return 'fas fa-cog';
			default:
				return 'fas fa-star';
		}
	}

	private getConditionIcon(condition: Condition): string {
		const iconMap: Record<Condition, string> = {
			[Condition.Blessed]: 'fas fa-sun',
			[Condition.Blinded]: 'fas fa-eye-slash',
			[Condition.Distracted]: 'fas fa-dizzy',
			[Condition.Distraught]: 'fas fa-heart-broken',
			[Condition.Frightened]: 'fas fa-ghost',
			[Condition.Immobilized]: 'fas fa-chain',
			[Condition.Incapacitated]: 'fas fa-skull',
			[Condition.OffGuard]: 'fas fa-shield-slash',
			[Condition.Prone]: 'fas fa-person-falling',
			[Condition.Silenced]: 'fas fa-volume-mute',
			[Condition.Unconscious]: 'fas fa-bed',
		};
		return iconMap[condition] || 'fas fa-exclamation-triangle';
	}

	override async _onRender(): Promise<void> {
		const root = this.element;
		if (!root || !this.getCurrentActorId()) return;

		// Handle other circumstance input changes
		const otherCircumstanceInputs = root.querySelectorAll<HTMLInputElement>(
			'.other-circumstance-input[data-circumstance-index]',
		);
		otherCircumstanceInputs.forEach(input => {
			input.addEventListener('change', async () => {
				const index = parseInt(input.dataset.circumstanceIndex || '-1');
				if (index >= 0) {
					await this.handleUpdateOtherCircumstance(index, input.value.trim());
				}
			});
		});

		this.addActionsEventHandlers(root);

		// Add misc textarea event handler
		const miscTextarea = root.querySelector('[data-action="update-misc"]') as HTMLTextAreaElement;
		if (miscTextarea) {
			// Get the value from the prepared context
			const miscData = this.#context?.miscData as { value: string } | undefined;
			if (miscData?.value !== undefined) {
				miscTextarea.value = miscData.value;
			}
			miscTextarea.addEventListener('blur', async () => {
				await this.handleMiscUpdate(miscTextarea.value);
			});
		}
	}

	/** Shows the tab right away, without rendering again. */
	private selectTab(tab: string): void {
		this.#activeTab = tab;
		this.element?.querySelectorAll<HTMLElement>('.tab-button, .tab-panel').forEach(({ classList, dataset }) => {
			classList.toggle('active', (dataset.tab ?? dataset.tabPanel) === tab);
		});
	}

	private selectActionsTab(tab: string): void {
		this.#actionsUIState.activeTab = tab;
		void this.render(false);
	}

	private toggleExpandedItem(header: HTMLElement): void {
		const itemIndex = Number(header.dataset.itemIndex);
		const isExpanded = !this.#expandedItems.has(itemIndex);
		if (isExpanded) {
			this.#expandedItems.add(itemIndex);
		} else {
			this.#expandedItems.delete(itemIndex);
		}
		header.closest('.equipment-item')?.classList.toggle('expanded', isExpanded);
	}

	private addActionsEventHandlers(root: HTMLElement): void {
		// Show All checkbox
		const showAllCheckbox = root.querySelector<HTMLInputElement>('[data-action="toggle-actions-show-all"]');
		if (showAllCheckbox) {
			showAllCheckbox.addEventListener('change', () => {
				this.#actionsUIState.showAll = showAllCheckbox.checked;
				// Re-render to update filtered actions
				void this.render(false);
			});
		}

		// Generic input update handler for all input types
		// This uses the input's own setter to update state, keeping the VTT code truly generic
		const inputElements = root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-action="update-input"]');
		inputElements.forEach(element => {
			const eventType = element.tagName === 'SELECT' ? 'change' : 'change';
			element.addEventListener(eventType, () => {
				const inputKey = element.dataset.inputKey;
				if (!inputKey) return;

				const characterSheet = this.getCharacterSheet();
				if (!characterSheet) return;

				// Recreate the actions section to get access to input setters
				const actionsSection = this.createActionsSection(characterSheet);

				// Find the input by key across all action type tabs
				let foundInput = null;
				for (const actionType of Object.values(ActionType)) {
					const tab = actionsSection.tabs[actionType];
					foundInput = tab.inputs.find(inp => inp.key === inputKey);
					if (foundInput) break;
				}

				if (foundInput) {
					// Call the input's setter with the value from the DOM
					if (foundInput instanceof DropdownInput) {
						const selectedIndex = parseInt((element as HTMLSelectElement).value);
						const selectedValue = foundInput.options[selectedIndex];
						if (selectedValue !== undefined) {
							foundInput.setter(selectedValue);
						}
					} else if (foundInput instanceof DistanceInput) {
						const value = parseInt((element as HTMLInputElement).value) || 0;
						foundInput.setter(Distance.of(value));
					} else if (foundInput instanceof NumberInput) {
						const value = parseInt((element as HTMLInputElement).value) || 0;
						foundInput.setter(value);
					}
				}

				// Re-render to update content
				void this.render(false);
			});
		});

		// Arcane control handlers
		const arcaneSchoolSelects = root.querySelectorAll<HTMLSelectElement>('[data-action="select-arcane-school"]');
		arcaneSchoolSelects.forEach(select => {
			select.addEventListener('change', () => {
				this.#arcaneUIState.selectedSchoolIndex = parseInt(select.value);
				void this.render(false);
			});
		});

		const arcaneAttackOptionSelects = root.querySelectorAll<HTMLSelectElement>(
			'[data-action="select-arcane-attack-option"]',
		);
		arcaneAttackOptionSelects.forEach(select => {
			select.addEventListener('change', () => {
				this.#arcaneUIState.selectedAttackOptionIndex = parseInt(select.value);
				void this.render(false);
			});
		});

		const arcaneCastingTimeSelects = root.querySelectorAll<HTMLSelectElement>(
			'[data-action="select-arcane-casting-time"]',
		);
		arcaneCastingTimeSelects.forEach(select => {
			select.addEventListener('change', () => {
				const newIndex = parseInt(select.value);
				this.#arcaneUIState.selectedCastingTimeIndex = newIndex;
				// Reset focus cost index when casting time changes (available options may have changed)
				this.#arcaneUIState.selectedFocusCostIndex = 0;
				void this.render(false);
			});
		});

		const arcaneFocusCostSelects = root.querySelectorAll<HTMLSelectElement>('[data-action="select-arcane-focus-cost"]');
		arcaneFocusCostSelects.forEach(select => {
			select.addEventListener('change', () => {
				this.#arcaneUIState.selectedFocusCostIndex = parseInt(select.value);
				void this.render(false);
			});
		});

		const arcaneRangeInputs = root.querySelectorAll<HTMLInputElement>('[data-action="set-arcane-range"]');
		arcaneRangeInputs.forEach(input => {
			input.addEventListener('change', () => {
				const value = parseInt(input.value);
				this.#arcaneUIState.selectedRange = Distance.of(value);
				void this.render(false);
			});
		});

		const arcaneSomaticSelects = root.querySelectorAll<HTMLSelectElement>(
			'[data-action="select-arcane-somatic-component"]',
		);
		arcaneSomaticSelects.forEach(select => {
			select.addEventListener('change', () => {
				this.#arcaneUIState.selectedSomaticComponentIndex = parseInt(select.value);
				void this.render(false);
			});
		});

		const arcaneVerbalSelects = root.querySelectorAll<HTMLSelectElement>(
			'[data-action="select-arcane-verbal-component"]',
		);
		arcaneVerbalSelects.forEach(select => {
			select.addEventListener('change', () => {
				this.#arcaneUIState.selectedVerbalComponentIndex = parseInt(select.value);
				void this.render(false);
			});
		});

		const arcaneFocalSelects = root.querySelectorAll<HTMLSelectElement>(
			'[data-action="select-arcane-focal-component"]',
		);
		arcaneFocalSelects.forEach(select => {
			select.addEventListener('change', () => {
				this.#arcaneUIState.selectedFocalComponentIndex = parseInt(select.value);
				void this.render(false);
			});
		});

		// Variable parameter inputs (for spell augmentation, etc.)
		const variableInputs = root.querySelectorAll<HTMLInputElement>('[data-action="set-variable-parameter"]');
		variableInputs.forEach(input => {
			input.addEventListener('change', () => {
				const actionSlug = input.dataset.actionSlug;
				const parameterKey = input.dataset.parameterKey;
				if (actionSlug && parameterKey) {
					// Store in arcane state for now (could be extended for other types)
					if (!this.#arcaneUIState.spellAugmentationValues[actionSlug]) {
						this.#arcaneUIState.spellAugmentationValues[actionSlug] = {};
					}
					const amount = Math.max(1, parseInt(input.value) || 1);
					this.#arcaneUIState.spellAugmentationValues[actionSlug][parameterKey] = amount;
					void this.render(false);
				}
			});
		});
	}

	/** Finds an action, spell or divine channeling. */
	private findActionRow(characterSheet: CharacterSheet, slug: string | undefined): ActionRow | undefined {
		const { tabs } = this.createActionsSection(characterSheet, true);
		const rows = [
			...Object.values(tabs).flatMap(tab => tab.actions),
			...(this.prepareArcaneData(characterSheet)?.arcaneSection.spells ?? []),
			this.prepareDivineData(characterSheet)?.divineSection.pureDivineChanneling,
		];
		return rows.find(row => row?.slug === slug);
	}

	private async handleConsumeActionCost(slug: string | undefined): Promise<void> {
		await this.withActor('open resource consumption modal', async actor => {
			const characterSheet = this.getCharacterSheet();
			const row = characterSheet && this.findActionRow(characterSheet, slug);
			if (!row) {
				console.warn('Action not found:', slug);
				return;
			}
			const costs = row.cost?.actionCosts ?? [];
			await openConsumeResourceModal({ parent: this, actor, characterSheet, costs, actionName: row.title });
		});
	}

	private async handleConsumeSpellCost(): Promise<void> {
		await this.withActor('open spell cost modal', async actor => {
			const characterSheet = this.getCharacterSheet();
			const arcaneData = this.prepareArcaneData(characterSheet);
			if (!characterSheet || !arcaneData) return;

			const costs = arcaneData.arcaneSection.fundamentalSpellCost.actionCosts;
			await openConsumeResourceModal({
				parent: this,
				actor,
				characterSheet,
				costs,
				actionName: 'Fundamental Arcane Spell',
			});
		});
	}

	private async handleFundamentalSpellRoll({ useModal }: { useModal: boolean }): Promise<void> {
		await this.withActor('roll fundamental spell', async () => {
			const arcaneData = this.prepareArcaneData(this.getCharacterSheet());
			if (!arcaneData) return;

			await this.rollDice({
				check: arcaneData.fundamentalCheck,
				targetDC: 15, // TODO: reconsider
				useModal,
			});
		});
	}

	/** Rolls one of the checks of an action, spell or divine channeling. */
	private async handleCheckRoll({
		slug,
		parameterIndex,
		useModal,
	}: {
		slug: string | undefined;
		parameterIndex: number;
		useModal: boolean;
	}): Promise<void> {
		await this.withActor('roll check', async () => {
			const characterSheet = this.getCharacterSheet();
			const row = characterSheet && this.findActionRow(characterSheet, slug);
			const data = row?.boxes[parameterIndex]?.data;
			if (!(data instanceof ActionRowCheckBox)) {
				console.warn('Could not find check data for action:', slug);
				return;
			}
			await this.rollDice({ check: data.check, targetDC: data.targetDC, useModal });
		});
	}

	private async handleImport(): Promise<void> {
		await this.withActor('import character', async actor => {
			const shareString = await promptText({ parent: this, title: 'Import Character', label: 'Share String' });
			if (!shareString) return;

			await importActorPropsFromShareString(actor, shareString);
			await this.render(false);
		});
	}

	private async handleExport(): Promise<void> {
		await this.withActor('export character', async actor => {
			await navigator.clipboard.writeText(exportActorPropsToShareString(actor));
			showNotification('info', 'Share string copied to clipboard');
		});
	}

	/** Runs an action on the current actor and reports any failure. */
	private async withActor(action: string, run: (actor: ActorLike) => Promise<void>): Promise<void> {
		const actor = this.getCurrentActor();
		if (!actor) {
			return showNotification('warn', 'Actor not found');
		}

		try {
			await run(actor);
		} catch (err) {
			console.error(`Failed to ${action}:`, err);
			showNotification('error', `Failed to ${action}`);
		}
	}

	private async handleResourceChange(resource: Resource, delta: number): Promise<void> {
		await this.withActor('update resource', async actor => {
			const newValue = await changeActorResource(actor, resource, delta);

			// Update the resource value directly in the DOM for instant feedback
			const root = this.element;
			if (root) {
				const resourceValueElement = root
					.querySelector(`[data-resource="${resource}"]`)
					?.closest('.resource-control')
					?.querySelector('.resource-value');
				if (resourceValueElement) {
					const props = getCharacterProps(actor);
					const updatedCharacterSheet = CharacterSheet.from({ ...props, [resource]: newValue.toString() });
					const updatedResourceInfo = updatedCharacterSheet.getResource(resource);
					resourceValueElement.textContent = `${updatedResourceInfo.current}/${updatedResourceInfo.max}`;
				}
			}
		});
	}

	private async handleEndTurn(): Promise<void> {
		await this.withActor('end turn', async actor => {
			// Restore Action Points to max
			const currentProps = parseCharacterProps(actor);
			const { max } = CharacterSheet.from(currentProps).getResource(Resource.ActionPoint);
			await updateActorProps(actor, { ...currentProps, [Resource.ActionPoint]: max.toString() });

			showNotification('info', 'Turn ended: Action Points restored');
		});
	}

	// Note: Token conditions will be synced automatically when the sheet re-renders after a rest
	private async handleLongRest(): Promise<void> {
		const confirmed = await confirmAction({
			parent: this,
			title: 'Long Rest',
			message: [
				'Are you sure you want to take a Long Rest?',
				'This will refill all points except Heroism, add 1 Heroism Point, and clear 3 ranks of Exhaustion.',
			].join(' '),
		});
		if (!confirmed) return;

		await this.withActor('perform long rest', async actor => {
			await performLongRest(actor);
			await updateActorProps(actor, applyRestToProps(parseCharacterProps(actor), -3));

			showNotification(
				'info',
				'Long rest complete: all points refilled, +1 heroism, cleared conditions, -3 exhaustion',
			);
		});
	}

	private async handleShortRest(): Promise<void> {
		const confirmed = await confirmAction({
			parent: this,
			title: 'Short Rest',
			message: [
				'Are you sure you want to take a Short Rest?',
				'This will refill all points except Heroism and add 1 rank of Exhaustion.',
			].join(' '),
		});
		if (!confirmed) return;

		await this.withActor('perform short rest', async actor => {
			const currentProps = parseCharacterProps(actor);
			const characterSheet = CharacterSheet.from(currentProps);
			const updatedProps = applyRestToProps(currentProps, 1);

			// Restore all resources except heroism
			Object.values(Resource).forEach(resource => {
				if (resource !== Resource.HeroismPoint) {
					const { max } = characterSheet.getResource(resource);
					updatedProps[resource] = max.toString();
				}
			});

			await updateActorProps(actor, updatedProps);

			showNotification(
				'info',
				'Short rest complete: all points refilled except heroism, cleared conditions, +1 exhaustion',
			);
		});
	}

	private async handleAddCircumstance<T extends string>(kind: CircumstanceKind<T>): Promise<void> {
		await this.withActor(`add ${kind.label.toLowerCase()}`, async actor => {
			const added = await askForCircumstance({ parent: this, kind, existing: getCircumstances(actor, kind) });
			if (!added) return;

			await updateCircumstances(actor, kind, current => [...current, added]);

			const { name, rank } = added;
			showNotification('info', `Added: ${name}${rank > 0 ? ` (Rank ${rank})` : ''}`);
		});
	}

	private async handleRemoveCircumstance<T extends string>(kind: CircumstanceKind<T>, name: T): Promise<void> {
		const label = kind.label.toLowerCase();
		await this.withActor(`remove ${label}`, async actor => {
			await updateCircumstances(actor, kind, current => current.filter(c => c.name !== name));

			showNotification('info', `Removed ${label}: ${name}`);
		});
	}

	private async handleAdjustCircumstanceRank<T extends string>(
		kind: CircumstanceKind<T>,
		name: T,
		delta: number,
	): Promise<void> {
		await this.withActor(`adjust ${kind.label.toLowerCase()} rank`, async actor => {
			const updated = await updateCircumstances(actor, kind, current => {
				return Circumstances.adjustRank(current, name, delta);
			});

			const adjusted = updated.find(c => c.name === name);
			showNotification('info', adjusted ? `Updated ${name} rank to ${adjusted.rank}` : `Removed: ${name}`);
		});
	}

	private async handleAddOtherCircumstance(): Promise<void> {
		const input = this.element?.querySelector<HTMLInputElement>('[data-new-circumstance]');
		const value = input?.value.trim();
		if (!input || !value) return;

		await this.withActor('add circumstance', async actor => {
			await updateOtherCircumstances(actor, current => [...current, value]);
			input.value = '';

			showNotification('info', 'Added circumstance');
		});
	}

	private async handleRemoveOtherCircumstance(index: number): Promise<void> {
		await this.withActor('remove circumstance', async actor => {
			await updateOtherCircumstances(actor, current => current.toSpliced(index, 1));

			showNotification('info', 'Removed circumstance');
		});
	}

	private async handleUpdateOtherCircumstance(index: number, value: string): Promise<void> {
		await this.withActor('update circumstance', async actor => {
			await updateOtherCircumstances(actor, current => current.with(index, value));

			showNotification('info', 'Updated circumstance');
		});
	}

	private async handleMiscUpdate(value: string): Promise<void> {
		await this.withActor('update misc notes', async actor => {
			await updateActorProps(actor, { ...parseCharacterProps(actor), misc: value.trim() });
		});
	}

	private async handleRawStatRoll({
		statType,
		useModal,
	}: {
		statType: StatType | DerivedStatType;
		useModal: boolean;
	}): Promise<void> {
		const check = this.getStatCheck(statType);
		if (!check) {
			return showNotification('warn', `Failed to get stat check for ${statType}`);
		}

		await this.rollDice({
			check,
			targetDC: undefined,
			useModal: useModal,
		});
	}

	private getStatCheck(statType: StatType | DerivedStatType): Check | undefined {
		try {
			const characterSheet = this.getCharacterSheet();
			if (!characterSheet) return undefined;

			const checkFactory = new CheckFactory({ characterSheet });
			return checkFactory.stat({
				statType,
				mode: CheckMode.Static,
				nature: CheckNature.Active,
			});
		} catch (err) {
			console.warn('Failed to get stat breakdown:', err);
			return undefined;
		}
	}

	private async handleShieldBlock({ itemIndex, useModal }: { itemIndex: number; useModal: boolean }): Promise<void> {
		const characterSheet = this.getCharacterSheet();
		if (!characterSheet) {
			showNotification('warn', 'Character sheet data not found');
			return;
		}

		const { equipment } = characterSheet;
		const shield = equipment.shieldModes().find(({ item }) => item === equipment.items[itemIndex]);
		if (!shield) {
			showNotification('warn', 'This item is not an equipped shield');
			return;
		}

		const checkFactory = new CheckFactory({ characterSheet });
		const armor = this.getSelectedArmor();
		const check = checkFactory.shield({ armor, shield });

		await this.rollDice({
			check,
			targetDC: undefined,
			useModal,
		});
	}

	private async handleToggleEquipped(itemIndex: number): Promise<void> {
		await this.withActor('equip or unequip item', async actor => {
			const props = parseCharacterProps(actor);
			const items = Equipment.from(props.equipment).items.map((item, index) => {
				return index === itemIndex ? item.copyWith({ isEquipped: !item.isEquipped }) : item;
			});

			// these are positions in the list of equipped items, which is about to change
			this.#actionsUIState.selectedWeaponIndex = 0;
			this.#actionsUIState.selectedArmor = null;
			this.#actionsUIState.selectedShield = null;
			await updateActorProps(actor, { ...props, equipment: new Equipment(items).toProp() });
		});
	}

	private async openEquipmentEditor(itemIndex?: number): Promise<void> {
		await this.withActor('open equipment editor', async actor => {
			await EquipmentEditorModal.open({
				actorId: actor.id,
				...(itemIndex !== undefined ? { itemIndex } : {}),
				onUpdate: () => {
					void this.render(false);
				},
			});
		});
	}

	private async handleWeaponAttack({
		weaponMode,
		useModal,
	}: {
		weaponMode: WeaponModeOption | undefined;
		useModal: boolean;
	}): Promise<void> {
		if (!weaponMode) {
			return showNotification('warn', 'This item is not an equipped weapon');
		}
		const check = this.getWeaponCheck(weaponMode);
		if (!check) {
			return showNotification('warn', `Failed to get weapon check for ${weaponMode.toString()}`);
		}

		await this.rollDice({
			check,
			targetDC: undefined,
			useModal,
		});
	}

	private getWeaponCheck(weaponMode: WeaponModeOption): Check | undefined {
		try {
			const characterSheet = this.getCharacterSheet();
			if (!characterSheet) return undefined;

			const checkFactory = new CheckFactory({ characterSheet });
			return checkFactory.weapon({ weaponMode });
		} catch (err) {
			console.warn('Failed to get stat breakdown:', err);
			return undefined;
		}
	}

	private parseStatType(statTypeName: string): StatType | DerivedStatType {
		const stats = StatType.values;
		const candidate = stats.filter(s => s.name === statTypeName)[0];
		return candidate ?? (statTypeName as DerivedStatType);
	}

	private async rollDice({
		check,
		targetDC,
		useModal,
	}: {
		check: Check;
		targetDC: number | undefined;
		useModal: boolean;
	}): Promise<void> {
		const characterSheet = this.getCharacterSheet();
		if (!characterSheet) {
			return showNotification('warn', 'Character sheet data not found');
		}
		await rollDice({ parent: this, characterSheet, check, targetDC, useModal });
	}
}
