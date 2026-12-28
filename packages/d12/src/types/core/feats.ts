import { Prose, prose } from '@shattered-wilds/commons';
import { Ordering } from 'comparrot';
import { PropFormat } from '../../prop-format.js';
import { Schemas } from '../../schemas.js';
import { CLASS_ROLES, ClassDefinition, ClassFlavor, ClassRealm, ClassRole } from './classes.js';
import { Race, RACE_DEFINITIONS, RacialStatModifier, Upbringing } from './races.js';
import { InherentModifier, ModifierSource } from '../stats/stat-tree.js';
import { StatType } from '../stats/stat-type.js';
import { Bonus } from '../stats/value.js';
import { PredefinedArcaneSpell } from './arcane.js';

export enum FeatType {
	Core = 'Core',
	Major = 'Major',
	Minor = 'Minor',
}

/** From the most to the least important. */
export const FEAT_TYPE_ORDER = Ordering.list([FeatType.Core, FeatType.Major, FeatType.Minor]);

/** The type of the slot that characters get at each level. */
const slotTypeAt = (level: number): FeatType => {
	return level % 2 === 1 ? FeatType.Minor : FeatType.Major;
};

export enum FeatCategory {
	Racial = 'Racial',
	Upbringing = 'Upbringing',
	ClassRole = 'Class Role',
	ClassFlavor = 'Class Flavor',
	General = 'General',
}

export enum StaticFeatSource {
	General = 'General',
	ClassRole = 'ClassRole',
	Race = 'Race',
	Upbringing = 'Upbringing',
}

export type FeatSource = StaticFeatSource | Race | Upbringing | ClassRealm | ClassRole | ClassFlavor;

export type FeatEffect = FeatStatModifier;

export class FeatStatModifier {
	constructor(
		public statType: StatType,
		public value: Bonus,
	) {}

	toModifier(feat: FeatDefinition): InherentModifier {
		return new InherentModifier({
			source: ModifierSource.Feat,
			name: feat.name,
			statType: this.statType,
			value: this.value,
		});
	}

	static from(raceModifier: RacialStatModifier): FeatStatModifier {
		return new FeatStatModifier(raceModifier.statType, raceModifier.value);
	}
}

/** What depends on the parameter of a feat, once it is chosen. */
interface ParameterRules<T extends string> {
	/** Replaces the general description of the feat. */
	describe?: ((value: T) => Prose) | undefined;
	effects?: ((value: T) => FeatEffect[]) | undefined;
}

interface ParameterData extends ParameterRules<string> {
	id: string;
	name: string;
	values: readonly string[];
	/** Whether it must be one of the values, which otherwise are only suggestions. */
	exact: boolean;
	/** For Core Feats only, as their parameters are usually decided by something else, such as the race. */
	independentlyChosen?: boolean;
}

type ParameterOptions<T extends string> = Omit<ParameterData, 'exact' | 'values' | keyof ParameterRules<T>> &
	ParameterRules<T> & { values: readonly T[] };

/** Something to choose along with a feat, such as which skill to specialize in. */
export class FeatParameter {
	readonly id: string;
	readonly name: string;
	readonly values: readonly string[];
	readonly exact: boolean;
	readonly independentlyChosen: boolean;
	private readonly rules: ParameterRules<string>;

	private constructor({ id, name, values, exact, independentlyChosen = false, describe, effects }: ParameterData) {
		this.id = id;
		this.name = name;
		this.values = values;
		this.exact = exact;
		this.independentlyChosen = independentlyChosen;
		this.rules = { describe, effects };
	}

	/** Must be one of the values. */
	static oneOf<T extends string>({ describe, effects, ...options }: ParameterOptions<T>): FeatParameter {
		const find = (value: string): T => {
			const match = options.values.find(option => option === value);
			if (match === undefined) throw new Error(`Unknown ${options.name}: ${value}`);
			return match;
		};
		return new FeatParameter({
			...options,
			exact: true,
			describe: describe && (value => describe(find(value))),
			effects: effects && (value => effects(find(value))),
		});
	}

	/** Can be any text, with the values as suggestions. */
	static anyText(options: ParameterOptions<string>): FeatParameter {
		return new FeatParameter({ ...options, exact: false });
	}

	/** Throws an error meant for the user if the value is invalid. The key is the prop that it came from. */
	validate(value: string, key: string): string {
		return this.exact ? Schemas.parse(Schemas.oneOf(this.values), value, key) : value;
	}

	describe(value: string): Prose | undefined {
		return this.rules.describe?.(value);
	}

	getEffects(value: string): FeatEffect[] {
		return this.rules.effects?.(value) ?? [];
	}
}

export class FeatDefinition {
	key: Feat;
	name: string;
	type: FeatType;
	sources: FeatSource[];
	level: number;
	hideForPrint: boolean;
	description: Prose;
	parameter: FeatParameter | undefined;

	constructor({
		key,
		name,
		type,
		sources,
		level,
		hideForPrint,
		description,
		parameter,
	}: {
		key: Feat;
		name: string;
		type: FeatType;
		sources: FeatSource[];
		level: number;
		hideForPrint?: boolean;
		description: Prose;
		parameter?: FeatParameter;
	}) {
		// Otherwise, the feat would only become available at a different level than the one it shows.
		if (type !== FeatType.Core && type !== slotTypeAt(level)) {
			throw new Error(`${name} is a ${type} Feat, but level ${level} gives a ${slotTypeAt(level)} Feat slot`);
		}

		this.key = key;
		this.name = name;
		this.type = type;
		this.sources = sources;
		this.level = level;
		this.hideForPrint = hideForPrint ?? false;
		this.description = description;
		this.parameter = parameter;
	}

	get categories(): FeatCategory[] {
		return this.sources.map(FeatDefinition.categoryFromSource);
	}

	get isGeneral(): boolean {
		return this.sources.includes(StaticFeatSource.General);
	}

	static categoryFromSource(source: FeatSource): FeatCategory {
		switch (source) {
			case StaticFeatSource.General:
				return FeatCategory.General;
			case StaticFeatSource.ClassRole:
				return FeatCategory.ClassRole;
			case StaticFeatSource.Race:
				return FeatCategory.Racial;
			case StaticFeatSource.Upbringing:
				return FeatCategory.Upbringing;
		}

		// Handle enum instances
		if (Object.values(Race).includes(source as Race)) {
			return FeatCategory.Racial;
		}
		if (Object.values(Upbringing).includes(source as Upbringing)) {
			return FeatCategory.Upbringing;
		}
		if (Object.values(ClassRole).includes(source as ClassRole)) {
			return FeatCategory.ClassRole;
		}
		if (Object.values(ClassFlavor).includes(source as ClassFlavor)) {
			return FeatCategory.ClassFlavor;
		}
		if (Object.values(ClassRealm).includes(source as ClassRealm)) {
			return FeatCategory.ClassRole;
		}

		throw new Error(`Unknown feat source: ${source}`);
	}

	fitsSlot(slot: FeatSlot): boolean {
		return this.fitsSlotLevel(slot.level) && this.fitsSlotType(slot.type);
	}

	private fitsSlotLevel(slotLevel: number): boolean {
		return this.level <= slotLevel;
	}

	private fitsSlotType(slotType: FeatType): boolean {
		switch (this.type) {
			case FeatType.Core:
				return false; // core feats cannot be slotted
			case FeatType.Major:
				return slotType === FeatType.Major;
			case FeatType.Minor:
				return true; // you can always fit a minor feat on a major slot
		}
	}

	fits(eligibility: FeatEligibility): boolean {
		return this.sources.some(source => FeatDefinition.doesSourceFit(source, eligibility));
	}

	static doesSourceFit(source: FeatSource, { race, upbringing, classDef }: FeatEligibility): boolean {
		switch (FeatDefinition.categoryFromSource(source)) {
			case FeatCategory.General:
				return true;
			case FeatCategory.Racial:
				return !!race && (source === race || source === StaticFeatSource.Race);
			case FeatCategory.Upbringing:
				return !!upbringing && (source === upbringing || source === StaticFeatSource.Upbringing);
			case FeatCategory.ClassRole:
				if (!classDef) return false;
				return source === classDef.role || source === classDef.realm || source === StaticFeatSource.ClassRole;
			case FeatCategory.ClassFlavor:
				return source === classDef?.flavor;
		}
	}
}

/** What decides which feats a character can have, besides the general ones. They can have any of these, or none. */
interface FeatEligibility {
	race?: Race | undefined;
	upbringing?: Upbringing | undefined;
	classDef?: ClassDefinition | undefined;
}

interface FeatInfoData {
	feat: FeatDefinition;
	slot: FeatSlot | undefined;
	parameter: string | undefined;
}

export class FeatInfo {
	feat: FeatDefinition;
	slot: FeatSlot | undefined;
	/** Undefined if the feat has none, or if it was not chosen yet. */
	parameter: string | undefined;

	constructor({ feat, slot, parameter }: FeatInfoData) {
		this.feat = feat;
		this.slot = slot;
		this.parameter = parameter;
	}

	private parameterSuffix(): string {
		if (!this.parameter) {
			return '';
		}
		const isKnown = this.feat.parameter?.values.includes(this.parameter);
		return isKnown ? ` (${this.parameter})` : ` (Other: ${this.parameter})`;
	}

	get name(): string {
		return `${this.feat.name}${this.parameterSuffix()}`;
	}

	get description(): Prose {
		const fullDescription = this.parameter ? this.feat.parameter?.describe(this.parameter) : undefined;
		return fullDescription ?? prose`${this.feat.description}${this.parameterSuffix()}`;
	}

	get modifiers(): InherentModifier[] {
		const effects = this.parameter ? this.feat.parameter?.getEffects(this.parameter) : undefined;
		return (effects ?? []).map(effect => effect.toModifier(this.feat));
	}

	toProp(): [string, string] | undefined {
		const slot = this.slot;
		if (!slot) {
			return undefined; // core feat - no need to save it
		}
		return [slot.toProp(), this.encodeValue()];
	}

	private encodeValue(): string {
		return PropFormat.detail.write(this.feat.key, this.parameter || undefined);
	}

	static fromProp([key, value]: [string, string]): FeatInfo {
		const slot = FeatSlot.fromProp(key);
		const { name, detail } = PropFormat.detail.read(value);
		const feat = FEATS[Schemas.parse(Schemas.enumOf(Feat), name, key)];
		const parameter = FeatInfo.validateParameter(feat, detail, key);
		return new FeatInfo({ feat, slot, parameter });
	}

	private static validateParameter(
		{ name, parameter }: FeatDefinition,
		value: string | undefined,
		key: string,
	): string | undefined {
		if (!parameter) {
			if (value !== undefined) throw new Error(`${name} has no parameter (at ${key})`);
			return undefined;
		}
		if (!value) {
			throw new Error(`${name} needs a ${parameter.name} (at ${key})`);
		}
		return parameter.validate(value, key);
	}

	static hydrateFeatDefinition = (
		def: FeatDefinition,
		parameters: Record<string, string>,
		slot: FeatSlot | undefined = undefined,
	): FeatInfo => {
		const parameter = FeatInfo.resolveParameter(def, parameters);
		return new FeatInfo({ feat: def, slot, parameter });
	};

	/** Finds the parameter of the feat by its id, or by its own prop if it is independently chosen. */
	private static resolveParameter(def: FeatDefinition, parameters: Record<string, string>): string | undefined {
		const { key, parameter } = def;
		if (!parameter) return undefined;

		const { id, independentlyChosen } = parameter;
		if (!independentlyChosen) return FeatInfo.validateParameter(def, parameters[id], id);

		const propKey = [FeatInfo.coreFeatPropKey(key), id].find(propKey => parameters[propKey] !== undefined);
		return propKey && FeatInfo.validateParameter(def, parameters[propKey], propKey);
	}

	static hydrateFeatDefinitions = (defs: FeatDefinition[], parameters: Record<string, string>): FeatInfo[] => {
		return defs.map(def => FeatInfo.hydrateFeatDefinition(def, parameters));
	};

	/** Whether it is for a feat slot, which is validated along with its feat, or for a user-parametrized core feat. */
	static isPropKey(key: string): boolean {
		const isCore = ({ key: feat, type, parameter }: FeatDefinition): boolean => {
			return type === FeatType.Core && !!parameter?.independentlyChosen && FeatInfo.coreFeatPropKey(feat) === key;
		};
		return key.startsWith('feat.') || Object.values(FEATS).some(isCore);
	}

	/**
	 * Returns the prop key for a user-parametrized core feat (e.g., core.SignatureSpell)
	 */
	static coreFeatPropKey(feat: Feat): string {
		return `core.${feat}`;
	}

	/**
	 * Returns the prop key/value tuple for a user-parametrized core feat,
	 * or undefined if not applicable.
	 */
	static toCoreProp(info: FeatInfo): [string, string] | undefined {
		if (
			info.feat.type === FeatType.Core &&
			info.feat.parameter &&
			info.feat.parameter.independentlyChosen &&
			!info.slot &&
			info.parameter
		) {
			return [FeatInfo.coreFeatPropKey(info.feat.key), info.parameter];
		}
		return undefined;
	}
}

export enum Feat {
	// General
	TradeSpecialization = 'TradeSpecialization',
	ToolProficiency = 'ToolProficiency',
	LipReading = 'LipReading',
	AnimalMimicry = 'AnimalMimicry',
	Numberphile = 'Numberphile',
	UnreliableMemory = 'UnreliableMemory',
	GirthCompensation = 'GirthCompensation',
	SavvyBarterer = 'SavvyBarterer',
	UnassumingPresence = 'UnassumingPresence',
	BlindSense = 'BlindSense',
	SkillSpecialization = 'SkillSpecialization',
	// Class
	ClassSpecialization = 'ClassSpecialization',
	// Race
	RacialModifier = 'RacialModifier',
	UpbringingFavoredModifier = 'UpbringingFavoredModifier',
	UpbringingDisfavoredModifier = 'UpbringingDisfavoredModifier',
	SpecializedKnowledge = 'SpecializedKnowledge',
	SpecializedTraining = 'SpecializedTraining',
	NomadicAlertness = 'NomadicAlertness',
	TribalEndurance = 'TribalEndurance',
	LightFeet = 'LightFeet',
	DarkVision = 'DarkVision',
	// Melee
	SweepAttack = 'SweepAttack',
	OpportunityWindow = 'OpportunityWindow',
	SpinAttack = 'SpinAttack',
	// Ranged
	RefinedAiming = 'TakeAim',
	RapidFire = 'RapidFire',
	PinningShot = 'PinningShot',
	QuickDraw = 'QuickDraw',
	DoubleShot = 'DoubleShot',
	SecondNatureShot = 'SecondNatureShot',
	BallisticReconstruction = 'BallisticReconstruction',
	// Tank
	ImprovedTaunt = 'ImprovedTaunt',
	QuickBash = 'QuickBash',
	ArmorFamiliarity = 'ArmorFamiliarity',
	BulkyFrame = 'BulkyFrame',
	ToughSkin = 'ToughSkin',
	GreaterCoverUp = 'GreaterCoverUp',
	StoutMetabolism = 'StoutMetabolism',
	// Martial
	ExertAuthority = 'ExertAuthority',
	DistributedShifts = 'DistributedShifts',
	WeaponHoning = 'WeaponHoning',
	OpportuneRetaliation = 'OpportuneRetaliation',
	KnowThyEnemy = 'KnowThyEnemy',
	// Survivalist
	Rage = 'Rage',
	InstinctiveTracking = 'InstinctiveTracking', // shared with Naturalist
	DisregardCover = 'DisregardCover',
	Potioneer = 'Potioneer', // shared with Naturalist
	ControlledRage = 'ControlledRage',
	// Scoundrel
	FancyFootwork = 'FancyFootwork',
	ThievesFingers = 'ThievesFingers',
	Leverage = 'Leverage',
	BeginnersLuck = 'BeginnersLuck',
	// Caster
	ArcaneCasting = 'ArcaneCasting',
	// Arcanist
	SignatureSpell = 'SignatureSpell',
	ReactiveCasting = 'ReactiveCasting',
	CantripCasting = 'CantripCasting',
	// Mechanist
	ToolAssistedCasting = 'ToolAssistedCasting',
	MechanisticAffinity = 'MechanisticAffinity',
	EyeForContraptions = 'EyeForContraptions',
	// Naturalist
	FocalConnection = 'FocalConnection',
	NaturalAffinity = 'NaturalAffinity',
	// Musicist
	LyricResonance = 'LyricResonance',
	InspiringPerformance = 'InspiringPerformance',
	TheresMoreToThisSong = 'TheresMoreToThisSong',
	// Erudite
	OtherworldlyFocus = 'OtherworldlyFocus',
	CognitiveResilience = 'CognitiveResilience',
	IReadAboutThat = 'IReadAboutThat',
	// Intuitive
	IntuitiveBlasting = 'IntuitiveBlasting',
	// Innate
	InnateEmpathy = 'InnateEmpathy',
	// Disciple
	DivineChanneling = 'DivineChanneling',
	SacredCalm = 'SacredCalm',
	FocusedReach = 'FocusedReach',
	ReligiousRites = 'ReligiousRites',
	DivineInspiration = 'DivineInspiration',
	// Adept
	FlurryOfBlows = 'FlurryOfBlows',
	ChannelingFists = 'ChannelingFists',
	CallousFists = 'CallousFists',
	SpiritToFlesh = 'SpiritToFlesh',
	// Inspired
	BountifulLuck = 'BountifulLuck',
	LuckyRelentlessness = 'LuckyRelentlessness',
	FavorableMovement = 'FavorableMovement',
	// Devout
	LesserDivineChanneling = 'LesserDivineChanneling',
	EffortlessAttuning = 'EffortlessAttuning',
	FocusedChanneling = 'FocusedChanneling',
	PiousModesty = 'PiousModesty',
	FervorousDevotion = 'FervorousDevotion',
	PersonalizedBlessing = 'PersonalizedBlessing',
	// Crusader
	DivineSmite = 'DivineSmite',
	SpiritualArmor = 'SpiritualArmor',
	MoralAuthority = 'MoralAuthority',
}

export enum Trade {
	Blacksmith = 'Blacksmith',
	Bookbinder = 'Bookbinder',
	Carpenter = 'Carpenter',
	Cartographer = 'Cartographer',
	Chandler = 'Chandler',
	Clothier = 'Clothier',
	Cook = 'Cook',
	Farmer = 'Farmer',
	Fisher = 'Fisher',
	Fletcher = 'Fletcher',
	Jeweler = 'Jeweler',
	Locksmith = 'Locksmith',
	Mason = 'Mason',
	Miner = 'Miner',
	Potter = 'Potter',
	Tanner = 'Tanner',
	Weaver = 'Weaver',
	Woodcutter = 'Woodcutter',
}

export enum Tool {
	ThievesTools = 'Thieves Tools',
	ClimbingGear = 'Climbing Gear',
	DisguiseKit = 'Disguise Kit',
	MusicalInstrument = 'Musical Instrument',
	HealersKit = "Healer's Kit",
}

export const FEATS: Record<Feat, FeatDefinition> = {
	[Feat.TradeSpecialization]: new FeatDefinition({
		key: Feat.TradeSpecialization,
		name: 'Trade Specialization',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You are acquainted with a specific trade, allowing you to perform basic tasks associated with it, such as a Blacksmith, Bookbinder, Carpenter, Cartographer, Chandler, Clothier, Cook, Farmer, Fisher, Fletcher, Herbalist, Jeweler, Locksmith, Mason, Miner, Potter, Tanner, Weaver,Woodcutter, etc. You can pick this Feat multiple times for different trades.
		`,
		parameter: FeatParameter.anyText({
			id: 'trade',
			name: 'Trade',
			values: Object.values(Trade),
			describe: trade => {
				return prose`You are acquainted with the **${trade}** trade, allowing you to perform basic tasks associated with it.`;
			},
		}),
	}),
	[Feat.ToolProficiency]: new FeatDefinition({
		key: Feat.ToolProficiency,
		name: 'Tool Proficiency',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You are proficient with a specific tool, granting you a \`+3\` [[Circumstance Modifier | CM]] when performing appropriate tasks using it. You can pick this Feat multiple times for different tools.
		`,
		parameter: FeatParameter.anyText({
			id: 'tool',
			name: 'Tool',
			values: Object.values(Tool),
			describe: tool => {
				return prose`You are proficient with a **${tool}**, granting you a \`+3\` Circumstance Modifier (CM) when performing appropriate tasks using it.`;
			},
		}),
	}),
	[Feat.LipReading]: new FeatDefinition({
		key: Feat.LipReading,
		name: 'Lip Reading',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You can read lips to understand what people are saying when you can see them clearly.
		`,
	}),
	[Feat.AnimalMimicry]: new FeatDefinition({
		key: Feat.AnimalMimicry,
		name: 'Animal Mimicry',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You have an uncanny knack for mimicking animal sounds. If you are familiar with it, and a humanoid could conceivably reproduce it, you can make a good-enough impression that an untrained ear could not distinguish it. An expert (such as someone with the Sylvan Upbringing) could run an [[Intuition]] Check (or [[Knowledge]] if they have reason to suspect) to try to assess the veracity of the sound.
		`,
	}),
	[Feat.Numberphile]: new FeatDefinition({
		key: Feat.Numberphile,
		name: 'Numberphile',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You are particularly good at basic (up to triple-digit) arithmetic in your head, and you can quickly estimate the number of items in a reasonably-sized group with relative accuracy at only a glance.
		`,
	}),
	[Feat.UnreliableMemory]: new FeatDefinition({
		key: Feat.UnreliableMemory,
		name: 'Unreliable Memory',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You gain a \`+6\` [[Circumstance Modifier | CM]] to all [[Memory]] Checks attempting to recall information; however, your rolls will be done in secret by the DM, and, if you fail, you will confidently remember incorrect (or half-correct) versions of the truth.
		`,
	}),
	[Feat.GirthCompensation]: new FeatDefinition({
		key: Feat.GirthCompensation,
		name: 'Girth Compensation',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You can use [[STR]] as the **Primary Attribute** for **Light Melee** weapons.
		`,
	}),
	[Feat.SavvyBarterer]: new FeatDefinition({
		key: Feat.SavvyBarterer,
		name: 'Savvy Barterer',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You have a knack for getting good deals. When you are buying or selling goods or services and engage in haggling, you can have your target roll a contested [[Resolve]] check against your [[Presence]] to get a better deal. You can spend 1 [[Focus Points | FP]] to gain a \`+3\` [[Circumstance Modifier | CM]] to your [[Presence]] check for this purpose.
		`,
	}),
	[Feat.UnassumingPresence]: new FeatDefinition({
		key: Feat.UnassumingPresence,
		name: 'Unassuming Presence',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 1,
		description: prose`
			You often pass unnoticed in a crowd. You gain a +3 [[Circumstance Modifier | CM]] to [[Finesse]] checks made to avoid being noticed in a crowd when you are not causing any disturbance.
		`,
	}),
	[Feat.BlindSense]: new FeatDefinition({
		key: Feat.BlindSense,
		name: 'Blind Sense',
		type: FeatType.Major,
		sources: [StaticFeatSource.General],
		level: 2,
		description: prose`
			Your strong connection to your Soul Realm allows you to expand your sense of hearing and smell. You can spend 1 [[Action Points | AP]] and 2 [[Spirit Points | SP]] to know the positions of any creature you are aware of within \`6 Hexes\` as well as if you could see them clearly. If they are explicitly trying to sneak, you get \`+6\` [[Circumstance Modifier | CM]] to your [[Perception]] Check.
		`,
	}),
	[Feat.SkillSpecialization]: new FeatDefinition({
		key: Feat.SkillSpecialization,
		name: 'Skill Specialization',
		type: FeatType.Minor,
		sources: [StaticFeatSource.General],
		level: 5,
		description: prose`
			You have specialized into one of the three [[Skill | Skills]] for a given [[Attribute]]. You get +1 in that Skill and -1 on the other two.
		`,
		parameter: FeatParameter.oneOf({
			id: 'skill',
			name: 'Skill',
			values: StatType.skills.map(({ name }) => name),
			describe: name => {
				const skill = StatType.fromName(name);
				return prose`
					You have specialized into ${skill.name} within ${skill.parent!.name}. You get:
					${specializeIn(skill).map(e => prose`* ${e.statType.name}: ${e.value.description}`)}
				`;
			},
			effects: name => specializeIn(StatType.fromName(name)),
		}),
	}),
	// Class
	[Feat.ClassSpecialization]: new FeatDefinition({
		key: Feat.ClassSpecialization,
		name: 'Class Specialization',
		type: FeatType.Core,
		sources: [StaticFeatSource.ClassRole],
		level: 1,
		hideForPrint: true,
		description: prose`
			+1 Attribute Modifier to the class's primary attribute
		`,
		parameter: FeatParameter.oneOf({
			id: 'class-role',
			name: 'Class Role',
			values: Object.values(ClassRole),
			describe: role => {
				return prose`Class Specialization modifier for ${role}: +1 ${CLASS_ROLES[role].primaryAttribute.name}.`;
			},
			effects: role => [new FeatStatModifier(CLASS_ROLES[role].primaryAttribute, Bonus.of(1))],
		}),
	}),
	// Race
	[Feat.RacialModifier]: new FeatDefinition({
		key: Feat.RacialModifier,
		name: 'Racial Modifier',
		type: FeatType.Core,
		sources: [StaticFeatSource.Race],
		level: 0,
		hideForPrint: true,
		description: prose`
			+1/-1 Racial Modifiers
		`,
		parameter: FeatParameter.oneOf({
			id: 'race',
			name: 'Race',
			values: Object.values(Race),
			describe: race => {
				const { name, modifiers } = RACE_DEFINITIONS[race];
				const list = modifiers.map(e => `${e.statType}: ${e.value.description}`).join(' / ');
				return prose`Racial Modifiers for ${name}: ${list || 'Neutral'}.`;
			},
			effects: race => RACE_DEFINITIONS[race].modifiers.map(FeatStatModifier.from),
		}),
	}),
	[Feat.UpbringingFavoredModifier]: new FeatDefinition({
		key: Feat.UpbringingFavoredModifier,
		name: 'Upbringing Favored Modifier',
		type: FeatType.Core,
		sources: [StaticFeatSource.Upbringing],
		level: 0,
		hideForPrint: true,
		description: prose`
			+1 Upbringing Modifier
		`,
		parameter: FeatParameter.oneOf({
			id: 'upbringing-favored-modifier',
			name: 'Upbringing Favored Modifier',
			values: StatType.mindOrSoulAttributes,
			describe: attribute => prose`Upbringing Favored Modifier: +1 ${attribute}.`,
			effects: attribute => [new FeatStatModifier(StatType.fromName(attribute), Bonus.of(1))],
		}),
	}),
	[Feat.UpbringingDisfavoredModifier]: new FeatDefinition({
		key: Feat.UpbringingDisfavoredModifier,
		name: 'Upbringing Disfavored Modifier',
		type: FeatType.Core,
		sources: [StaticFeatSource.Upbringing],
		level: 0,
		hideForPrint: true,
		description: prose`
			-1 Upbringing Modifier
		`,
		parameter: FeatParameter.oneOf({
			id: 'upbringing-disfavored-modifier',
			name: 'Upbringing Disfavored Modifier',
			values: StatType.mindOrSoulAttributes,
			describe: attribute => prose`Upbringing Disfavored Modifier: -1 ${attribute}.`,
			effects: attribute => [new FeatStatModifier(StatType.fromName(attribute), Bonus.of(-1))],
		}),
	}),
	[Feat.SpecializedKnowledge]: new FeatDefinition({
		key: Feat.SpecializedKnowledge,
		name: 'Specialized Knowledge',
		type: FeatType.Core,
		sources: [StaticFeatSource.Upbringing],
		level: 0,
		description: prose`
			You have \`+3\` to [[Knowledge]] or [[Intuition]] Checks about aspects related to a specific area of expertise.
		`,
		parameter: FeatParameter.oneOf({
			id: 'upbringing',
			name: 'Upbringing',
			values: Object.values(Upbringing),
			describe: upbringing => {
				return prose`You have \`+3\` to **Knowledge** or **Intuition** Checks about aspects related to **${upbringing}** Knowledge.`;
			},
		}),
	}),
	[Feat.SpecializedTraining]: new FeatDefinition({
		key: Feat.SpecializedTraining,
		name: 'Specialized Training',
		type: FeatType.Core,
		sources: [Upbringing.Urban],
		level: 0,
		hideForPrint: true,
		description: prose`
			You gain two additional **Minor Feat** slots at Level 1.
		`,
	}),
	[Feat.NomadicAlertness]: new FeatDefinition({
		key: Feat.NomadicAlertness,
		name: 'Nomadic Alertness',
		type: FeatType.Core,
		sources: [Upbringing.Nomadic],
		level: 0,
		description: prose`
			Can make [[Awareness]] Checks to spot danger while sleeping in the Wilds with no [[Circumstance Modifier | CM]] penalty.
		`,
	}),
	[Feat.TribalEndurance]: new FeatDefinition({
		key: Feat.TribalEndurance,
		name: 'Tribal Endurance',
		type: FeatType.Core,
		sources: [Upbringing.Tribal],
		level: 0,
		description: prose`
			Pay 1 [[Heroism Points | Heroism Point]] to reduce your [[Exhaustion]] _rank_ by 1 if you can directly tie a current task to your personal sense of duty towards your tribe.
		`,
	}),
	[Feat.LightFeet]: new FeatDefinition({
		key: Feat.LightFeet,
		name: 'Light Feet',
		type: FeatType.Core,
		sources: [Upbringing.Sylvan],
		level: 0,
		description: prose`
			Ignore **Difficult Terrain** due to natural vegetation, forest growth, etc.
		`,
	}),
	[Feat.DarkVision]: new FeatDefinition({
		key: Feat.DarkVision,
		name: 'Dark Vision',
		type: FeatType.Core,
		sources: [Upbringing.Telluric],
		level: 0,
		description: prose`
			See black-and-white in the dark.
		`,
	}),
	// Melee
	[Feat.SweepAttack]: new FeatDefinition({
		key: Feat.SweepAttack,
		name: 'Sweep Attack',
		type: FeatType.Core,
		sources: [ClassRole.Melee],
		level: 1,
		description: prose`
			You can spend \`3\` [[Action Points | AP]] and \`1\` [[Focus Points | FP]] to perform an advanced **Melee Strike** against up to three adjacent enemies within your reach. You roll once for all targets, but they resist separately.
		`,
	}),
	[Feat.OpportunityWindow]: new FeatDefinition({
		key: Feat.OpportunityWindow,
		name: 'Opportunity Window',
		type: FeatType.Major,
		sources: [ClassRole.Melee],
		level: 2,
		description: prose`
			You can spend \`1\` [[Spirit Points | SP]] to reduce by \`1\` (min \`1\`) the amount of [[Action Points | AP]] you would spend on the attack of an [[Opportunity Attack]].
		`,
	}),
	[Feat.SpinAttack]: new FeatDefinition({
		key: Feat.SpinAttack,
		name: 'Spin Attack',
		type: FeatType.Minor,
		sources: [ClassRole.Melee],
		level: 3,
		description: prose`
			Upgrade the **Sweep Attack** to target any number of creatures; they no longer need to be adjacent to each other (they still need to be adjacent to you).
		`,
	}),
	// Ranged
	[Feat.RefinedAiming]: new FeatDefinition({
		key: Feat.RefinedAiming,
		name: 'Refined Aiming',
		type: FeatType.Core,
		sources: [ClassRole.Ranged],
		level: 1,
		description: prose`
			When you [[Aim]], you can increase the base range of your **Ranged Weapon** by your [[Finesse]] modifier.
		`,
	}),
	[Feat.RapidFire]: new FeatDefinition({
		key: Feat.RapidFire,
		name: 'Rapid Fire',
		type: FeatType.Major,
		sources: [ClassRole.Ranged],
		level: 4,
		description: prose`
			Spend 2 [[Spirit Points | SP]] (and the [[Action Points | AP]] that it would cost) to perform a ranged [[Strike]] as a reaction, ignoring the [[Concentrate]] trait of the weapon.
		`,
	}),
	[Feat.PinningShot]: new FeatDefinition({
		key: Feat.PinningShot,
		name: 'Pinning Shot',
		type: FeatType.Major,
		sources: [ClassRole.Ranged],
		level: 2,
		description: prose`
			You can perform the [[Stun]] action with **Ranged Attacks**.
		`,
	}),
	[Feat.QuickDraw]: new FeatDefinition({
		key: Feat.QuickDraw,
		name: 'Quick Draw',
		type: FeatType.Minor,
		sources: [ClassRole.Ranged],
		level: 3,
		description: prose`
			If you have at least one hand free, you can spend 1 [[Focus Points | FP]] to draw a **Light Melee Weapon** without spending an action.
		`,
	}),
	[Feat.DoubleShot]: new FeatDefinition({
		key: Feat.DoubleShot,
		name: 'Double Shot',
		type: FeatType.Major,
		sources: [ClassRole.Ranged],
		level: 4,
		description: prose`
			You can spend 3 [[Spirit Points | SP]] to shoot two projectiles with a single [[Strike]] action. Roll for each separately, one after the other.
		`,
	}),
	[Feat.SecondNatureShot]: new FeatDefinition({
		key: Feat.SecondNatureShot,
		name: 'Second-Nature Shot',
		type: FeatType.Major,
		sources: [ClassRole.Ranged],
		level: 4,
		description: prose`
			While performing a **Ranged Attack** with a weapon you are familiar with, you can spend 1 [[Spirit Points | SP]] to ignore the [[Concentrate]] trait of the weapon. Actions that have the trait themselves, such as [[Aim]], still require concentration.

			You are "familiar" with a weapon that you have used at least twice each in at least two encounters in at least two distinct days; or you can spend 1 hour during your daily downtime for at least a few days getting accustomed to it - at the DM's discretion.
		`,
	}),
	[Feat.BallisticReconstruction]: new FeatDefinition({
		key: Feat.BallisticReconstruction,
		name: 'Ballistic Reconstruction',
		type: FeatType.Minor,
		sources: [ClassRole.Ranged],
		level: 5,
		description: prose`
			You can analyze the undisturbed remains of a projectile (such as an arrow or dart) and its impact site to determine the ballistic trajectory taken, including the approximate direction and distance of origin, as well as the nature of the weapon used, with reliable accuracy.
		`,
	}),
	// Tank
	[Feat.ImprovedTaunt]: new FeatDefinition({
		key: Feat.ImprovedTaunt,
		name: 'Improved Taunt',
		type: FeatType.Core,
		sources: [ClassRole.Tank],
		level: 1,
		description: prose`
			You can spend an additional 1 [[Spirit Points | SP]] as you perform a [[Taunt]] action to get a +6 [[Circumstance Modifier | CM]] to your [[Presence]] Check.
		`,
	}),
	[Feat.QuickBash]: new FeatDefinition({
		key: Feat.QuickBash,
		name: 'Quick Bash',
		type: FeatType.Major,
		sources: [ClassRole.Tank],
		level: 2,
		description: prose`
			You only need to spend 1 [[Action Points | AP]] (instead of 2) to perform a **Shield Bash**.
		`,
	}),
	[Feat.ArmorFamiliarity]: new FeatDefinition({
		key: Feat.ArmorFamiliarity,
		name: 'Armor Familiarity',
		type: FeatType.Minor,
		sources: [ClassRole.Tank],
		level: 3,
		description: prose`
			You reduce your [[DEX]] penalty from wearing Armor by \`1\` (min \`0\`).
		`,
	}),
	[Feat.BulkyFrame]: new FeatDefinition({
		key: Feat.BulkyFrame,
		name: 'Bulky Frame',
		type: FeatType.Major,
		sources: [ClassRole.Tank],
		level: 2,
		description: prose`
			You have a \`+6\` [[Circumstance Modifier | CM]] to your [[Stance]] Checks to resist opponents of your size or larger attempting to [[Pass Through]] you.
		`,
	}),
	[Feat.ToughSkin]: new FeatDefinition({
		key: Feat.ToughSkin,
		name: 'Tough Skin',
		type: FeatType.Major,
		sources: [ClassRole.Tank],
		level: 2,
		description: prose`
			You can use your [[CON]] modifier instead of [[Body]] for Basic Body Defenses against **Melee Attacks**.
		`,
	}),
	[Feat.GreaterCoverUp]: new FeatDefinition({
		key: Feat.GreaterCoverUp,
		name: 'Greater Cover-Up',
		type: FeatType.Major,
		sources: [ClassRole.Tank],
		level: 4,
		description: prose`
			When a creature performs a **Ranged Attack** involving firing a projectile at a target other than you, you can pay 1 [[Action Points | AP]] to react by jumping (at most \`1 Hex\`) onto the path of the incoming projectile. The original target gains [[Cover Greater | Greater Cover]] against the attack, but if it misses by no more than -1 Shifts, you are hit instead.
		`,
	}),
	[Feat.StoutMetabolism]: new FeatDefinition({
		key: Feat.StoutMetabolism,
		name: 'Stout Metabolism',
		type: FeatType.Minor,
		sources: [ClassRole.Tank],
		level: 5,
		description: prose`
			You can go upwards of a week without eating before suffering any significant ill effects.
		`,
	}),
	// Martial
	[Feat.ExertAuthority]: new FeatDefinition({
		key: Feat.ExertAuthority,
		name: 'Exert Authority',
		type: FeatType.Core,
		sources: [ClassFlavor.Martial],
		level: 1,
		description: prose`
			Spend 1 [[Action Points | AP]] and 1 [[Spirit Points | SP]] to authoritatively command a creature that can see and hear you clearly to perform a specific 1 [[Action Points | AP]] action of your choice. If the creature wishes to follow your command, they can perform the action immediately without spending the [[Action Points | AP]].
		`,
	}),
	[Feat.DistributedShifts]: new FeatDefinition({
		key: Feat.DistributedShifts,
		name: 'Distributed Shifts',
		type: FeatType.Major,
		sources: [ClassFlavor.Martial],
		level: 2,
		description: prose`
			When you would inflict additional damage through a melee [[Strike]] to an enemy via **Crit Shifts**, you can instead attempt to distribute that additional Shift damage to any other adjacent creatures that would have been valid targets for this attack; they have to resist as if they were the target of the attack, but **Shifts** are not considered for this second roll.
		`,
	}),
	[Feat.WeaponHoning]: new FeatDefinition({
		key: Feat.WeaponHoning,
		name: 'Weapon Honing',
		type: FeatType.Minor,
		sources: [ClassFlavor.Martial],
		level: 3,
		description: prose`
			You can spend an hour and 1 [[Spirit Points | SP]] to hone and carefully refine your weapon to your personal style, preferences and needs, creating a unique connection between you and it. This connection will last until the end of the day, as it fades away in your memory, but while it lasts, the weapon will concede an additional \`+1\` Equipment Modifier bonus to your [[Strike]] actions. You can do this as a downtime activity during a [[Long Rest]].
		`,
	}),
	[Feat.OpportuneRetaliation]: new FeatDefinition({
		key: Feat.OpportuneRetaliation,
		name: 'Opportune Retaliation',
		type: FeatType.Major,
		sources: [ClassFlavor.Martial],
		level: 4,
		description: prose`
			Whenever a creature misses a **Melee Body Attack** against you, you can spend 1 [[Focus Points | FP]] to perform the [[Opportunity Attack]] reaction against them; you still pay the [[Action Points | AP]] (and any other) cost of the attack.

			For example, if you choose a [[Strike]] as your attack, you will pay 2 [[Action Points | AP]] and 1 [[Focus Points | FP]] in total.
		`,
	}),
	[Feat.KnowThyEnemy]: new FeatDefinition({
		key: Feat.KnowThyEnemy,
		name: 'Know Thy Enemy',
		type: FeatType.Minor,
		sources: [ClassFlavor.Martial],
		level: 5,
		description: prose`
			You can roll an [[Intuition]] Check to inspect a creature you can see clearly for a couple of minutes in order to assess their approximate threat or power level; some notion of their combat capabilities; or other noticeable tactical or military information. You can ask for specific details (at the DM's discretion), or just seek a general impression.
		`,
	}),
	// Survivalist
	[Feat.Rage]: new FeatDefinition({
		key: Feat.Rage,
		name: 'Rage',
		type: FeatType.Core,
		sources: [ClassFlavor.Survivalist],
		level: 1,
		description: prose`
			You can spend 1 [[Action Points | AP]] and 1 [[Spirit Points | SP]] to become **Enraged**: reduce your [[Focus Points]] to \`1\`, and it cannot be further reduced while you are **Enraged**; you cannot [[Concentrate]] while **Enraged**; and you gain a [[Circumstance Modifier | CM]] to your [[Strike | Strikes]] while **Enraged** that starts with \`+6\` and is reduced by \`1\` each time it is used. When the bonus reaches \`0\`, or you fail to perform at least one [[Strike]] in your turn, you are no longer **Enraged**.
		`,
	}),
	[Feat.InstinctiveTracking]: new FeatDefinition({
		key: Feat.InstinctiveTracking,
		name: 'Instinctive Tracking',
		type: FeatType.Minor,
		sources: [ClassFlavor.Survivalist, ClassFlavor.Naturalist],
		level: 3,
		description: prose`
			You get a \`+3\` [[Circumstance Modifier | CM]] to Checks you make related to tracking creatures (following footprints, etc), and you can spend 1 [[Focus Points | FP]] to gain an additional \`+3\` [[Circumstance Modifier | CM]] (must be decided before rolling).
		`,
	}),
	[Feat.DisregardCover]: new FeatDefinition({
		key: Feat.DisregardCover,
		name: 'Disregard Cover',
		type: FeatType.Major,
		sources: [ClassFlavor.Survivalist],
		level: 2,
		description: prose`
			You can consider **Passive Cover** for your **Ranged Attacks** to be of one degree less than it would otherwise be.
		`,
	}),
	[Feat.Potioneer]: new FeatDefinition({
		key: Feat.Potioneer,
		name: 'Potioneer',
		type: FeatType.Minor,
		sources: [ClassFlavor.Survivalist, ClassFlavor.Naturalist, ClassFlavor.Devout],
		level: 3,
		description: prose`
			You can spend a few hours to forage for ingredients in the appropriate environment with an [[Intuition]] Check. You can also spend a few hours and 1 [[Spirit Points | SP]] to brew a salve that can be used to heal an amount of points (determined by a [[Knowledge]] Check) of either [[Vitality Points | VP]], [[Focus Points | FP]] or [[Spirit Points | SP]] (your choice). The salve will lose potency and expire after a few days.
		`,
	}),
	[Feat.ControlledRage]: new FeatDefinition({
		key: Feat.ControlledRage,
		name: 'Controlled Rage',
		type: FeatType.Major,
		sources: [ClassFlavor.Survivalist],
		level: 4,
		description: prose`
			When using the [[Rage]] action, you can spend additional [[Spirit Points | SPs]] to keep more of your [[Focus Points | FP]]: for each additional [[Spirit Points | SP]] you spend, you can keep an additional [[Focus Points | FP]].

			For example, you can spend 1 [[Action Points | AP]] and 3 [[Spirit Points | SP]] in total to become **Enraged** while keeping 3 [[Focus Points | FP]].
		`,
	}),
	// Scoundrel
	[Feat.FancyFootwork]: new FeatDefinition({
		key: Feat.FancyFootwork,
		name: 'Fancy Footwork',
		type: FeatType.Core,
		sources: [ClassFlavor.Scoundrel],
		level: 1,
		description: prose`
			If you make a **Melee Body Attack** against a target, you do not provoke [[Opportunity Attack | Opportunity Attacks]] from that target until the end of the turn.
		`,
	}),
	[Feat.ThievesFingers]: new FeatDefinition({
		key: Feat.ThievesFingers,
		name: 'Thieves Fingers',
		type: FeatType.Minor,
		sources: [ClassFlavor.Scoundrel],
		level: 3,
		description: prose`
			You get a \`+3\` [[Circumstance Modifier | CM]] to any Checks you perform associated with lock picking or trap disarming. You can spend 1 [[Focus Points | FP]] to get an additional \`+3\` [[Circumstance Modifier | CM]] (must be decided before rolling).
		`,
	}),
	[Feat.Leverage]: new FeatDefinition({
		key: Feat.Leverage,
		name: 'Leverage',
		type: FeatType.Major,
		sources: [ClassFlavor.Scoundrel],
		level: 2,
		description: prose`
			If you would inflict additional damage through a [[Strike]] to an enemy via **Crit Shifts**, you can instead spend any number of [[Spirit Points | SP]] (up to your level) to inflict that many additional [[Vitality Points | VP]] of damage.

			For example, if you get 2 **Shifts** for an attack (normal damage of 3), you can spend 2 [[Spirit Points | SP]] to inflict 2 additional [[Vitality Points | VP]] of damage (total damage of 5).
		`,
	}),
	[Feat.BeginnersLuck]: new FeatDefinition({
		key: Feat.BeginnersLuck,
		name: 'Beginners Luck',
		type: FeatType.Minor,
		sources: [ClassFlavor.Scoundrel],
		level: 3,
		description: prose`
			You can use a [[Spirit Points | SP]] (instead of a [[Heroism Points | Heroism Point]]) to pay for a [[Luck Die]] for a Check of a Skill you do not have any points invested in.
		`,
	}),
	// Caster
	[Feat.ArcaneCasting]: new FeatDefinition({
		key: Feat.ArcaneCasting,
		name: 'Arcane Casting',
		type: FeatType.Core,
		sources: [ClassRealm.Caster],
		level: 1,
		description: prose`
			Unlocks Arcane Casting. See [Rules: Arcane](/rules/arcane) for details on how the **Arcane** magic system works.
		`,
		parameter: FeatParameter.oneOf({ id: 'stat', name: 'Stat', values: StatType.mindAttributes }),
	}),
	// Arcanist
	[Feat.SignatureSpell]: new FeatDefinition({
		key: Feat.SignatureSpell,
		name: 'Signature Spell',
		type: FeatType.Core,
		sources: [ClassFlavor.Arcanist],
		level: 1,
		description: prose`
			You have fully committed all the details of a specific form of the Fundamental Arcane Spell (such as from the [[Predefined Arcane Spells | Predefined Spells]] list); you have a \`+3\` to cast that exact spell.
		`,
		parameter: FeatParameter.anyText({
			id: 'spell',
			name: 'Spell',
			independentlyChosen: true,
			values: Object.values(PredefinedArcaneSpell),
			describe: spell => {
				return prose`You have fully committed all the details of **${spell}**; you have a \`+3\` to cast that exact spell without any additional augmentations.`;
			},
		}),
	}),
	[Feat.ReactiveCasting]: new FeatDefinition({
		key: Feat.ReactiveCasting,
		name: 'Reactive Casting',
		type: FeatType.Major,
		sources: [ClassFlavor.Arcanist],
		level: 2,
		description: prose`
			You can spend 1 [[Heroism Points | Heroism Point]] to cast a standard 2 [[Action Points | AP]] / 1 [[Focus Points | FP]] spell as a reaction.
		`,
	}),
	[Feat.CantripCasting]: new FeatDefinition({
		key: Feat.CantripCasting,
		name: 'Cantrip Casting',
		type: FeatType.Minor,
		sources: [ClassFlavor.Arcanist],
		level: 3,
		description: prose`
			When not in the pressure of an **Encounter**, you can spend a few minutes to cast a standard 2 [[Action Points | AP]] / 1 [[Focus Points | FP]] spell without spending a [[Focus Points | Focus Point]].
		`,
	}),
	// Mechanist
	[Feat.ToolAssistedCasting]: new FeatDefinition({
		key: Feat.ToolAssistedCasting,
		name: 'Tool-Assisted Casting',
		type: FeatType.Core,
		sources: [ClassFlavor.Mechanist],
		level: 1,
		description: prose`
			You can create and use **One-Handed** (\`+2\`) and **Two-Handed** (\`+3\`) tools, crazy mechanical contraptions to assist you with the execution of **Somatic Spell Components**. You can use these tools to execute a **Somatic Component** of any spell, but you cannot use any other type of **Spell Component**.
		`,
	}),
	[Feat.MechanisticAffinity]: new FeatDefinition({
		key: Feat.MechanisticAffinity,
		name: 'Mechanistic Affinity',
		type: FeatType.Major,
		sources: [ClassFlavor.Mechanist],
		level: 2,
		description: prose`
			You can spend a few hours and 1+ [[Focus Points | FP]] to attempt to concoct a mechanical contraption to achieve any specific simple goal (use a Check of your primary attribute). Think gears, belts, pulleys, etc in a small pocket sized creation. As an example, you could craft a music box, a clock, a small mechanical hinge to open a door. The DM will adjudicate the complexity and feasibility of the project.
		`,
	}),
	[Feat.EyeForContraptions]: new FeatDefinition({
		key: Feat.EyeForContraptions,
		name: 'Eye for Contraptions',
		type: FeatType.Minor,
		sources: [ClassFlavor.Mechanist],
		level: 3,
		description: prose`
			You are particularly good at analyzing and assessing the functionality of mechanical contraptions, such as mechanical devices, locks, and traps. You have a \`+3\` [[Circumstance Modifier | CM]] to [[IQ]] Checks to discern information from such contraptions, and can spend \`1\` [[Focus Points | FP]] to get an additional \`+3\` [[Circumstance Modifier | CM]] (must be decided before rolling).
		`,
	}),
	// Naturalist
	[Feat.FocalConnection]: new FeatDefinition({
		key: Feat.FocalConnection,
		name: 'Focal Connection',
		type: FeatType.Core,
		sources: [ClassFlavor.Naturalist],
		level: 1,
		description: prose`
			You can create and use a personal **Custom Focus** (\`+4\`) that is bound to you. You can use this **Custom Focus** to execute the **Focal Component** of any spell, but you cannot use any other type of **Spell Component**.
		`,
	}),
	[Feat.NaturalAffinity]: new FeatDefinition({
		key: Feat.NaturalAffinity,
		name: 'Natural Affinity',
		type: FeatType.Major,
		sources: [ClassFlavor.Naturalist],
		level: 2,
		description: prose`
			You can use [[Command]] Spells with a \`+3\` [[Circumstance Modifier | CM]] to control plants, encouraging super-accelerated growth, redirection, flowers to bloom, etc. The difficulty and augmentations are similar to the [[Guide Animal]] spell.
		`,
	}),
	// Musicist
	[Feat.LyricResonance]: new FeatDefinition({
		key: Feat.LyricResonance,
		name: 'Lyric Resonance',
		type: FeatType.Core,
		sources: [ClassFlavor.Musicist],
		level: 1,
		description: prose`
			You can use **One-Handed** (\`+2\`) and **Two-Handed** (\`+3\`) instruments to assist you with the execution of **Verbal Spell Components**. You can use these instruments to execute a **Verbal Component** of any spell, but you cannot use any other type of **Spell Component**.
		`,
	}),
	[Feat.InspiringPerformance]: new FeatDefinition({
		key: Feat.InspiringPerformance,
		name: 'Inspiring Performance',
		type: FeatType.Major,
		sources: [ClassFlavor.Musicist],
		level: 2,
		description: prose`
			As a reaction to an ally that can hear you performing an action, you can spend 1 [[Action Points | AP]] and 1 [[Spirit Points | SP]] to give them a +1 [[Circumstance Modifier | CM]] to a Check associated with their action. You can only do this once per action, the action must not be a reaction, and you cannot do this to yourself.
		`,
	}),
	[Feat.TheresMoreToThisSong]: new FeatDefinition({
		key: Feat.TheresMoreToThisSong,
		name: "There's More to This Song",
		type: FeatType.Minor,
		sources: [ClassFlavor.Musicist],
		level: 3,
		description: prose`
			You can attempt to hide a message in a song you are singing, only to be perceived by certain listeners. Roll a [[Speechcraft]] Check with \`+6\` [[Circumstance Modifier | CM]]; all listeners then contest with an [[IQ]] Check. The targets you wanted to understand get a \`+3\` [[Circumstance Modifier | CM]] to their Check, or a \`+6\` if they are aware that you are trying to hide a message.
		`,
	}),
	// Erudite
	[Feat.OtherworldlyFocus]: new FeatDefinition({
		key: Feat.OtherworldlyFocus,
		name: 'Otherworldly Focus',
		type: FeatType.Major,
		sources: [ClassRole.Erudite],
		level: 2,
		description: prose`
			Whenever you would spend [[Spirit Points | SP]] to activate a wand or staff, you can spend [[Focus Points | FP]] instead (the action still has the [[Channel]] trait).
		`,
	}),
	[Feat.CognitiveResilience]: new FeatDefinition({
		key: Feat.CognitiveResilience,
		name: 'Cognitive Resilience',
		type: FeatType.Major,
		sources: [ClassRole.Erudite],
		level: 2,
		description: prose`
			Whenever you become [[Distracted]] while you are concentrating, you can spend 1 [[Focus Points | FP]] to avoid losing your concentration. You still become [[Distracted]], which affects any future actions.
		`,
	}),
	[Feat.IReadAboutThat]: new FeatDefinition({
		key: Feat.IReadAboutThat,
		name: 'I Read About That',
		type: FeatType.Minor,
		sources: [ClassRole.Erudite],
		level: 3,
		description: prose`
			While researching within a significant body of text (such as libraries), you can roll [[Knowledge]] instead of [[Serendipity]] when using the [[Write History]] action to establish that a specific answer can be encountered.
		`,
	}),
	// Intuitive
	[Feat.IntuitiveBlasting]: new FeatDefinition({
		key: Feat.IntuitiveBlasting,
		name: 'Intuitive Blasting',
		type: FeatType.Major,
		sources: [ClassRole.Intuitive],
		level: 2,
		description: prose`
			"Blasting" is just second nature to you. Whenever you use a 2 [[Action Points | AP]]/1 [[Focus Points | FP]] **Fundamental Arcane Spell** of any school without any augmentations with the intent of dealing damage to a single target, you don't need to spend the 1 [[Focus Points | FP]] cost if you succeed.
		`,
	}),
	// Innate
	[Feat.InnateEmpathy]: new FeatDefinition({
		key: Feat.InnateEmpathy,
		name: 'Innate Empathy',
		type: FeatType.Major,
		sources: [ClassRole.Innate],
		level: 2,
		description: prose`
			Whenever rolling your [[CHA]] Check for Arcane Spellcasting using **Being** as the noun ([[Transfiguration]] or [[Command]]), targeting a single creature you can clearly see, you get a \`+2\` [[Circumstance Modifier | CM]]. If you are acquainted with the **Being** in question (i.e. spent several days with them), you get a \`+3\` [[Circumstance Modifier | CM]] instead.
		`,
	}),
	//Disciple
	[Feat.DivineChanneling]: new FeatDefinition({
		key: Feat.DivineChanneling,
		name: 'Divine Channeling',
		type: FeatType.Core,
		sources: [ClassRole.Disciple],
		level: 1,
		description: prose`
			Unlocks Divine Channeling. See [Rules: Divine](/rules/divine) for details on how the **Divine** magic system works.
		`,
	}),
	[Feat.SacredCalm]: new FeatDefinition({
		key: Feat.SacredCalm,
		name: 'Sacred Calm',
		type: FeatType.Major,
		sources: [ClassRole.Disciple],
		level: 2,
		description: prose`
			You can perform the [[Calm]] action on an ally that you can touch. You can spend an additional 1 [[Focus Points | FP]] to get a \`+6\` [[Circumstance Modifier | CM]] when performing the [[Calm]] action.
		`,
	}),
	[Feat.FocusedReach]: new FeatDefinition({
		key: Feat.FocusedReach,
		name: 'Focused Reach',
		type: FeatType.Major,
		sources: [ClassRole.Disciple],
		level: 2,
		description: prose`
			You can spend 1 [[Action Points | AP]] and 1 [[Focus Points | FP]] to double your [[Influence Range]] until the start of your next turn.
		`,
	}),
	[Feat.ReligiousRites]: new FeatDefinition({
		key: Feat.ReligiousRites,
		name: 'Religious Rites',
		type: FeatType.Minor,
		sources: [ClassRole.Disciple],
		level: 3,
		description: prose`
			You are particularly knowledgeable about the specific rites, rituals, the nature of your contract, or whatever are the details of your connection with your Protean. You get a \`+3\` to [[Knowledge]] Checks related to these topics, and can spend \`1\` [[Focus Points | FP]] to get an additional \`+3\` [[Circumstance Modifier | CM]] (must be decided before rolling).
		`,
	}),
	[Feat.DivineInspiration]: new FeatDefinition({
		key: Feat.DivineInspiration,
		name: 'Divine Inspiration',
		type: FeatType.Major,
		sources: [ClassRole.Disciple],
		level: 4,
		description: prose`
			You can roll [[Devotion]] instead of [[Empathy]] when using the [[Inspire]] action; additionally, you can spend 1 [[Focus Points | FP]] to gain a +3 [[Circumstance Modifier | CM]] to the Check.
		`,
	}),
	//Adept
	[Feat.FlurryOfBlows]: new FeatDefinition({
		key: Feat.FlurryOfBlows,
		name: 'Flurry of Blows',
		type: FeatType.Core,
		sources: [ClassRole.Adept],
		level: 1,
		description: prose`
			You can spend 1 [[Spirit Points | SP]] to make an unarmed [[Strike]] cost only 1 [[Action Points | AP]].
		`,
	}),
	[Feat.ChannelingFists]: new FeatDefinition({
		key: Feat.ChannelingFists,
		name: 'Channeling Fists',
		type: FeatType.Major,
		sources: [ClassRole.Adept],
		level: 2,
		description: prose`
			You can spend 1 [[Spirit Points | SP]] to get a +1 [[Circumstance Modifier | CM]] to an unarmed Attack Check. You _can_ stack this effect on the same attack.
		`,
	}),
	[Feat.CallousFists]: new FeatDefinition({
		key: Feat.CallousFists,
		name: 'Callous Fists',
		type: FeatType.Minor,
		sources: [ClassRole.Adept],
		level: 1,
		description: prose`
			You can use [[CON]] instead of [[STR]] to perform unarmed attacks.
		`,
	}),
	[Feat.SpiritToFlesh]: new FeatDefinition({
		key: Feat.SpiritToFlesh,
		name: 'Spirit to Flesh',
		type: FeatType.Minor,
		sources: [ClassRole.Adept],
		level: 3,
		description: prose`
			You can resist the effects of **Transfiguration** spells against your body using your [[FOW]] instead of [[Toughness]].
		`,
	}),
	// Inspired
	[Feat.BountifulLuck]: new FeatDefinition({
		key: Feat.BountifulLuck,
		name: 'Bountiful Luck',
		type: FeatType.Core,
		sources: [ClassRole.Inspired],
		level: 1,
		description: prose`
			You can spend [[Spirit Points | SP]] instead of [[Heroism Points]] to use the [[Karmic Resistance]], [[Write History]] and [[Luck Die]] actions.
		`,
	}),
	[Feat.LuckyRelentlessness]: new FeatDefinition({
		key: Feat.LuckyRelentlessness,
		name: 'Lucky Relentlessness',
		type: FeatType.Minor,
		sources: [ClassRole.Inspired],
		level: 3,
		description: prose`
			Your DC for the [[Heroic Relentlessness]] action is \`10\`.
		`,
	}),
	[Feat.FavorableMovement]: new FeatDefinition({
		key: Feat.FavorableMovement,
		name: 'Favorable Movement',
		type: FeatType.Major,
		sources: [ClassRole.Inspired],
		level: 2,
		description: prose`
			You can spend 1 [[Focus Points | FP]] as you take a **Movement Action** to ignore **Difficult Terrain** for this movement.
		`,
	}),
	// Devout
	[Feat.LesserDivineChanneling]: new FeatDefinition({
		key: Feat.LesserDivineChanneling,
		name: 'Lesser Divine Channeling',
		type: FeatType.Major,
		sources: [ClassFlavor.Devout],
		level: 2,
		description: prose`
			Unlocks **Divine Channeling** for non-Adepts; this probably represents a much more indirect connection to some higher (possibly unknown) force. See [Rules: Divine](/rules/divine) for details on how the **Divine** magic system works.
		`,
	}),
	[Feat.EffortlessAttuning]: new FeatDefinition({
		key: Feat.EffortlessAttuning,
		name: 'Effortless Attuning',
		type: FeatType.Core,
		sources: [ClassFlavor.Devout],
		level: 1,
		description: prose`
			Whenever you would spend [[Spirit Points]] to use an **Imbued Item** that would otherwise not require an [[Attunement]] Check, you can make an [[Attunement]] Check (DC 15) to spend one (plus any **Shifts**) less [[Spirit Points | SP]] (min 0).
		`,
	}),
	[Feat.FocusedChanneling]: new FeatDefinition({
		key: Feat.FocusedChanneling,
		name: 'Focused Channeling',
		type: FeatType.Major,
		sources: [ClassFlavor.Devout],
		level: 2,
		description: prose`
			You can spend 1 [[Focus Points | FP]] (and add the [[Concentrate]] trait, if it didn't have it already) when doing an action with the [[Channel]] trait to get a +3 [[Circumstance Modifier | CM]].
		`,
	}),
	[Feat.PiousModesty]: new FeatDefinition({
		key: Feat.PiousModesty,
		name: 'Pious Modesty',
		type: FeatType.Major,
		sources: [ClassFlavor.Devout],
		level: 4,
		description: prose`
			You gain a +6 [[Circumstance Modifier | CM]] to [[Resolve]] contested checks resisting the [[Demoralize]] or other actions attempting to cause the [[Distraught]] condition by targeting your self-esteem.
		`,
	}),
	[Feat.FervorousDevotion]: new FeatDefinition({
		key: Feat.FervorousDevotion,
		name: 'Fervorous Devotion',
		type: FeatType.Minor,
		sources: [ClassFlavor.Devout],
		level: 5,
		description: prose`
			You can use your [[Devotion]] instead of [[Discipline]] when resisting the temptation of your **Vices**.
		`,
	}),
	[Feat.PersonalizedBlessing]: new FeatDefinition({
		key: Feat.PersonalizedBlessing,
		name: 'Personalized Blessing',
		type: FeatType.Major,
		sources: [ClassFlavor.Devout],
		level: 4,
		description: prose`
			When [Divine Channeling](/rules/divine) with the intent of [[Blessed | blessing]] others, you can pay 1 [[Focus Points | FP]] to include a personalized inspirational speech related to the targets. Choose one **Skill** related to your speech; while they are [[Blessed]] by you, the targets can use that **Skill** instead of [[Fortune]] for their free [[Luck Die]].
		`,
	}),
	// Mixed - WIP
	// Crusader
	[Feat.DivineSmite]: new FeatDefinition({
		key: Feat.DivineSmite,
		name: 'Divine Smite',
		type: FeatType.Core,
		sources: [ClassFlavor.Crusader],
		level: 1,
		description: prose`
			You can spend 2 [[Spirit Points | SP]] when striking with a weapon to get a \`+3\` [[Circumstance Modifier | CM]] as you channel raw power into it, making it acquire a distinct glow as you lift it to strike. The attack gains the [[Channel]] trait.
		`,
	}),
	[Feat.SpiritualArmor]: new FeatDefinition({
		key: Feat.SpiritualArmor,
		name: 'Spiritual Armor',
		type: FeatType.Major,
		sources: [ClassFlavor.Crusader],
		level: 2,
		description: prose`
			You can roll the [[Shrug Off]] action using your **Primary Attribute** instead of [[Toughness]].
		`,
	}),
	[Feat.MoralAuthority]: new FeatDefinition({
		key: Feat.MoralAuthority,
		name: 'Moral Authority',
		type: FeatType.Minor,
		sources: [ClassFlavor.Crusader],
		level: 3,
		description: prose`
			If you witness someone performing an action that directly contradicts your (or your Protean's) **Tenets**, you get a \`+3\` to any [[CHA]]-based Checks attempting to stop or dissuade this behavior (such as intimidation, persuasion, deception, etc), and can spend \`1\` [[Focus Points | FP]] to get an additional \`+3\` [[Circumstance Modifier | CM]] (must be decided before rolling).
		`,
	}),
};

/** Improves the skill at the expense of the others from the same attribute. */
const specializeIn = (skill: StatType): FeatStatModifier[] => {
	const siblings = StatType.skills.filter(s => s !== skill && s.parent === skill.parent);
	return [new FeatStatModifier(skill, Bonus.of(1)), ...siblings.map(s => new FeatStatModifier(s, Bonus.of(-1)))];
};

/** Such as `feat.3.Minor.0`; the last part is only needed for extra slots. */
const FEAT_SLOT_PROP = /^feat\.(\d+)\.(\w+)(?:\.(\d+))?$/;

export class FeatSlot {
	level: number;
	type: FeatType;
	order: number;

	constructor({ level, type, order = 0 }: { level: number; type: FeatType; order?: number }) {
		this.level = level;
		this.type = type;
		this.order = order;
	}

	get name(): string {
		return `Level ${this.level} ${this.type} Feat Slot${this.order > 0 ? ` (Specialized Training)` : ''}`;
	}

	get isExtra(): boolean {
		return this.order > 0;
	}

	toProp(): string {
		return `feat.${this.level}.${this.type}.${this.order}`;
	}

	static fromProp(prop: string): FeatSlot {
		const match = prop.match(FEAT_SLOT_PROP);
		if (!match) {
			throw new Error(`Invalid feat slot: ${prop}`);
		}
		const [, level, type, order = '0'] = match;
		return new FeatSlot({
			level: Number(level),
			type: Schemas.parse(Schemas.enumOf(FeatType), type, prop),
			order: Number(order),
		});
	}

	static generateSlots({
		maxLevel,
		hasSpecializedTraining,
	}: {
		maxLevel: number;
		hasSpecializedTraining: boolean;
	}): FeatSlot[] {
		const slots: FeatSlot[] = [];

		for (let level = 1; level <= maxLevel; level++) {
			slots.push(
				new FeatSlot({
					level: level,
					type: slotTypeAt(level),
				}),
			);
			if (level === 1 && hasSpecializedTraining) {
				slots.push(
					new FeatSlot({
						level: 1,
						type: FeatType.Minor,
						order: 1,
					}),
					new FeatSlot({
						level: 1,
						type: FeatType.Minor,
						order: 2,
					}),
				);
			}
		}

		return slots;
	}
}
