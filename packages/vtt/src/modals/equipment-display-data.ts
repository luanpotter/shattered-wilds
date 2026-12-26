import { Prose } from '@shattered-wilds/commons';
import {
	ArmorMode,
	CharacterSheet,
	Equipment,
	Item,
	ItemMode,
	MODE_TYPE_LABELS,
	ModeType,
	PRIMARY_WEAPON_TYPES,
	ResourceCost,
	ShieldMode,
	WeaponMode,
	WeaponModeOption,
} from '@shattered-wilds/d12';

interface WeaponModeDisplay {
	modeType: ModeType.Weapon;
	/** The position of this mode in the weapon options of the character, or -1 if it is not equipped. */
	idx: number;
	type: string;
	bonus: string;
	range: string;
	attackStat: string;
	primaryAttribute: string;
}

interface ArmorModeDisplay {
	modeType: ModeType.Armor;
	type: string;
	bonus: string;
	dexPenalty: string | null;
}

interface ShieldModeDisplay {
	modeType: ModeType.Shield;
	type: string;
	bonus: string;
}

interface ArcaneModeDisplay {
	modeType: ModeType.Arcane;
	bonus: string;
	category: string;
	componentType: string;
	costs: string;
}

type ModeDisplay = WeaponModeDisplay | ArmorModeDisplay | ShieldModeDisplay | ArcaneModeDisplay;

interface EquipmentItemDisplay {
	name: string;
	modesSummary: string;
	description: Prose | undefined;
	itemType: string;
	isEquipped: boolean;
	/** Items without a slot cannot be equipped. */
	isEquippable: boolean;
	traits: string[];
	modes: ModeDisplay[];
}

/** What the equipment tab of the actor sheet shows. */
export interface EquipmentDisplayData {
	isEmpty: boolean;
	items: (EquipmentItemDisplay & { isExpanded: boolean })[];
}

export const prepareEquipmentDisplayData = (
	characterSheet: CharacterSheet | undefined,
	expandedItems: ReadonlySet<number>,
): EquipmentDisplayData | null => {
	if (!characterSheet) {
		return null;
	}

	try {
		const { equipment } = characterSheet;
		const weaponIndexByMode = buildWeaponModeIndex(equipment);
		const items = equipment.items.map((item, index) => ({
			...buildEquipmentItemDisplay(item, weaponIndexByMode),
			isExpanded: expandedItems.has(index),
		}));
		return { isEmpty: items.length === 0, items };
	} catch (error) {
		console.warn('Failed to prepare equipment data:', error);
		return { isEmpty: true, items: [] };
	}
};

const buildWeaponModeIndex = (equipment: Equipment): Map<WeaponMode, number> => {
	const indexByMode = new Map<WeaponMode, number>();
	const options = equipment.weaponOptions();

	options.forEach((option, idx) => {
		if (option === WeaponModeOption.unarmed || option === WeaponModeOption.shieldBash) {
			return;
		}
		indexByMode.set(option.mode, idx);
	});

	return indexByMode;
};

const buildEquipmentItemDisplay = (item: Item, weaponIndexByMode: Map<WeaponMode, number>): EquipmentItemDisplay => {
	return {
		name: item.name,
		modesSummary: item.modesSummary,
		description: item.description ? Prose.fromPlayer(item.description) : undefined,
		itemType: buildItemType(item),
		isEquipped: item.isEquipped,
		isEquippable: item.isEquippable,
		traits: item.traits,
		modes: item.modes.map(mode => buildModeDisplay(mode, weaponIndexByMode)),
	};
};

const buildItemType = (item: Item): string => {
	const labels = new Set(item.modes.map(mode => MODE_TYPE_LABELS[mode.modeType]));
	return labels.size === 0 ? 'Equipment' : [...labels].join(' / ');
};

const buildModeDisplay = (mode: ItemMode, weaponIndexByMode: Map<WeaponMode, number>): ModeDisplay => {
	if (mode instanceof WeaponMode) {
		const attackStat = PRIMARY_WEAPON_TYPES[mode.type].statType.name;
		return {
			modeType: ModeType.Weapon,
			idx: weaponIndexByMode.get(mode) ?? -1,
			type: mode.type,
			bonus: mode.bonus.description,
			range: mode.range.description,
			attackStat,
			primaryAttribute: `Primary: ${attackStat}`,
		};
	}

	if (mode instanceof ArmorMode) {
		return {
			modeType: ModeType.Armor,
			type: mode.type,
			bonus: mode.bonus.description,
			dexPenalty: mode.dexPenalty.isNotZero ? mode.dexPenalty.description : null,
		};
	}

	if (mode instanceof ShieldMode) {
		return {
			modeType: ModeType.Shield,
			type: mode.type,
			bonus: mode.bonus.description,
		};
	}

	return {
		modeType: ModeType.Arcane,
		bonus: mode.bonus.description,
		category: mode.category,
		componentType: mode.component,
		costs: formatResourceCosts(mode.costs),
	};
};

const formatResourceCosts = (costs: ResourceCost[]): string => {
	return costs.map(cost => cost.shortDescription).join(', ');
};
