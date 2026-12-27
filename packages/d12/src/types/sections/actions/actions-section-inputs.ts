import { CharacterSheet } from '../../character/character-sheet.js';
import { ArmorModeOption, ShieldModeOption, WeaponModeOption } from '../../character/equipment.js';
import { Action, ActionType } from '../../core/actions.js';
import { AttackSetups, SelectedSetup } from '../../core/attack-setups.js';
import { PassiveCoverType } from '../../core/cover.js';
import { Feat } from '../../core/feats.js';
import { Trait } from '../../core/traits.js';
import { DerivedStatType } from '../../stats/derived-stat.js';
import { Resource } from '../../stats/resources.js';
import { CircumstanceModifier } from '../../stats/stat-tree.js';
import { StatType } from '../../stats/stat-type.js';
import { Distance } from '../../stats/value.js';
import { DropdownInput, FixedDistanceInput, ResourceInput, SectionInput } from '../common/section-inputs.js';
import { Ranged, RangeAdjustments } from '../../core/ranged.js';

export class ActionTabInputValues {
	selectedWeaponMode: WeaponModeOption;
	selectedSetup: SelectedSetup;
	selectedRangeValue: number;
	selectedDefenseRealm: StatType;
	selectedPassiveCover: PassiveCoverType;
	heightIncrements: number;
	selectedArmor: ArmorModeOption | 'None';
	selectedShield: ShieldModeOption | 'None';

	/** The setup, range, cover and height are only known once an attack is being made; see `AttackPlan`. */
	constructor({
		selectedWeaponMode,
		selectedSetup = 'None',
		selectedRangeValue = 0,
		selectedDefenseRealm = StatType.Body,
		selectedPassiveCover = PassiveCoverType.None,
		heightIncrements = 0,
		selectedArmor = 'None',
		selectedShield = 'None',
	}: {
		selectedWeaponMode: WeaponModeOption;
		selectedSetup?: SelectedSetup;
		selectedRangeValue?: number;
		selectedDefenseRealm?: StatType;
		selectedPassiveCover?: PassiveCoverType;
		heightIncrements?: number;
		selectedArmor?: ArmorModeOption | 'None';
		selectedShield?: ShieldModeOption | 'None';
	}) {
		this.selectedWeaponMode = selectedWeaponMode;
		this.selectedSetup = AttackSetups.forWeapon(selectedSetup, selectedWeaponMode);
		this.selectedRangeValue = selectedRangeValue;
		this.selectedDefenseRealm = selectedDefenseRealm;
		this.selectedPassiveCover = selectedPassiveCover;
		this.heightIncrements = heightIncrements;
		this.selectedArmor = selectedArmor;
		this.selectedShield = selectedShield;
	}

	copyWith({
		selectedWeapon,
		selectedSetup,
		selectedRangeValue,
		selectedDefenseRealm,
		selectedPassiveCover,
		heightIncrements,
		selectedArmor,
		selectedShield,
	}: {
		selectedWeapon?: WeaponModeOption;
		selectedSetup?: SelectedSetup;
		selectedRangeValue?: number;
		selectedDefenseRealm?: StatType;
		selectedPassiveCover?: PassiveCoverType;
		heightIncrements?: number;
		selectedArmor?: ArmorModeOption | 'None';
		selectedShield?: ShieldModeOption | 'None';
	}): ActionTabInputValues {
		return new ActionTabInputValues({
			selectedWeaponMode: selectedWeapon ?? this.selectedWeaponMode,
			selectedSetup: selectedSetup ?? this.selectedSetup,
			selectedRangeValue: selectedRangeValue ?? this.selectedRangeValue,
			selectedDefenseRealm: selectedDefenseRealm ?? this.selectedDefenseRealm,
			selectedPassiveCover: selectedPassiveCover ?? this.selectedPassiveCover,
			heightIncrements: heightIncrements ?? this.heightIncrements,
			selectedArmor: selectedArmor ?? this.selectedArmor,
			selectedShield: selectedShield ?? this.selectedShield,
		});
	}

	weaponModifier = (): CircumstanceModifier | null => {
		return this.selectedWeaponMode?.getEquipmentModifier();
	};

	rangeAdjustments = (sheet: CharacterSheet): RangeAdjustments => {
		const hasRefinedAiming = this.selectedSetup === Action.Aim && sheet.feats.hasFeat(Feat.RefinedAiming);
		const finesse = sheet.getStatTree().getModifier(StatType.Finesse).value.value;
		return {
			baseRangeBonus: hasRefinedAiming ? Math.max(0, finesse) : 0,
			ignoredIncrements: AttackSetups.getEffect(this.selectedSetup).ignoredRangeIncrements ?? 0,
		};
	};

	rangeIncrementModifier = (sheet: CharacterSheet): CircumstanceModifier | null => {
		if (
			!this.selectedWeaponMode ||
			!this.selectedRangeValue ||
			this.selectedWeaponMode.mode.rangeType !== Trait.Ranged
		) {
			return null;
		}

		return Ranged.computeRangeIncrementModifier({
			weaponModeOption: this.selectedWeaponMode,
			range: Distance.of(this.selectedRangeValue),
			adjustments: this.rangeAdjustments(sheet),
		});
	};

	passiveCoverModifier = (): CircumstanceModifier | null => {
		return Ranged.computeCoverModifier(this.selectedPassiveCover);
	};

	heightIncrementsModifier = (): CircumstanceModifier | null => {
		return Ranged.computeHeightIncrementsModifier(this.heightIncrements);
	};
}

export class ActionsSectionInputFactory {
	sheet: CharacterSheet;
	inputValues: ActionTabInputValues;
	update: (current: ActionTabInputValues) => void;

	// derived fields
	movementValue: { value: Distance; description: string };
	weaponModes: WeaponModeOption[];
	armors: (ArmorModeOption | 'None')[];
	shields: (ShieldModeOption | 'None')[];

	constructor({
		sheet,
		inputValues,
		update,
	}: {
		sheet: CharacterSheet;
		inputValues: ActionTabInputValues;
		update: (current: ActionTabInputValues) => void;
	}) {
		this.sheet = sheet;
		this.inputValues = inputValues;
		this.update = update;

		// derived fields
		this.movementValue = this.sheet.getStatTree().getDistance(DerivedStatType.Movement);
		this.weaponModes = this.sheet.equipment.weaponOptions();
		this.armors = this.sheet.equipment.armorOptions();
		this.shields = this.sheet.equipment.shieldOptions();
	}

	getInputsForActionType(type: ActionType): SectionInput[] {
		return this.getInputsForActionTypeOrUndefined(type).filter((e): e is SectionInput => e !== undefined);
	}

	private getInputsForActionTypeOrUndefined(type: ActionType): (SectionInput | undefined)[] {
		const isBodyDefense = this.inputValues.selectedDefenseRealm?.name === 'Body';

		switch (type) {
			case ActionType.Movement:
				return [this.movement(), this.resource(Resource.ActionPoint)];
			case ActionType.Attack:
				return [this.weaponMode()];
			case ActionType.Defense:
				return [
					this.defenseRealm(),
					isBodyDefense ? this.armor() : undefined,
					isBodyDefense ? this.shield() : undefined,
				];
			case ActionType.Support:
				return [
					this.resource(Resource.ActionPoint),
					this.resource(Resource.VitalityPoint),
					this.resource(Resource.FocusPoint),
					this.resource(Resource.SpiritPoint),
				];
			case ActionType.Heroic:
				return [this.resource(Resource.ActionPoint), this.resource(Resource.HeroismPoint)];
			case ActionType.Meta:
				return [];
		}
	}

	private movement(): SectionInput {
		return new FixedDistanceInput({
			key: `action-inputs-movement`,
			label: 'Movement',
			tooltip: this.movementValue.description,
			value: this.movementValue.value,
		});
	}

	private resource(resource: Resource): SectionInput {
		return new ResourceInput({
			key: `action-inputs-${resource}`,
			resource: resource,
		});
	}

	private weaponMode(): SectionInput {
		return new DropdownInput<WeaponModeOption>({
			key: `action-inputs-weapon-mode`,
			label: 'Weapon',
			tooltip: 'Select the weapon to use for the attack',
			options: this.weaponModes,
			describe: weaponMode => weaponMode.description,
			getter: () => this.inputValues.selectedWeaponMode,
			setter: weaponMode => {
				this.update(this.inputValues.copyWith({ selectedWeapon: weaponMode }));
			},
		});
	}

	private defenseRealm(): SectionInput {
		return new DropdownInput<StatType>({
			key: `action-inputs-defense-realm`,
			label: 'Realm',
			tooltip: 'Select the Realm of the attack you are defending against.',
			options: StatType.realms,
			describe: realm => realm.name,
			getter: () => this.inputValues.selectedDefenseRealm,
			setter: realm => {
				this.update(this.inputValues.copyWith({ selectedDefenseRealm: realm }));
			},
		});
	}

	private armor(): SectionInput {
		return new DropdownInput<ArmorModeOption | 'None'>({
			key: `action-inputs-armor`,
			label: 'Armor',
			tooltip: 'Armor is applied to the any **Body Defense** check.',
			options: this.armors,
			describe: armor => (armor === 'None' ? 'No Armor' : armor.description),
			getter: () => this.inputValues.selectedArmor,
			setter: armor => {
				this.update(this.inputValues.copyWith({ selectedArmor: armor }));
			},
		});
	}

	private shield(): SectionInput {
		return new DropdownInput<ShieldModeOption | 'None'>({
			key: `action-inputs-shield`,
			label: 'Shield',
			tooltip: 'Select the shield to use for the Body Defense check.',
			options: this.shields,
			describe: shield => (shield === 'None' ? 'No Shield' : shield.description),
			getter: () => this.inputValues.selectedShield,
			setter: shield => {
				this.update(this.inputValues.copyWith({ selectedShield: shield }));
			},
		});
	}
}
