import { Comparing, Ordering } from 'comparrot';
import { Feat, FeatDefinition, FeatInfo, FeatSlot, FeatSource, FeatStatModifier, FeatType } from '../core/feats.js';
import { Size } from '../core/size.js';
import { ShareString } from '../share-string.js';
import { Resource, ResourceValue } from '../stats/resources.js';
import { InherentModifier, ModifierSource, StatNode, StatTree } from '../stats/stat-tree.js';
import { StatType, StatTypeName } from '../stats/stat-type.js';
import { Circumstances } from './circumstances.js';
import { ClassInfo } from './class-info.js';
import { Equipment } from './equipment.js';
import { Personality } from './personality.js';
import { RaceInfo } from './race-info.js';
import { UpbringingInfo } from './upbringing-info.js';

/** What gives Core Feats to a character. Heroes should have all of them, but others might not, such as villagers. */
interface CoreFeatSources {
	race: RaceInfo | undefined;
	upbringing: UpbringingInfo | undefined;
	characterClass: ClassInfo | undefined;
}

/** What a character without a race is, as all races belong to the same species. */
const HUMANOID = { name: 'Humanoid', size: Size.M };

export class CharacterFeats {
	featInfos: FeatInfo<string | void>[];

	constructor(coreFeats: FeatInfo<string | void>[], feats: FeatInfo<string | void>[]) {
		this.featInfos = [...coreFeats, ...feats];
	}

	getCoreFeats(): FeatInfo<string | void>[] {
		return this.featInfos.filter(info => info.feat.type === FeatType.Core);
	}

	getSlottedFeats(): FeatInfo<string | void>[] {
		return this.featInfos.filter(info => info.slot);
	}

	getFeatModifiers(): InherentModifier[] {
		const modifiers: InherentModifier[] = [];

		for (const info of this.featInfos) {
			const feat = info.feat;
			const effects = feat.effects?.(info) || [];
			const featModifiers = effects
				.filter(e => e instanceof FeatStatModifier)
				.map(e => {
					return new InherentModifier({
						source: ModifierSource.Feat,
						name: feat.name,
						statType: e.statType,
						value: e.value,
					});
				});
			modifiers.push(...featModifiers);
		}

		return modifiers;
	}

	get hasSpecializedTraining(): boolean {
		return this.hasFeat(Feat.SpecializedTraining);
	}

	hasFeat(feat: Feat): boolean {
		return this.featInfos.some(info => info.feat.key === feat);
	}

	static from(props: Record<string, string>, { race, upbringing, characterClass }: CoreFeatSources): CharacterFeats {
		const customCoreFeatParameters = extractCustomCoreParameters(props);
		const coreFeats = [race, upbringing, characterClass].flatMap(source => {
			return source?.getCoreFeats(customCoreFeatParameters) ?? [];
		});
		const feats = Object.entries(props)
			.filter(([key]) => key.startsWith('feat.'))
			.map(prop => FeatInfo.fromProp(prop));
		return new CharacterFeats(coreFeats, feats);
	}
}

export class CharacterSheet {
	name: string;
	race: RaceInfo | undefined;
	upbringing: UpbringingInfo | undefined;
	characterClass: ClassInfo | undefined;
	feats: CharacterFeats;
	attributeRoot: StatNode;
	circumstances: Circumstances;
	equipment: Equipment;
	personality: Personality;

	constructor({
		name,
		race,
		upbringing,
		characterClass,
		feats,
		attributeRoot,
		equipment,
		circumstances,
		personality,
	}: {
		name: string;
		race: RaceInfo | undefined;
		upbringing: UpbringingInfo | undefined;
		characterClass: ClassInfo | undefined;
		feats: CharacterFeats;
		attributeRoot: StatNode;
		equipment: Equipment;
		circumstances: Circumstances;
		personality: Personality;
	}) {
		this.name = name;
		this.race = race;
		this.upbringing = upbringing;
		this.characterClass = characterClass;
		this.feats = feats;
		this.attributeRoot = attributeRoot;
		this.equipment = equipment;
		this.circumstances = circumstances;
		this.personality = personality;
	}

	get size(): Size {
		return this.race?.size ?? HUMANOID.size;
	}

	get level(): number {
		return this.getStatTree().root.points;
	}

	/** Such as `Elf Wizard`, or just `Elf` if they have no class, or just `Humanoid` if they have no race either. */
	get raceAndClass(): string {
		return [this.race ?? HUMANOID.name, this.characterClass].filter(info => info !== undefined).join(' ');
	}

	get primaryAttribute(): StatType | undefined {
		return this.characterClass?.definition.primaryAttribute;
	}

	/** Whether they can use Arcane magic. */
	get isCaster(): boolean {
		return this.primaryAttribute !== undefined && StatType.mindAttributes.includes(this.primaryAttribute.name);
	}

	/** Whether they can use Divine magic. */
	get isMystic(): boolean {
		return this.primaryAttribute !== undefined && StatType.soulAttributes.includes(this.primaryAttribute.name);
	}

	fitsFeat(feat: FeatDefinition<string | void>): boolean {
		return this.applicableSource(feat) !== undefined;
	}

	applicableSource(feat: FeatDefinition<string | void>): FeatSource | undefined {
		const eligibility = {
			race: this.race?.primaryRace,
			upbringing: this.upbringing?.upbringing,
			classDef: this.characterClass?.definition,
		};
		return feat.sources.find(source => FeatDefinition.doesSourceFit(source, eligibility));
	}

	getResource(resource: Resource): ResourceValue {
		return this.circumstances.currentResources.get(this.getStatTree(), resource);
	}

	updateResourceToValue(resource: Resource, value: number): number {
		const { max } = this.getResource(resource);
		return Math.max(0, Math.min(max, value));
	}

	updateResourceToMax(resource: Resource): number {
		const { max } = this.getResource(resource);
		return this.updateResourceToValue(resource, max);
	}

	updateResourceByDelta(resource: Resource, delta: number): number {
		const { current } = this.getResource(resource);
		return this.updateResourceToValue(resource, current + delta);
	}

	getStatTree(): StatTree {
		return new StatTree(this.attributeRoot, this.getAllModifiers());
	}

	getFeatSlots(): FeatSlot[] {
		return FeatSlot.generateSlots({
			maxLevel: this.level,
			hasSpecializedTraining: this.feats.hasSpecializedTraining,
		});
	}

	// Get all modifiers from all sources (feats, equipment, etc.)
	getAllModifiers(): InherentModifier[] {
		const modifiers: InherentModifier[] = [];

		// Add feat modifiers (includes race, class, and upbringing modifiers)
		modifiers.push(...this.feats.getFeatModifiers());

		// Add equipment modifiers (armor DEX penalties)
		this.equipment.armorModes().forEach(({ item, mode }) => {
			if (mode.dexPenalty.isNotZero) {
				modifiers.push(
					new InherentModifier({
						source: ModifierSource.Equipment,
						name: `${item.name} (${mode.type}) DEX Penalty`,
						statType: StatType.DEX,
						value: mode.dexPenalty, // dexPenalty is already stored as negative
					}),
				);
			}
		});

		return modifiers;
	}

	toProps(): Record<string, string> {
		return {
			name: this.name,
			...this.race?.toProps(),
			...this.upbringing?.toProps(),
			...this.characterClass?.toProps(),
			...this.feats.featInfos
				.map(info => info.toProp() ?? FeatInfo.toCoreProp(info))
				.filter(e => e !== undefined)
				.reduce((acc, prop) => ({ ...acc, [prop[0]]: prop[1] }), {}),
			...this.attributeRoot.toProps(),
			...this.equipment.toProps(),
			...this.circumstances.toProps(),
			...this.personality.toProps(),
		};
	}

	/** Throws an error meant for the user if anything is invalid. */
	static from(props: Record<string, string>): CharacterSheet {
		validateKeys(Object.keys(props));

		const race = RaceInfo.from(props);
		const upbringing = UpbringingInfo.from(props);
		const characterClass = ClassInfo.from(props);
		return new CharacterSheet({
			name: props['name'] ?? '',
			race,
			upbringing,
			characterClass,
			feats: CharacterFeats.from(props, { race, upbringing, characterClass }),
			attributeRoot: StatTree.buildRootNode(props),
			equipment: Equipment.from(props['equipment']),
			circumstances: Circumstances.from(props),
			personality: Personality.from(props),
		});
	}

	/** Throws an error meant for the user if the string, or anything about the character, is invalid. */
	static parsePropsFromShareString(shareString: string): Record<string, string> & { name: string } {
		const props = decodeProps(shareString);
		CharacterSheet.from(props); // only to validate it
		return { ...props, name: props['name'] || 'Imported Character' };
	}

	/** In the order of the sheet, no matter the order in which they were set. */
	static sortProps(props: Record<string, string>): [string, string][] {
		return Object.entries(props).toSorted(Comparing.asc(([key]) => key, Ordering.from(BY_KEY)));
	}

	static toShareString(props: Record<string, string>): string {
		const keyValuePairs = CharacterSheet.sortProps(props)
			.filter(([key, value]) => !StatType.values.some(stat => stat.name === key) || value !== '0')
			.map(([key, value]) => `${key}: ${value.replaceAll('\n', '\n\t')}`)
			.join('\n');
		return ShareString.encode(keyValuePairs);
	}
}

/** Stands for all the feats, as there is no fixed list of slots. */
const ANY_FEAT = 'feat.*';

/** Every prop that a character can have, in the order that they are shown and exported. */
const KNOWN_KEYS: string[] = [
	'name',
	...RaceInfo.propKeys,
	...UpbringingInfo.propKeys,
	...ClassInfo.propKeys,
	ANY_FEAT,
	...Object.values(StatTypeName),
	'equipment',
	...Object.values(Resource),
	...Circumstances.propKeys,
	...Personality.propKeys,
	'misc',
];

const BY_KEY = Comparing.by<string>(
	Comparing.asc(key => (KNOWN_KEYS.includes(key) ? key : ANY_FEAT), Ordering.list(KNOWN_KEYS)),
	// Only feats get here; numeric so that level 10 goes after level 2
	Comparing.asc(key => key, Ordering.text('en', { numeric: true })),
);

const validateKeys = (keys: string[]): void => {
	for (const key of keys) {
		if (!KNOWN_KEYS.includes(key) && !FeatInfo.isPropKey(key)) {
			throw new Error(`Unknown prop: ${key}`);
		}

		// Such as a `race.half` without a `race`, which would otherwise be ignored
		const parent = key.split('.').slice(0, -1).join('.');
		if (KNOWN_KEYS.includes(parent) && !keys.includes(parent)) {
			throw new Error(`Missing prop: ${parent}, needed by ${key}`);
		}
	}
};

/** Such as `race.half: Elf`. Keys cannot have a `_`, as that is what Foundry has instead of dots. */
const PROP = /^([A-Za-z0-9.]+): (.*)$/s;

/** Each prop starts on a new line. Those that start with a tab continue the value of the previous one. */
const PROP_SEPARATOR = /\n(?!\t)/;

const decodeProps = (shareString: string): Record<string, string> => {
	const props = decodeText(shareString).split(PROP_SEPARATOR).map(parseProp);
	const keys = props.map(([key]) => key);
	const repeatedKey = keys.find((key, index) => keys.indexOf(key) !== index);
	if (repeatedKey !== undefined) {
		throw new Error(`Repeated prop: ${repeatedKey}`);
	}
	return Object.fromEntries(props);
};

const decodeText = (shareString: string): string => {
	try {
		return ShareString.decode(shareString);
	} catch {
		throw new Error(NOT_A_CHARACTER);
	}
};

const parseProp = (text: string): [string, string] => {
	const match = text.match(PROP);
	if (!match) {
		throw new Error(`${NOT_A_CHARACTER}, as it has an invalid line: ${text.slice(0, 40)}`);
	}
	const [, key, value] = match;
	return [key!, value!.replaceAll('\n\t', '\n')];
};

const NOT_A_CHARACTER = 'This is not a character share string';

export const extractCustomCoreParameters = (props: Record<string, string>): Record<string, string> => {
	return Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith('core.')));
};
