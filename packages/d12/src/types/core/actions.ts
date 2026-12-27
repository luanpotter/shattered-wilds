import { Prose, prose } from '@shattered-wilds/commons';
import { CheckMode, CheckNature } from '../stats/check.js';
import { DerivedStatType } from '../stats/derived-stat.js';
import { F, Formula, FormulaResult, RoundMode } from '../stats/formula.js';
import { Resource, ResourceCost } from '../stats/resources.js';
import { CircumstanceModifier, ModifierSource, StatTree } from '../stats/stat-tree.js';
import { StatType } from '../stats/stat-type.js';
import { Bonus } from '../stats/value.js';
import { Condition } from './conditions.js';
import { Trait } from './traits.js';

export enum ActionType {
	Movement = 'Movement',
	Attack = 'Attack',
	Defense = 'Defense',
	Support = 'Support',
	Heroic = 'Heroic',
	Meta = 'Meta',
}

export enum ActionValueUnit {
	Hex = 'Hex',
	Modifier = 'Modifier',
}

export type ActionParameter = ActionValueParameter | ActionCheckParameter;

export class ActionValueParameter {
	name: string;
	unit: ActionValueUnit;
	formula: Formula;
	/** If set, the player picks any value from it up to the result of the formula. */
	min: number | undefined;

	constructor({ name, unit, formula, min }: { name: string; unit: ActionValueUnit; formula: Formula; min?: number }) {
		this.name = name;
		this.unit = unit;
		this.formula = formula;
		this.min = min;
	}

	compute(statTree: StatTree): FormulaResult {
		return this.formula.compute(statTree);
	}

	toString(): string {
		return this.name;
	}
}

export enum StandardCheck {
	/** Will use STR or DEX depending on the selected Weapon. */
	BodyAttack = 'BodyAttack',
	/** Will use Body, Mind or Soul depending on the selected Defense Realm. */
	Defense = 'Defense',
}

export enum IncludeEquipmentModifier {
	Weapon = 'Weapon',
	Armor = 'Armor',
	Shield = 'Shield',
}

export class ActionCheckParameter {
	mode: CheckMode;
	nature: CheckNature;
	statType: StatType | StandardCheck;
	includeEquipmentModifiers: IncludeEquipmentModifier[];
	circumstanceModifier: CircumstanceModifier | undefined;
	targetDC: number | undefined;

	constructor({
		mode,
		nature,
		statType,
		includeEquipmentModifiers,
		circumstanceModifier,
		targetDC,
	}: {
		mode: CheckMode;
		nature: CheckNature;
		statType: StatType | StandardCheck;
		includeEquipmentModifiers?: IncludeEquipmentModifier[];
		circumstanceModifier?: CircumstanceModifier | undefined;
		targetDC?: number | undefined;
	}) {
		this.mode = mode;
		this.nature = nature;
		this.statType = statType;
		this.includeEquipmentModifiers = includeEquipmentModifiers ?? [];
		this.circumstanceModifier = circumstanceModifier ?? undefined;
		this.targetDC = targetDC ?? undefined;
	}

	toString(): string {
		return this.statType.toString();
	}

	static bodyAttack(): ActionCheckParameter {
		return this.attack({
			statType: StandardCheck.BodyAttack,
			includeEquipmentModifiers: [IncludeEquipmentModifier.Weapon],
		});
	}

	static attack({
		statType,
		includeEquipmentModifiers = [],
	}: {
		statType: StatType | StandardCheck;
		includeEquipmentModifiers?: IncludeEquipmentModifier[];
	}): ActionCheckParameter {
		return new ActionCheckParameter({
			mode: CheckMode.Contested,
			nature: CheckNature.Active,
			statType,
			includeEquipmentModifiers,
		});
	}

	static bodyDefense({
		statType = StandardCheck.Defense,
		includeEquipmentModifiers = [IncludeEquipmentModifier.Armor],
		circumstanceModifier,
	}: {
		statType?: StatType | StandardCheck;
		includeEquipmentModifiers?: IncludeEquipmentModifier[];
		circumstanceModifier?: CircumstanceModifier | undefined;
	} = {}): ActionCheckParameter {
		return this.defense({
			statType,
			includeEquipmentModifiers,
			circumstanceModifier,
		});
	}

	static defense({
		statType,
		includeEquipmentModifiers = [],
		circumstanceModifier,
	}: {
		statType: StatType | StandardCheck;
		includeEquipmentModifiers?: IncludeEquipmentModifier[];
		circumstanceModifier?: CircumstanceModifier | undefined;
	}): ActionCheckParameter {
		return new ActionCheckParameter({
			mode: CheckMode.Contested,
			nature: CheckNature.Resisted,
			statType,
			includeEquipmentModifiers,
			circumstanceModifier,
		});
	}
}

/** What an attack does to its target when it hits. */
export interface AttackEffect {
	/** Each Shift deals 1 more than the base. */
	damage?: { resource: Resource; base: number };
	condition?: Condition;
	/** How many Shifts it needs to hit, if any. */
	requiredShifts?: number;
	/** The attacker can use a Shift to also cause it. */
	shiftCondition?: Condition;
	/** How many hexes the target is moved, away from the attacker. */
	push?: number;
	/** Whether the target drops something that they are holding. */
	disarms?: boolean;
}

/** How a setup changes the Body Attack that follows it. */
export interface SetupEffect {
	/** Rolled instead of the attribute of the weapon. */
	statType?: StatType;
	bonus?: Bonus;
	/** The only attack that gets the bonus, if not all of them. */
	bonusOnlyFor?: Action;
	/** How many range increments past the base range have no penalty. */
	ignoredRangeIncrements?: number;
}

export class ActionDefinition {
	key: Action;
	type: ActionType;
	name: string;
	description: Prose;
	costs: ResourceCost[];
	traits: Trait[];
	parameters: ActionParameter[];
	/** Only for the actions that attack someone. */
	attackEffect: AttackEffect | undefined;
	/** Only for actions with the Setup trait, if they change the attack at all. */
	setupEffect: SetupEffect | undefined;

	constructor({
		key,
		type,
		name,
		description,
		costs,
		traits = [],
		parameters = [],
		attackEffect,
		setupEffect,
	}: {
		key: Action;
		type: ActionType;
		name: string;
		description: Prose;
		costs: ResourceCost[];
		traits?: Trait[];
		parameters?: ActionParameter[];
		attackEffect?: AttackEffect;
		setupEffect?: SetupEffect;
	}) {
		this.key = key;
		this.type = type;
		this.name = name;
		this.description = description;
		this.costs = costs;
		this.traits = traits;
		this.parameters = parameters;
		this.attackEffect = attackEffect;
		this.setupEffect = setupEffect;
	}
}

export enum Action {
	Aim = 'Aim',
	Stride = 'Stride',
	Stun = 'Stun',
	CatchBreath = 'CatchBreath',
	KarmicResistance = 'KarmicResistance',
	WriteHistory = 'WriteHistory',
	ExtraDie = 'ExtraDie',
	Feint = 'Feint',
	PrepareAction = 'PrepareAction',
	Strike = 'Strike',
	Taunt = 'Taunt',
	Calm = 'Calm',
	Focus = 'Focus',
	HeroicRelentlessness = 'HeroicRelentlessness',
	OpportunityAttack = 'OpportunityAttack',
	Run = 'Run',
	ShrugOff = 'ShrugOff',
	Steady = 'Steady',
	Demoralize = 'Demoralize',
	Trip = 'Trip',
	LuckDie = 'LuckDie',
	DragGrappler = 'DragGrappler',
	Escape = 'Escape',
	GetUp = 'GetUp',
	Grapple = 'Grapple',
	Charge = 'Charge',
	Climb = 'Climb',
	Hide = 'Hide',
	Inspire = 'Inspire',
	Shove = 'Shove',
	Sneak = 'Sneak',
	PassThrough = 'PassThrough',
	Swim = 'Swim',
	TakeCover = 'TakeCover',
	SteelConviction = 'SteelConviction',
	SideStep = 'SideStep',
	ShieldBlock = 'ShieldBlock',
	SheatheUnsheathe = 'SheatheUnsheathe',
	Reload = 'Reload',
	Flank = 'Flank',
	Dodge = 'Dodge',
	Disarm = 'Disarm',
	DecreaseInitiative = 'DecreaseInitiative',
	BasicDefense = 'BasicDefense',
}

export const ACTIONS: Record<Action, ActionDefinition> = {
	// Movement
	[Action.Stride]: new ActionDefinition({
		key: Action.Stride,
		type: ActionType.Movement,
		name: 'Stride',
		description: prose`
			Enables you to move up to your [[Movement]]. Movement cannot be saved for later except during a sequence of Movement Actions.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				formula: F.variable(1, DerivedStatType.Movement),
			}),
		],
	}),
	[Action.Run]: new ActionDefinition({
		key: Action.Run,
		type: ActionType.Movement,
		name: 'Run',
		description: prose`
			Move up to \`4 * Movement\` hexes. Make a [[Stamina]] Check DC \`10 + hexes moved\`, or pay 1 [[Vitality Points | VP]].
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 3 })],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Static,
				nature: CheckNature.Resisted,
				statType: StatType.Stamina,
			}),
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				formula: F.variable(4, DerivedStatType.Movement),
			}),
		],
	}),
	[Action.DragGrappler]: new ActionDefinition({
		key: Action.DragGrappler,
		type: ActionType.Movement,
		name: 'Drag Grappler',
		description: prose`
			Move 1 hex while [[Immobilized]], dragging your grappler with you. Requires a contested [[Muscles]] check against [[Stance]] with a \`-3\` [[Circumstance Modifier | CM]]. You can use more [[Action Points | APs]] to move extra hexes.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1, variable: true })],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Active,
				statType: StatType.Muscles,
				circumstanceModifier: new CircumstanceModifier({
					source: ModifierSource.Circumstance,
					name: 'Drag Grappler',
					value: Bonus.of(-3),
				}),
			}),
			new ActionCheckParameter({
				mode: CheckMode.Static,
				nature: CheckNature.Resisted,
				statType: StatType.Stance,
			}),
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				formula: F.constant(1),
			}),
		],
	}),
	[Action.Climb]: new ActionDefinition({
		key: Action.Climb,
		type: ActionType.Movement,
		name: 'Climb',
		description: prose`
			Climb one reasonable ledge (moving one hex). Harder climbs might require a [[Lift]] Check.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Static,
				nature: CheckNature.Active,
				statType: StatType.Lift,
			}),
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				formula: F.constant(1),
			}),
		],
	}),
	[Action.PassThrough]: new ActionDefinition({
		key: Action.PassThrough,
		type: ActionType.Movement,
		name: 'Pass Through',
		description: prose`
			Contested [[Finesse]] check against opponent's [[Stance]]. Move past one enemy to an adjacent hex, as long as your [[Movement]] is 2 or more.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Active,
				statType: StatType.Finesse,
			}),
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Resisted,
				statType: StatType.Stance,
			}),
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				formula: F.constant(2),
			}),
		],
	}),
	[Action.Swim]: new ActionDefinition({
		key: Action.Swim,
		type: ActionType.Movement,
		name: 'Swim',
		description: prose`
			Swim up to \`ceil(Movement / 2)\` hexes. You might need a [[Stamina]] Check to sustain.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				formula: F.variable(0.5, DerivedStatType.Movement, RoundMode.ceil),
			}),
		],
	}),
	[Action.SideStep]: new ActionDefinition({
		key: Action.SideStep,
		type: ActionType.Movement,
		name: 'Side Step',
		description: prose`
			Move 1 hex in any direction, ignoring **Difficult Terrain**. This does not trigger [[Opportunity Attack | Opportunity Attacks]].
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				formula: F.constant(1),
			}),
		],
	}),
	[Action.Sneak]: new ActionDefinition({
		key: Action.Sneak,
		type: ActionType.Movement,
		name: 'Sneak',
		description: prose`
			Move \`Movement - 1\` hexes making an additional [[Finesse]] check. Any other participant for which you are concealed can make a contested [[Awareness]] check to spot you. Typically used after taking the [[Hide]] action.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				formula: F.variable(1, DerivedStatType.Movement).add(F.constant(-1)),
			}),
		],
	}),
	[Action.Charge]: new ActionDefinition({
		key: Action.Charge,
		type: ActionType.Movement,
		name: 'Charge',
		description: prose`
			Move at least \`1\` and up to \`Movement + 1\` hexes in a straight line towards a target to set up a melee **Body Attack** against them, rolling with [[Muscles]] instead. You cannot **Charge** a target that is already adjacent to you. If you [[Shove]] (a "tackle"), you also get a \`+3\` [[Circumstance Modifier | CM]].
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 2 })],
		traits: [Trait.Setup, Trait.Melee],
		parameters: [
			new ActionValueParameter({
				name: 'Distance',
				unit: ActionValueUnit.Hex,
				min: 1,
				formula: F.variable(1, DerivedStatType.Movement).add(F.constant(1)),
			}),
		],
		setupEffect: { statType: StatType.Muscles, bonus: Bonus.of(3), bonusOnlyFor: Action.Shove },
	}),

	// Attack
	[Action.Strike]: new ActionDefinition({
		key: Action.Strike,
		type: ActionType.Attack,
		name: 'Strike',
		description: prose`
			**Body Attack** against **Body Defense**. Deals [[Vitality Points | VP]] damage. **Crit Shifts** deal extra [[Vitality Points | VP]] damage.
		`,
		traits: [Trait.BodyAttack, Trait.BasicAttack],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 2 })],
		parameters: [ActionCheckParameter.bodyAttack(), ActionCheckParameter.bodyDefense()],
		attackEffect: { damage: { resource: Resource.VitalityPoint, base: 1 } },
	}),
	[Action.Stun]: new ActionDefinition({
		key: Action.Stun,
		type: ActionType.Attack,
		name: 'Stun',
		description: prose`
			**Body Attack** against **Body Defense**. Causes [[Off Guard | Off-Guard]]. **Crit Shifts** deal [[Vitality Points | VP]] damage.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		traits: [Trait.BodyAttack, Trait.BasicAttack, Trait.Melee],
		parameters: [ActionCheckParameter.bodyAttack(), ActionCheckParameter.bodyDefense()],
		attackEffect: { damage: { resource: Resource.VitalityPoint, base: 0 }, condition: Condition.OffGuard },
	}),
	[Action.Feint]: new ActionDefinition({
		key: Action.Feint,
		type: ActionType.Attack,
		name: 'Feint',
		description: prose`
			**Body Attack** against [[Tenacity]]. Causes [[Distracted]]. **Crit Shifts** deal [[Focus Points | FP]] damage.
		`,
		traits: [Trait.BodyAttack, Trait.SpecialAttack],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [ActionCheckParameter.bodyAttack(), ActionCheckParameter.defense({ statType: StatType.Tenacity })],
		attackEffect: { damage: { resource: Resource.FocusPoint, base: 0 }, condition: Condition.Distracted },
	}),
	[Action.Steady]: new ActionDefinition({
		key: Action.Steady,
		type: ActionType.Attack,
		name: 'Steady',
		description: prose`
			Spend 1 [[Focus Points | FP]] to set up a melee **Body Attack** with a \`+3\` [[Circumstance Modifier | CM]].
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 1 }),
			new ResourceCost({ resource: Resource.FocusPoint, amount: 1 }),
		],
		traits: [Trait.Setup, Trait.Concentrate, Trait.Melee],
		setupEffect: { bonus: Bonus.of(3) },
	}),
	[Action.Aim]: new ActionDefinition({
		key: Action.Aim,
		type: ActionType.Attack,
		name: 'Aim',
		description: prose`
			Spend 1 [[Focus Points | FP]] to set up a ranged **Body Attack** against a target that you can see clearly, rolling with [[Finesse]] instead, and reducing the number of range increments by \`1\` (min \`0\`).
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 1 }),
			new ResourceCost({ resource: Resource.FocusPoint, amount: 1 }),
		],
		traits: [Trait.Setup, Trait.Concentrate, Trait.Ranged],
		setupEffect: { statType: StatType.Finesse, ignoredRangeIncrements: 1 },
	}),
	[Action.Trip]: new ActionDefinition({
		key: Action.Trip,
		type: ActionType.Attack,
		name: 'Trip',
		description: prose`
			**Body Attack** against [[Stance]]. Causes opponent to be [[Prone]]. Shifts deal [[Vitality Points | VP]] damage.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		traits: [Trait.BodyAttack, Trait.SpecialAttack, Trait.Melee],
		parameters: [ActionCheckParameter.bodyAttack(), ActionCheckParameter.defense({ statType: StatType.Stance })],
		attackEffect: { damage: { resource: Resource.VitalityPoint, base: 0 }, condition: Condition.Prone },
	}),
	[Action.Grapple]: new ActionDefinition({
		key: Action.Grapple,
		type: ActionType.Attack,
		name: 'Grapple',
		description: prose`
			**Body Attack** against [[Evasiveness]]. Causes target to become [[Immobilized]].
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		traits: [Trait.BodyAttack, Trait.SpecialAttack, Trait.Melee],
		parameters: [ActionCheckParameter.bodyAttack(), ActionCheckParameter.defense({ statType: StatType.Evasiveness })],
		attackEffect: { condition: Condition.Immobilized },
	}),
	[Action.Shove]: new ActionDefinition({
		key: Action.Shove,
		type: ActionType.Attack,
		name: 'Shove',
		description: prose`
			**Body Attack** against [[Stance]]. Shoves opponent to the next hex in the incoming direction. A Shift can be used to apply the [[Prone]] condition.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		traits: [Trait.BodyAttack, Trait.SpecialAttack, Trait.Melee],
		parameters: [ActionCheckParameter.bodyAttack(), ActionCheckParameter.defense({ statType: StatType.Stance })],
		attackEffect: { push: 1, shiftCondition: Condition.Prone },
	}),
	[Action.Disarm]: new ActionDefinition({
		key: Action.Disarm,
		type: ActionType.Attack,
		name: 'Disarm',
		description: prose`
			**Body Attack** against [[Muscles]] or [[Finesse]]. Causes the target to drop an item they are holding. Requires at least one **Shift** to succeed.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 2 })],
		traits: [Trait.BodyAttack, Trait.SpecialAttack, Trait.Melee, Trait.Concentrate],
		parameters: [
			ActionCheckParameter.bodyAttack(),
			ActionCheckParameter.defense({ statType: StatType.Muscles }),
			ActionCheckParameter.defense({ statType: StatType.Finesse }),
		],
		attackEffect: { requiredShifts: 1, disarms: true },
	}),
	[Action.Demoralize]: new ActionDefinition({
		key: Action.Demoralize,
		type: ActionType.Attack,
		name: 'Demoralize',
		description: prose`
			**Special Attack** using [[Speechcraft]] against target's [[Resolve]]: target becomes [[Distraught]]. **Shifts** deal [[Spirit Points | SP]] damage.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		traits: [Trait.MindAttack, Trait.SpecialAttack],
		parameters: [
			ActionCheckParameter.attack({ statType: StatType.Speechcraft }),
			ActionCheckParameter.defense({ statType: StatType.Resolve }),
		],
		attackEffect: { damage: { resource: Resource.SpiritPoint, base: 0 }, condition: Condition.Distraught },
	}),
	[Action.OpportunityAttack]: new ActionDefinition({
		key: Action.OpportunityAttack,
		type: ActionType.Attack,
		name: 'Opportunity Attack',
		description: prose`
			Triggered by an opponent either (1) leaving your threat area or (2) performing a [[Concentrate]] action on your threat area. Sets up any melee **Body Attack** against them as a reaction; you only pay for the attack itself.
		`,
		traits: [Trait.Setup, Trait.Reaction, Trait.Melee],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 0 })],
	}),

	// Defense
	[Action.BasicDefense]: new ActionDefinition({
		key: Action.BasicDefense,
		type: ActionType.Defense,
		name: 'Basic Defense',
		description: prose`
			A **Basic Defense** that can be used against any form of **Basic Attack** - contest with either [[Body]], [[Mind]] or [[Soul]] depending on the realm of the **Attack**. This does not cost any [[Action Points | AP]] and thus can always be responded with.
		`,
		traits: [Trait.Reaction, Trait.BodyDefense, Trait.MindDefense, Trait.SoulDefense],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 0 })],
		parameters: [ActionCheckParameter.bodyDefense()],
	}),
	[Action.ShieldBlock]: new ActionDefinition({
		key: Action.ShieldBlock,
		type: ActionType.Defense,
		name: 'Shield Block',
		description: prose`
			Perform a **Body Defense** adding a **Shield Bonus** modifier (must be equipped with the shield).
		`,
		traits: [Trait.Reaction, Trait.BodyDefense],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			ActionCheckParameter.bodyDefense({
				includeEquipmentModifiers: [IncludeEquipmentModifier.Armor, IncludeEquipmentModifier.Shield],
			}),
		],
	}),
	[Action.Dodge]: new ActionDefinition({
		key: Action.Dodge,
		type: ActionType.Defense,
		name: 'Dodge',
		description: prose`
			Perform a **Body Defense** with an [[Evasiveness]] Check and a \`+3\` [[Circumstance Modifier | CM]] instead.
		`,
		traits: [Trait.Reaction, Trait.BodyDefense],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			ActionCheckParameter.bodyDefense({
				statType: StatType.Evasiveness,
				circumstanceModifier: new CircumstanceModifier({
					source: ModifierSource.Circumstance,
					name: 'Dodge',
					value: Bonus.of(3),
				}),
			}),
		],
	}),
	[Action.TakeCover]: new ActionDefinition({
		key: Action.TakeCover,
		type: ActionType.Defense,
		name: 'Take Cover',
		description: prose`
			Perform a **Body Defense** against a **Ranged Attack** with an [[Agility]] Check and a \`+6\` [[Circumstance Modifier | CM]] instead (when already benefiting from **Passive Cover**).
		`,
		traits: [Trait.Reaction, Trait.BodyDefense, Trait.Ranged],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			ActionCheckParameter.bodyDefense({
				statType: StatType.Agility,
				circumstanceModifier: new CircumstanceModifier({
					source: ModifierSource.Circumstance,
					name: 'Take Cover',
					value: Bonus.of(6),
				}),
			}),
		],
	}),
	[Action.SteelConviction]: new ActionDefinition({
		key: Action.SteelConviction,
		type: ActionType.Defense,
		name: 'Steel Conviction',
		description: prose`
			Perform a **Mind** or **Soul Defense** with a [[Resolve]] Check and a \`+3\` [[Circumstance Modifier | CM]] instead.
		`,
		traits: [Trait.Reaction, Trait.Concentrate, Trait.MindDefense, Trait.SoulDefense],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			ActionCheckParameter.defense({
				statType: StatType.Soul,
				circumstanceModifier: new CircumstanceModifier({
					source: ModifierSource.Circumstance,
					name: 'Steel Conviction',
					value: Bonus.of(3),
				}),
			}),
		],
	}),

	// Support
	[Action.GetUp]: new ActionDefinition({
		key: Action.GetUp,
		type: ActionType.Support,
		name: 'Get Up',
		description: prose`
			Clears [[Prone]].
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
	}),
	[Action.Hide]: new ActionDefinition({
		key: Action.Hide,
		type: ActionType.Support,
		name: 'Hide',
		description: prose`
			Try to conceal yourself; make a [[Finesse]] active check that can be contested by each opponent's [[Perception]] Check.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		traits: [Trait.Concentrate],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Active,
				statType: StatType.Finesse,
			}),
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Resisted,
				statType: StatType.Perception,
			}),
		],
	}),
	[Action.ShrugOff]: new ActionDefinition({
		key: Action.ShrugOff,
		type: ActionType.Support,
		name: 'Shrug Off',
		description: prose`
			Immediately as taking >1 [[Vitality Points | VP]] damage, you can attempt a [[Toughness]] Check (DC 20) to reduce the damage by 1 (+ **Crit Shifts**).
		`,
		traits: [Trait.Reaction],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Static,
				nature: CheckNature.Resisted,
				statType: StatType.Toughness,
				targetDC: 20,
			}),
		],
	}),
	[Action.Escape]: new ActionDefinition({
		key: Action.Escape,
		type: ActionType.Support,
		name: 'Escape',
		description: prose`
			Contested [[Evasiveness]] against [[Muscles]] check to clear [[Immobilized]] against a grappler.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Active,
				statType: StatType.Evasiveness,
			}),
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Resisted,
				statType: StatType.Muscles,
			}),
		],
	}),

	[Action.Flank]: new ActionDefinition({
		key: Action.Flank,
		type: ActionType.Support,
		name: 'Flank',
		description: prose`
			When an ally attacks, if on Flanking position, give them a +3 [[Circumstance Modifier | CM]] to their attack roll.
		`,
		traits: [Trait.Reaction],
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
		parameters: [
			new ActionValueParameter({
				name: 'Flank Bonus',
				formula: F.constant(3),
				unit: ActionValueUnit.Modifier,
			}),
		],
	}),
	[Action.Taunt]: new ActionDefinition({
		key: Action.Taunt,
		type: ActionType.Support,
		name: 'Taunt',
		description: prose`
			Spend 1 [[Spirit Points | SP]]; roll a [[Presence]] Check against the target's [[Resolve]] to persuade an enemy attempting to **Melee Attack** a different target to instead attack you (when you are also in range and would be a valid target).
		`,
		traits: [Trait.Reaction],
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 1 }),
			new ResourceCost({ resource: Resource.SpiritPoint, amount: 1 }),
		],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Active,
				statType: StatType.Presence,
			}),
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Resisted,
				statType: StatType.Resolve,
			}),
		],
	}),

	[Action.CatchBreath]: new ActionDefinition({
		key: Action.CatchBreath,
		type: ActionType.Support,
		name: 'Catch Breath',
		description: prose`
			Spend 1 [[Focus Points | FP]] to perform a [[Stamina]] Check DC 20 (Medium): +1 [[Vitality Points | VP]]. Regardless of result: Clears [[Off Guard | Off-Guard]].
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 1 }),
			new ResourceCost({ resource: Resource.FocusPoint, amount: 1 }),
		],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Static,
				nature: CheckNature.Resisted,
				statType: StatType.Stamina,
				targetDC: 20,
			}),
		],
	}),
	[Action.Calm]: new ActionDefinition({
		key: Action.Calm,
		type: ActionType.Support,
		name: 'Calm',
		description: prose`
			Spend 1 [[Vitality Points | VP]] to perform a [[Resolve]] Check DC 20 (Medium): +1 [[Spirit Points | SP]]; regardless of the result: Clears [[Distraught]].
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 1 }),
			new ResourceCost({ resource: Resource.VitalityPoint, amount: 1 }),
		],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Static,
				nature: CheckNature.Resisted,
				statType: StatType.Resolve,
				targetDC: 20,
			}),
		],
	}),
	[Action.Focus]: new ActionDefinition({
		key: Action.Focus,
		type: ActionType.Support,
		name: 'Focus',
		description: prose`
			Spend 1 [[Spirit Points | SP]] to perform a [[Tenacity]] Check DC 20 (Medium): +1 [[Focus Points | FP]]; regardless of the result: Clears [[Distracted]].
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 1 }),
			new ResourceCost({ resource: Resource.SpiritPoint, amount: 1 }),
		],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Static,
				nature: CheckNature.Resisted,
				statType: StatType.Tenacity,
				targetDC: 20,
			}),
		],
	}),
	[Action.Inspire]: new ActionDefinition({
		key: Action.Inspire,
		type: ActionType.Support,
		name: 'Inspire',
		description: prose`
			Make an [[Empathy]] Check DC \`20\` (Medium; target can resist with [[Resolve]] if they so desire): target gets a \`+3\` [[Circumstance Modifier | CM]] to an Attack or Defense action of their choice until the end of their next turn. Each **Crit Shift** grants an additional \`+3\`.

			Your check takes the following [[Circumstance Modifier | CMs]]:

			* \`-3\` if they cannot see you
			* \`-6\` for each additional target you are trying to inspire at once
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 2 }),
			new ResourceCost({ resource: Resource.SpiritPoint, amount: 1 }),
		],
		traits: [Trait.Concentrate],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Active,
				statType: StatType.Empathy,
				targetDC: 20,
			}),
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Resisted,
				statType: StatType.Resolve,
			}),
			new ActionValueParameter({
				name: 'Inspire Bonus',
				formula: F.constant(3),
				unit: ActionValueUnit.Modifier,
			}),
		],
	}),
	[Action.SheatheUnsheathe]: new ActionDefinition({
		key: Action.SheatheUnsheathe,
		type: ActionType.Support,
		name: 'Sheathe/Unsheathe',
		description: prose`
			Equip or unequip carried weapons, equipment and/or shields.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
	}),
	[Action.Reload]: new ActionDefinition({
		key: Action.Reload,
		type: ActionType.Support,
		name: 'Reload',
		description: prose`
			Reload a weapon with the [[Reloadable]] trait.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1 })],
	}),

	// Heroic
	[Action.KarmicResistance]: new ActionDefinition({
		key: Action.KarmicResistance,
		type: ActionType.Heroic,
		name: 'Karmic Resistance',
		description: prose`
			When you fail a **Contested Resisted Check**; pay 1 [[Heroism Points | Heroism Point]] to try to resist the same target again by using [[Karma]] instead. You cannot use [[Luck Die | Luck]] or [[Extra Die]] on this roll, or use [[Karmic Resistance]] more than once against the same [[Check]].
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 0 }),
			new ResourceCost({ resource: Resource.HeroismPoint, amount: 1 }),
		],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Resisted,
				statType: StatType.Karma,
			}),
		],
		traits: [Trait.Reaction, Trait.Channel],
	}),
	[Action.WriteHistory]: new ActionDefinition({
		key: Action.WriteHistory,
		type: ActionType.Heroic,
		name: 'Write History',
		description: prose`
			Pay \`1+\` [[Heroism Points]] to influence the narrative and create fortunate coincidences in the world around you.

			When you use Write History, you spend 1+ [[Heroism Points | HP]] and propose to the DM that a fact about the world is true. It can be about history, about the existence of some item or person in the current city, about the geography and lore of the nearby map.

			Anything can be proposed, but there are a few rules:

			* It must not contradict anything that was already established to the players
			* It must not contradict or interact with any key plans the DM has that have not yet been established to the player

			That means the DM can deny any request without any further comments. If the change is acceptable, though, the DM will accept the proposal and counter-offer it with a [[Serendipity]] Check DC, depending on:

			* how close to true the fact already is
			* how convenient it would be if it were true
			* how absurd it would be for it to be true

			The player can then accept the offer or offer a counter-counter proposal, by suggesting a more reasonable version of the request.

			This can go back and forth until the DM has the final say on the DC. The Player must make this roll without using any [[Luck Die | Luck]] or [[Extra Die]].

			Depending on the level of success or failure (i.e. how close to the DC it was), the DM will decide:

			* complete failure, nothing happens
			* partial failure, the DM picks a weaker/monkey-pawed version of the fact
			* success, the player gets the exact fact as agreed
			* complete success, the player might get a perk on top of the fact

			The DM doesn't necessarily need to tell the player immediately which level of success was obtained.
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 0 }),
			new ResourceCost({ resource: Resource.HeroismPoint, amount: 1, variable: true }),
		],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Active,
				statType: StatType.Serendipity,
			}),
		],
		traits: [Trait.Channel, Trait.Concentrate],
	}),
	[Action.HeroicRelentlessness]: new ActionDefinition({
		key: Action.HeroicRelentlessness,
		type: ActionType.Heroic,
		name: 'Heroic Relentlessness',
		description: prose`
			A full-round-action that can only be taken when you are [[Incapacitated]], by paying a [[Heroism Points | Heroism Point]] to make a [[FOW]] Check DC 20 (Medium). Restore your [[Vitality Points | Vitality]], [[Focus Points | Focus]] and [[Spirit Points | Spirit]] Points to at least 1 each, thus clearing [[Incapacitated]] (you get a rank of [[Exhaustion]] as usual).
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 4 }),
			new ResourceCost({ resource: Resource.HeroismPoint, amount: 1 }),
		],
		parameters: [
			new ActionCheckParameter({
				mode: CheckMode.Contested,
				nature: CheckNature.Active,
				statType: StatType.FOW,
				targetDC: 20,
			}),
		],
		traits: [Trait.Channel],
	}),
	[Action.LuckDie]: new ActionDefinition({
		key: Action.LuckDie,
		type: ActionType.Heroic,
		name: 'Luck Die',
		description: prose`
			The **Luck Die** is a special mechanic that allows you to enhance your Active Checks by calling upon your [[Fortune]] skill.

			When you make an **Active Check**, except for [[LCK]] or any of its **Skills**, you may spend 1 [[Heroism Points | Heroism Point]] to roll an additional d12 alongside your normal check. See the [Rules > Basics](/rules/basics) section for details.

			In order for this extra die to be valid, it must be less than or equal to the character's [[Fortune]] score. If it is, that is a valid **Luck Die** that can be picked as one of the two for the final total. Note that, regardless of whether you pick the **Luck Die**, or whether it is even valid, it still counts for **Crit Modifiers** and **Auto Fail** when applicable.

			The **Luck Die** must be invoked before the roll is made.
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 0 }),
			new ResourceCost({ resource: Resource.HeroismPoint, amount: 1 }),
		],
		traits: [Trait.Channel],
	}),
	[Action.ExtraDie]: new ActionDefinition({
		key: Action.ExtraDie,
		type: ActionType.Heroic,
		name: 'Extra Die',
		description: prose`
			The **Extra Die** is a special mechanic that allows you to enhance your **Skill Checks**, **Active** or **Resisted**, by leveraging a different **Attribute** alongside your main **Skill**. It can be any **Attribute** other than [[LCK]] and the **Skill**'s own.

			For example, imagine you are trying to deceive a guard with a [[Speechcraft]] check, but you have a high [[WIS]]. You can leverage your **Wisdom score** to complement your **Speechcraft Check** by paying 1 [[Heroism Points | Heroism Point]]. You then roll an extra, visually distinct \`d12\` for the **Check** (check the [[CHA]] attribute for more examples of Extras).

			In order for this extra die to be valid, it must be less than or equal to the Attribute chosen as the **Extra**. If it is, that is a valid **Extra Die** that can be picked as one of the two for the final total. Note that, regardless of whether you pick the extra die, or whether it is even valid, it still counts for **Crit Modifiers** and **Auto Fail** when applicable.

			The **Extra Die** must be invoked before the roll is made.
		`,
		costs: [
			new ResourceCost({ resource: Resource.ActionPoint, amount: 0 }),
			new ResourceCost({ resource: Resource.HeroismPoint, amount: 1 }),
		],
		traits: [Trait.Channel],
	}),

	// Meta
	[Action.PrepareAction]: new ActionDefinition({
		key: Action.PrepareAction,
		type: ActionType.Meta,
		name: 'Prepare Action',
		description: prose`
			You can prepare a specific [[Action]] to be executed until your next turn as a reaction. You must pay 1 extra [[Action Points | AP]] to prepare, plus the AP associated with the Action you are preparing now, and will be [[Concentrate | Concentrating]] and cannot take any other Action costing \`1\` AP or more (including Reactions) until your trigger procs. If your concentration is disrupted due to becoming [[Distracted]], you lose the action (and the AP invested). Depending on the complexity of the trigger, the DM might need to ask for an [[IQ]], [[Perception]], or some other check to determine your ability to properly react to your trigger.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 1, variable: true })],
		traits: [Trait.Concentrate],
	}),
	[Action.DecreaseInitiative]: new ActionDefinition({
		key: Action.DecreaseInitiative,
		type: ActionType.Meta,
		name: 'Decrease Initiative',
		description: prose`
			At the start of your turn, you can choose to decrease your [[Initiative]] to any value below the current. Your turn then does not start and moves down the turn order. You can never raise your initiative.
		`,
		costs: [new ResourceCost({ resource: Resource.ActionPoint, amount: 0 })],
	}),
} as const;
