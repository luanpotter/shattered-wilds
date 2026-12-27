import { filterInstanceOf } from '@shattered-wilds/commons';
import { ARCANE_COMPONENT_ITEMS, ArcaneSpellComponentOption, ArcaneSpellComponentType } from '../core/arcane.js';
import { Trait } from '../core/traits.js';
import { Resource, ResourceCost } from '../stats/resources.js';
import { CircumstanceModifier, ModifierSource } from '../stats/stat-tree.js';
import { StatType } from '../stats/stat-type.js';
import { Bonus, Distance } from '../stats/value.js';
import { EquipmentSerializer } from './equipment-serializer.js';

export enum SlotType {
	Armor = 'Armor',
	OneHand = 'One Hand',
	TwoHands = 'Two Hands',
	Free = 'Free',
	None = 'None',
}

const Slots = {
	/** Held items such as Weapons or Arcane Components must be either One Handed or Two Handed. */
	heldItemSlotByTraits: (traits: Trait[]): SlotType => {
		return traits.includes(Trait.TwoHanded) ? SlotType.TwoHands : SlotType.OneHand;
	},

	/** Mapping of slot types to number of hands it occupies. */
	slotToHands: (slot: SlotType): number => {
		switch (slot) {
			case SlotType.OneHand:
				return 1;
			case SlotType.TwoHands:
				return 2;
			default:
				return 0;
		}
	},
};

export enum PrimaryWeaponType {
	Unarmed = 'Unarmed',
	Thrown = 'Thrown',
	LightMelee = 'Light Melee',
	Ranged = 'Ranged',
	HeavyMelee = 'Heavy Melee',
}

export interface PrimaryWeaponTypeDefinition {
	statType: StatType;
	rangeType: Trait.Melee | Trait.Ranged;
	powerTier: number;
}

export const PRIMARY_WEAPON_TYPES: Record<PrimaryWeaponType, PrimaryWeaponTypeDefinition> = {
	[PrimaryWeaponType.Unarmed]: { statType: StatType.STR, rangeType: Trait.Melee, powerTier: 0 },
	[PrimaryWeaponType.Thrown]: { statType: StatType.STR, rangeType: Trait.Ranged, powerTier: 1 },
	[PrimaryWeaponType.LightMelee]: { statType: StatType.DEX, rangeType: Trait.Melee, powerTier: 2 },
	[PrimaryWeaponType.Ranged]: { statType: StatType.DEX, rangeType: Trait.Ranged, powerTier: 2 },
	[PrimaryWeaponType.HeavyMelee]: { statType: StatType.STR, rangeType: Trait.Melee, powerTier: 3 },
};

export enum ArmorType {
	LightArmor = 'Light Armor',
	MediumArmor = 'Medium Armor',
	HeavyArmor = 'Heavy Armor',
}

export enum ShieldType {
	SmallShield = 'Small Shield',
	LargeShield = 'Large Shield',
}

export class ShieldTypeDefinition {
	shieldType: ShieldType;
	slotType: SlotType;

	constructor({ shieldType, slotType }: { shieldType: ShieldType; slotType: SlotType }) {
		this.shieldType = shieldType;
		this.slotType = slotType;
	}
}

export const SHIELD_TYPE_DEFINITIONS: Record<ShieldType, ShieldTypeDefinition> = {
	[ShieldType.SmallShield]: new ShieldTypeDefinition({
		shieldType: ShieldType.SmallShield,
		slotType: SlotType.OneHand,
	}),
	[ShieldType.LargeShield]: new ShieldTypeDefinition({
		shieldType: ShieldType.LargeShield,
		slotType: SlotType.TwoHands,
	}),
};

export enum ModeType {
	Weapon = 'weapon',
	Armor = 'armor',
	Shield = 'shield',
	Arcane = 'arcane',
}

export const MODE_TYPE_LABELS: Record<ModeType, string> = {
	[ModeType.Weapon]: 'Weapon',
	[ModeType.Armor]: 'Armor',
	[ModeType.Shield]: 'Shield',
	[ModeType.Arcane]: 'Arcane Component',
};

/**
 * Returns the ModeType if all modes share the same type, null otherwise.
 * Use sparingly - most code should be multi-modal-agnostic.
 */
export const getItemType = (item: Item): ModeType | null => {
	const firstMode = item.modes[0];
	if (!firstMode) return null;
	const firstModeType = firstMode.modeType;
	return item.modes.every(mode => mode.modeType === firstModeType) ? firstModeType : null;
};

interface BaseItemMode {
	modeType: ModeType;
	description: string;
	costs: ResourceCost[];
	bonus: Bonus;
}

export type ItemMode = WeaponMode | ArmorMode | ShieldMode | ArcaneComponentMode;

interface WeaponModeProps {
	type: PrimaryWeaponType;
	bonus: Bonus;
	range?: Distance | undefined;
	costs?: ResourceCost[];
	traits?: Trait[];
}

export class WeaponMode implements BaseItemMode {
	readonly modeType = ModeType.Weapon;
	type: PrimaryWeaponType;
	bonus: Bonus;
	range: Distance;
	costs: ResourceCost[];
	/** Given to the attacks made with it. Not on the item, as throwing a weapon can differ from wielding it. */
	traits: Trait[];

	constructor({ type, bonus, range, costs = [], traits = [] }: WeaponModeProps) {
		this.type = type;
		this.bonus = bonus;
		this.range = range ?? Distance.melee();
		this.costs = costs;
		this.traits = traits;
	}

	copyWith(changes: Partial<WeaponModeProps>): WeaponMode {
		return new WeaponMode({ ...this, ...changes });
	}

	get statType(): StatType {
		return PRIMARY_WEAPON_TYPES[this.type].statType;
	}

	get rangeType(): Trait.Melee | Trait.Ranged {
		return PRIMARY_WEAPON_TYPES[this.type].rangeType;
	}

	get description(): string {
		const details = [this.bonus.description, this.range.description, ...this.traits];
		return `${this.type} (${details.join(', ')})`;
	}

	static simple({
		name,
		type,
		bonus,
		range,
		traits = [],
		modeTraits = [],
	}: {
		name: string;
		type: PrimaryWeaponType;
		bonus: Bonus;
		range?: Distance;
		traits?: Trait[];
		modeTraits?: Trait[];
	}): Item {
		const mode = new WeaponMode({ type, bonus, range, costs: [], traits: modeTraits });
		const slot = Slots.heldItemSlotByTraits(traits);
		return new Item({ name, slot, modes: [mode], traits });
	}
}

interface ArmorModeProps {
	type: ArmorType;
	bonus: Bonus;
	dexPenalty: Bonus;
}

export class ArmorMode implements BaseItemMode {
	readonly modeType = ModeType.Armor;
	type: ArmorType;
	bonus: Bonus;
	dexPenalty: Bonus;
	// can't image an armor mode having costs!
	costs: ResourceCost[] = [];

	constructor({ type, bonus, dexPenalty }: ArmorModeProps) {
		this.type = type;
		this.bonus = bonus;
		this.dexPenalty = dexPenalty;
	}

	copyWith(changes: Partial<ArmorModeProps>): ArmorMode {
		return new ArmorMode({ ...this, ...changes });
	}

	get description(): string {
		const dexPenalty = this.dexPenalty.isNotZero ? `, DEX Penalty: ${this.dexPenalty.description}` : '';
		return `${this.type} ${this.bonus.description}${dexPenalty}`;
	}

	static simple({
		name,
		type,
		bonus,
		dexPenalty,
		traits = [],
	}: {
		name: string;
		type: ArmorType;
		bonus: Bonus;
		dexPenalty: Bonus;
		traits?: Trait[];
	}): Item {
		const mode = new ArmorMode({ type, bonus, dexPenalty });
		const slot = SlotType.Armor;
		return new Item({ name, slot, modes: [mode], traits });
	}
}

interface ShieldModeProps {
	type: ShieldType;
	bonus: Bonus;
	costs: ResourceCost[];
}

export class ShieldMode implements BaseItemMode {
	readonly modeType = ModeType.Shield;
	type: ShieldType;
	bonus: Bonus;
	costs: ResourceCost[];

	constructor({ type, bonus, costs }: ShieldModeProps) {
		this.type = type;
		this.bonus = bonus;
		this.costs = costs;
	}

	copyWith(changes: Partial<ShieldModeProps>): ShieldMode {
		return new ShieldMode({ ...this, ...changes });
	}

	get description(): string {
		return `${this.type} ${this.bonus.description}`;
	}

	static simple({
		name,
		type,
		bonus,
		traits = [],
	}: {
		name: string;
		type: ShieldType;
		bonus: Bonus;
		traits?: Trait[];
	}): Item {
		const mode = new ShieldMode({ type, bonus, costs: [] });
		const slot = SHIELD_TYPE_DEFINITIONS[type].slotType;
		return new Item({ name, slot, modes: [mode], traits });
	}
}

interface ArcaneComponentModeProps {
	category: string;
	component: ArcaneSpellComponentType;
	bonus: Bonus;
	costs: ResourceCost[];
}

export class ArcaneComponentMode implements BaseItemMode {
	readonly modeType = ModeType.Arcane;
	/** Typed by the player, can be empty. */
	category: string;
	component: ArcaneSpellComponentType;
	bonus: Bonus;
	costs: ResourceCost[];

	constructor({ category, component, bonus, costs }: ArcaneComponentModeProps) {
		this.category = category;
		this.component = component;
		this.bonus = bonus;
		this.costs = costs;
	}

	copyWith(changes: Partial<ArcaneComponentModeProps>): ArcaneComponentMode {
		return new ArcaneComponentMode({ ...this, ...changes });
	}

	get spCost(): number {
		return this.costs.find(cost => cost.resource === Resource.SpiritPoint)?.amount ?? 0;
	}

	/** Any other costs are kept. */
	withSpCost(amount: number): ArcaneComponentMode {
		const variable = this.costs.some(cost => cost.resource === Resource.SpiritPoint && cost.variable);
		const spCosts = amount > 0 ? [new ResourceCost({ resource: Resource.SpiritPoint, amount, variable })] : [];
		const otherCosts = this.costs.filter(cost => cost.resource !== Resource.SpiritPoint);
		return this.copyWith({ costs: [...spCosts, ...otherCosts] });
	}

	get description(): string {
		return `${this.category || this.component} (${this.bonus.description})`;
	}

	static simple({
		name,
		category,
		component,
		bonus,
		costs,
		traits = [],
	}: {
		name: string;
		category: string;
		component: ArcaneSpellComponentType;
		bonus: Bonus;
		costs: ResourceCost[];
		traits?: Trait[];
	}): Item {
		const mode = new ArcaneComponentMode({ category, component, bonus, costs });
		const slot = Slots.heldItemSlotByTraits(traits);
		return new Item({ name, slot, modes: [mode], traits });
	}
}

/** What a mode of each type starts as when added to an item. */
export const createDefaultItemMode = (modeType: ModeType): ItemMode => {
	const bonus = Bonus.zero();
	switch (modeType) {
		case ModeType.Weapon:
			return new WeaponMode({ type: PrimaryWeaponType.LightMelee, bonus });
		case ModeType.Armor:
			return new ArmorMode({ type: ArmorType.LightArmor, bonus, dexPenalty: Bonus.zero() });
		case ModeType.Shield:
			return new ShieldMode({ type: ShieldType.SmallShield, bonus, costs: [] });
		case ModeType.Arcane: {
			const costs = [new ResourceCost({ resource: Resource.SpiritPoint, amount: 1 })];
			return new ArcaneComponentMode({ component: ArcaneSpellComponentType.Focal, category: '', bonus, costs });
		}
	}
};

interface ItemProps {
	name: string;
	description?: string;
	slot: SlotType;
	isEquipped?: boolean;
	traits?: Trait[];
	modes?: ItemMode[];
}

export class Item {
	name: string;
	/** Typed by the player, can be empty. */
	description: string;
	slot: SlotType;
	isEquipped: boolean;
	traits: Trait[];
	modes: ItemMode[];

	constructor({ name, description = '', slot, isEquipped = false, traits = [], modes = [] }: ItemProps) {
		this.name = name;
		this.description = description;
		this.slot = slot;
		this.isEquipped = isEquipped;
		this.traits = traits;
		this.modes = modes;
	}

	copyWith(changes: Partial<ItemProps>): Item {
		return new Item({ ...this, ...changes });
	}

	get isEquippable(): boolean {
		return this.slot !== SlotType.None;
	}

	/** All the modes, such as `Light Melee (+3, 1 Hex) / Thrown (+2, 3 Hexes)`. */
	get modesSummary(): string {
		return this.modes.map(mode => mode.description).join(' / ');
	}
}

export class ItemModeOption<T extends ItemMode> {
	item: Item;
	mode: T;

	constructor({ item, mode }: { item: Item; mode: T }) {
		this.item = item;
		this.mode = mode;
	}

	get description(): string {
		return `${this.item.name} / ${this.mode.description}`;
	}
}

export class WeaponModeOption extends ItemModeOption<WeaponMode> {
	static readonly unarmed: WeaponModeOption = WeaponModeOption.buildUnarmed();
	static readonly shieldBash: WeaponModeOption = WeaponModeOption.buildShieldBash();

	constructor({ item, mode }: { item: Item; mode: WeaponMode }) {
		super({ item, mode });
	}

	getEquipmentModifier(): CircumstanceModifier {
		return new CircumstanceModifier({
			source: ModifierSource.Equipment,
			name: this.description,
			value: this.mode.bonus,
		});
	}

	private static buildUnarmed(): WeaponModeOption {
		const mode = new WeaponMode({ type: PrimaryWeaponType.Unarmed, bonus: Bonus.of(0), costs: [] });
		const item = new Item({
			name: 'Unarmed',
			slot: SlotType.None,
			modes: [mode],
		});
		return new WeaponModeOption({ item, mode });
	}

	private static buildShieldBash(): WeaponModeOption {
		const mode = new WeaponMode({ type: PrimaryWeaponType.Unarmed, bonus: Bonus.of(1), costs: [] });
		const item = new Item({
			name: 'Shield Bash',
			slot: SlotType.None,
			modes: [mode],
		});
		return new WeaponModeOption({ item, mode });
	}
}

export class ShieldModeOption extends ItemModeOption<ShieldMode> {
	constructor({ item, mode }: { item: Item; mode: ShieldMode }) {
		super({ item, mode });
	}

	getEquipmentModifier(): CircumstanceModifier {
		return new CircumstanceModifier({
			source: ModifierSource.Equipment,
			name: this.description,
			value: this.mode.bonus,
		});
	}
}

export class ArmorModeOption extends ItemModeOption<ArmorMode> {
	constructor({ item, mode }: { item: Item; mode: ArmorMode }) {
		super({ item, mode });
	}

	getEquipmentModifier(): CircumstanceModifier {
		return new CircumstanceModifier({
			source: ModifierSource.Equipment,
			name: this.description,
			value: this.mode.bonus,
		});
	}
}

export class ArcaneComponentModeOption extends ItemModeOption<ArcaneComponentMode> {
	constructor({ item, mode }: { item: Item; mode: ArcaneComponentMode }) {
		super({ item, mode });
	}

	getEquipmentModifier(): CircumstanceModifier {
		return new CircumstanceModifier({
			source: ModifierSource.Equipment,
			name: `${this.item.name} [${this.mode.description}]`,
			value: this.mode.bonus,
		});
	}

	toOption(): ArcaneSpellComponentOption {
		const { item, mode } = this;
		return {
			name: item.name,
			type: mode.component,
			cost: this.mode.costs.map(cost => cost.shortDescription).join(', '),
			flavors: ARCANE_COMPONENT_ITEMS[mode.component].flavors,
			toComponentModifier: () => this.getEquipmentModifier(),
		};
	}
}

export class Equipment {
	items: Item[];

	constructor(items: Item[] = []) {
		this.items = items;
	}

	warnings(): string[] {
		const equipment = this.equippedItems();
		const invalidEquip = equipment.some(item => !item.isEquippable);
		const excessArmor = equipment.filter(item => item.slot === SlotType.Armor).length > 1;
		const slotToHands = (slot: SlotType): number => {
			switch (slot) {
				case SlotType.OneHand:
					return 1;
				case SlotType.TwoHands:
					return 2;
				default:
					return 0;
			}
		};
		const excessHands = equipment.map(item => slotToHands(item.slot)).reduce((a, b) => a + b, 0) > 2;
		const warnings = [
			invalidEquip ? 'One or more equipped items cannot be equipped.' : null,
			excessArmor ? 'More than one item in the Armor slot is equipped.' : null,
			excessHands ? 'More than two hands worth of items are equipped.' : null,
		];
		return warnings.filter(warning => warning !== null);
	}

	shieldModes(): ShieldModeOption[] {
		return this.itemsWithModes(ShieldMode, ShieldModeOption);
	}

	shieldOptions(): (ShieldModeOption | 'None')[] {
		const shields = this.shieldModes();
		return ['None', ...shields];
	}

	armorModes(): ArmorModeOption[] {
		return this.itemsWithModes(ArmorMode, ArmorModeOption);
	}

	armorOptions(): (ArmorModeOption | 'None')[] {
		const armorModes = this.armorModes();
		return ['None', ...armorModes];
	}

	weaponModes(): WeaponModeOption[] {
		return this.itemsWithModes(WeaponMode, WeaponModeOption);
	}

	/** Always has at least the unarmed option, as the first one. */
	weaponOptions(): [WeaponModeOption, ...WeaponModeOption[]] {
		const hasShield = this.shieldOptions().length > 1;
		const weaponModes = this.weaponModes();
		return [WeaponModeOption.unarmed, ...(hasShield ? [WeaponModeOption.shieldBash] : []), ...weaponModes];
	}

	arcaneComponentModes(): ArcaneComponentModeOption[] {
		return this.itemsWithModes(ArcaneComponentMode, ArcaneComponentModeOption);
	}

	defaultWeaponMode(): WeaponModeOption {
		return this.weaponModes()[0] ?? WeaponModeOption.unarmed;
	}

	defaultArmor(): ArmorModeOption | 'None' {
		return this.armorModes()[0] ?? 'None';
	}

	defaultShield(): ShieldModeOption | 'None' {
		return this.shieldModes()[0] ?? 'None';
	}

	/** The equipped items that occupy the hands, such as weapons and shields. */
	heldItems(): Item[] {
		return this.equippedItems().filter(({ slot }) => Slots.slotToHands(slot) > 0);
	}

	unequip(item: Item): Equipment {
		return new Equipment(this.items.map(other => (other === item ? item.copyWith({ isEquipped: false }) : other)));
	}

	private itemsWithModes<T extends ItemMode, R extends ItemModeOption<T>>(
		ctor: new (...args: never[]) => T,
		modeCtor: new (args: { item: Item; mode: T }) => R,
	): R[] {
		return this.equippedItems().flatMap(item =>
			filterInstanceOf(item.modes, ctor).map(mode => new modeCtor({ item, mode })),
		);
	}

	private equippedItems(): Item[] {
		return this.items.filter(item => item.isEquipped);
	}

	static from(prop: string | undefined): Equipment {
		if (!prop) {
			return new Equipment();
		}
		const items = EquipmentSerializer.deserialize(prop);
		return new Equipment(items);
	}

	toProps(): Record<string, string> {
		return {
			equipment: this.toProp(),
		};
	}

	toProp(): string {
		return EquipmentSerializer.serialize(this.items);
	}
}

export enum BasicEquipmentType {
	// Weapons
	Javelin = 'Javelin',
	Hatchet = 'Hatchet',
	Dagger = 'Dagger',
	Rapier = 'Rapier',
	BowAndArrows = 'Bow & Arrows',
	CrossbowAndDarts = 'Crossbow & Darts',
	Spear = 'Spear',
	Mace = 'Mace',
	Longsword = 'Longsword',
	// Armor
	LeatherArmor = 'Leather Armor',
	Chainmail = 'Chainmail',
	FullPlate = 'Full Plate',
	// Shields
	SmallShield = 'Small Shield',
	LargeShield = 'Large Shield',
	// Arcane Foci
	Wand = 'Wand',
	Staff = 'Staff',
	// Arcane Tools
	PuzzleGearBox = 'PuzzleGearBox',
	ConvolutedContraption = 'Convoluted Contraption',
	// Instruments
	Ocarina = 'Ocarina',
	Lyre = 'Lyre',
}

export class BasicEquipmentDefinition {
	generator: () => Item;
	alternativeNames: string[];

	constructor({ generator, alternativeNames }: { generator: () => Item; alternativeNames?: string[] }) {
		this.generator = generator;
		this.alternativeNames = alternativeNames ?? [];
	}
}

export const BASIC_EQUIPMENT: Record<BasicEquipmentType, BasicEquipmentDefinition> = {
	// Weapons
	[BasicEquipmentType.Javelin]: new BasicEquipmentDefinition({
		generator: () =>
			WeaponMode.simple({
				name: 'Javelin',
				type: PrimaryWeaponType.Thrown,
				bonus: Bonus.of(2),
				range: Distance.of(6),
			}),
		alternativeNames: ['Darts'],
	}),
	[BasicEquipmentType.Hatchet]: new BasicEquipmentDefinition({
		generator: () =>
			new Item({
				name: 'Hatchet',
				slot: SlotType.OneHand,
				modes: [
					new WeaponMode({
						type: PrimaryWeaponType.LightMelee,
						bonus: Bonus.of(2),
					}),
					new WeaponMode({
						type: PrimaryWeaponType.Thrown,
						bonus: Bonus.of(3),
						range: Distance.of(3),
					}),
				],
			}),
		alternativeNames: ['Hand Axe'],
	}),
	[BasicEquipmentType.Dagger]: new BasicEquipmentDefinition({
		generator: () =>
			new Item({
				name: 'Dagger',
				slot: SlotType.OneHand,
				modes: [
					new WeaponMode({
						type: PrimaryWeaponType.LightMelee,
						bonus: Bonus.of(3),
					}),
					new WeaponMode({
						type: PrimaryWeaponType.Thrown,
						bonus: Bonus.of(2),
						range: Distance.of(3),
					}),
				],
				traits: [Trait.Concealable],
			}),
		alternativeNames: ['Knife'],
	}),
	[BasicEquipmentType.Rapier]: new BasicEquipmentDefinition({
		generator: () =>
			WeaponMode.simple({
				name: 'Rapier',
				type: PrimaryWeaponType.LightMelee,
				bonus: Bonus.of(4),
			}),
		alternativeNames: ['Short Sword'],
	}),
	[BasicEquipmentType.BowAndArrows]: new BasicEquipmentDefinition({
		generator: () =>
			WeaponMode.simple({
				name: 'Bow & Arrows',
				type: PrimaryWeaponType.Ranged,
				bonus: Bonus.of(4),
				range: Distance.of(8),
				traits: [Trait.TwoHanded],
				modeTraits: [Trait.Concentrate],
			}),
		alternativeNames: ['Shortbow', 'Longbow', 'Composite Bow'],
	}),
	[BasicEquipmentType.CrossbowAndDarts]: new BasicEquipmentDefinition({
		generator: () =>
			WeaponMode.simple({
				name: 'Crossbow & Darts',
				type: PrimaryWeaponType.Ranged,
				bonus: Bonus.of(5),
				range: Distance.of(8),
				traits: [Trait.Reloadable],
				modeTraits: [Trait.Concentrate],
			}),
		alternativeNames: ['Light Crossbow', 'Heavy Crossbow', 'Hand Crossbow'],
	}),
	[BasicEquipmentType.Spear]: new BasicEquipmentDefinition({
		generator: () =>
			WeaponMode.simple({
				name: 'Spear',
				type: PrimaryWeaponType.HeavyMelee,
				bonus: Bonus.of(4),
				range: Distance.of(2),
				traits: [Trait.Polearm],
			}),
		alternativeNames: ['Glaive', 'Halberd', 'Pike'],
	}),
	[BasicEquipmentType.Mace]: new BasicEquipmentDefinition({
		generator: () =>
			WeaponMode.simple({
				name: 'Mace',
				type: PrimaryWeaponType.HeavyMelee,
				bonus: Bonus.of(5),
				range: Distance.of(1),
			}),
		alternativeNames: ['Club', 'Mace', 'Morningstar'],
	}),
	[BasicEquipmentType.Longsword]: new BasicEquipmentDefinition({
		generator: () =>
			WeaponMode.simple({
				name: 'Longsword',
				type: PrimaryWeaponType.HeavyMelee,
				bonus: Bonus.of(6),
				traits: [Trait.TwoHanded],
			}),
		alternativeNames: ['Bastard Sword', 'Claymore'],
	}),

	// Armor
	[BasicEquipmentType.LeatherArmor]: new BasicEquipmentDefinition({
		generator: () =>
			ArmorMode.simple({
				name: 'Leather Armor',
				type: ArmorType.LightArmor,
				bonus: Bonus.of(1),
				dexPenalty: Bonus.zero(),
			}),
		alternativeNames: ['Padded Armor', 'Hide'],
	}),
	[BasicEquipmentType.Chainmail]: new BasicEquipmentDefinition({
		generator: () =>
			ArmorMode.simple({
				name: 'Chainmail',
				type: ArmorType.MediumArmor,
				bonus: Bonus.of(3),
				dexPenalty: Bonus.of(-1),
			}),
		alternativeNames: ['Half Plate'],
	}),
	[BasicEquipmentType.FullPlate]: new BasicEquipmentDefinition({
		generator: () =>
			ArmorMode.simple({
				name: 'Full Plate',
				type: ArmorType.HeavyArmor,
				bonus: Bonus.of(5),
				dexPenalty: Bonus.of(-3),
			}),
	}),

	// Shields
	[BasicEquipmentType.SmallShield]: new BasicEquipmentDefinition({
		generator: () =>
			ShieldMode.simple({
				name: 'Small Shield',
				type: ShieldType.SmallShield,
				bonus: Bonus.of(3),
			}),
	}),
	[BasicEquipmentType.LargeShield]: new BasicEquipmentDefinition({
		generator: () =>
			ShieldMode.simple({
				name: 'Large Shield',
				type: ShieldType.LargeShield,
				bonus: Bonus.of(6),
				traits: [Trait.TwoHanded],
			}),
	}),

	// Arcane Foci
	[BasicEquipmentType.Wand]: new BasicEquipmentDefinition({
		generator: () =>
			ArcaneComponentMode.simple({
				name: 'Wand',
				category: 'Typical One-Handed Focus',
				component: ArcaneSpellComponentType.Focal,
				bonus: Bonus.of(2),
				costs: [new ResourceCost({ resource: Resource.SpiritPoint, amount: 1 })],
			}),
	}),
	[BasicEquipmentType.Staff]: new BasicEquipmentDefinition({
		generator: () =>
			ArcaneComponentMode.simple({
				name: 'Staff',
				category: 'Typical Two-Handed Focus',
				component: ArcaneSpellComponentType.Focal,
				bonus: Bonus.of(3),
				traits: [Trait.TwoHanded],
				costs: [new ResourceCost({ resource: Resource.SpiritPoint, amount: 1 })],
			}),
	}),

	// Arcane Tools
	[BasicEquipmentType.PuzzleGearBox]: new BasicEquipmentDefinition({
		generator: () =>
			ArcaneComponentMode.simple({
				name: 'Puzzle Gear Box',
				category: 'Typical One-Handed Tool',
				component: ArcaneSpellComponentType.Somatic,
				bonus: Bonus.of(2),
				costs: [],
			}),
	}),
	[BasicEquipmentType.ConvolutedContraption]: new BasicEquipmentDefinition({
		generator: () =>
			ArcaneComponentMode.simple({
				name: 'Convoluted Contraption',
				category: 'Typical Two-Handed Tool',
				component: ArcaneSpellComponentType.Somatic,
				bonus: Bonus.of(3),
				traits: [Trait.TwoHanded],
				costs: [],
			}),
	}),

	// Instruments
	[BasicEquipmentType.Ocarina]: new BasicEquipmentDefinition({
		generator: () =>
			ArcaneComponentMode.simple({
				name: 'Ocarina',
				category: 'Typical One-Handed Instrument',
				component: ArcaneSpellComponentType.Verbal,
				bonus: Bonus.of(2),
				costs: [],
			}),
		alternativeNames: ['Horn', 'Bell', 'Simple Flute'],
	}),
	[BasicEquipmentType.Lyre]: new BasicEquipmentDefinition({
		generator: () =>
			ArcaneComponentMode.simple({
				name: 'Lyre',
				category: 'Typical Two-Handed Instrument',
				component: ArcaneSpellComponentType.Verbal,
				bonus: Bonus.of(3),
				traits: [Trait.TwoHanded],
				costs: [],
			}),
		alternativeNames: ['Lute', 'Harp'],
	}),
};
