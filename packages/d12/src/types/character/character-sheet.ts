import { Feat, FeatDefinition, FeatInfo, FeatSlot, FeatSource, FeatStatModifier, FeatType } from '../core/feats.js';
import { Size } from '../core/size.js';
import { ShareString } from '../share-string.js';
import { Resource, RESOURCES, ResourceValue } from '../stats/resources.js';
import { InherentModifier, ModifierSource, StatNode, StatTree } from '../stats/stat-tree.js';
import { StatType } from '../stats/stat-type.js';
import { Circumstances } from './circumstances.js';
import { ClassInfo } from './class-info.js';
import { Equipment } from './equipment.js';
import { Personality } from './personality.js';
import { RaceInfo } from './race-info.js';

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

	static from(props: Record<string, string>, race: RaceInfo, characterClass: ClassInfo | undefined): CharacterFeats {
		const customCoreFeatParameters = extractCustomCoreParameters(props);
		const coreFeats = [
			...race.getCoreFeats(customCoreFeatParameters),
			...(characterClass?.getCoreFeats(customCoreFeatParameters) ?? []),
		];
		const feats = Object.entries(props)
			.filter(([key]) => key.startsWith('feat.'))
			.map(prop => FeatInfo.fromProp(prop));
		return new CharacterFeats(coreFeats, feats);
	}
}

export class CharacterSheet {
	name: string;
	race: RaceInfo;
	characterClass: ClassInfo | undefined;
	feats: CharacterFeats;
	attributeRoot: StatNode;
	circumstances: Circumstances;
	equipment: Equipment;
	personality: Personality;

	constructor({
		name,
		race,
		characterClass,
		feats,
		attributeRoot,
		equipment,
		circumstances,
		personality,
	}: {
		name: string;
		race: RaceInfo;
		characterClass: ClassInfo | undefined;
		feats: CharacterFeats;
		attributeRoot: StatNode;
		equipment: Equipment;
		circumstances: Circumstances;
		personality: Personality;
	}) {
		this.name = name;
		this.race = race;
		this.characterClass = characterClass;
		this.feats = feats;
		this.attributeRoot = attributeRoot;
		this.equipment = equipment;
		this.circumstances = circumstances;
		this.personality = personality;
	}

	get size(): Size {
		return this.race.size;
	}

	get level(): number {
		return this.getStatTree().root.points;
	}

	/** Such as `Elf Wizard`, or just `Elf` if they have no class. */
	get raceAndClass(): string {
		return [this.race, this.characterClass].filter(info => info !== undefined).join(' ');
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
		return feat.fitsCharacter(this.characterClass?.definition, this.race.primaryRace, this.race.upbringing);
	}

	applicableSource(feat: FeatDefinition<string | void>): FeatSource | undefined {
		return feat.sources.find(source =>
			FeatDefinition.doesSourceFitCharacter(
				source,
				this.characterClass?.definition,
				this.race.primaryRace,
				this.race.upbringing,
			),
		);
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
			...this.race.toProps(),
			...this.characterClass?.toProps(),
			...this.feats.featInfos
				.map(info => info.toProp())
				.filter(e => e !== undefined)
				.reduce((acc, prop) => ({ ...acc, [prop[0]]: prop[1] }), {}),
			...this.attributeRoot.toProps(),
			...this.equipment.toProps(),
			...this.circumstances.toProps(),
			...this.personality.toProps(),
		};
	}

	static from(props: Record<string, string>): CharacterSheet {
		const race = RaceInfo.from(props);
		const characterClass = ClassInfo.from(props);
		return new CharacterSheet({
			name: props['name']!,
			race,
			characterClass,
			feats: CharacterFeats.from(props, race, characterClass),
			attributeRoot: StatTree.buildRootNode(props),
			equipment: Equipment.from(props['equipment']),
			circumstances: Circumstances.from(props),
			personality: Personality.from(props),
		});
	}

	static parsePropsFromShareString(shareString: string): Record<string, string> & { name: string } {
		const props: Record<string, string> = {};
		const lines = ShareString.decode(shareString).split('\n');

		for (const line of lines) {
			const trimmedLine = line.trim();
			if (!trimmedLine) continue;

			const colonIndex = trimmedLine.indexOf(':');
			if (colonIndex === -1) continue;

			const key = trimmedLine.substring(0, colonIndex).trim();
			const value = trimmedLine.substring(colonIndex + 1).trim();

			// Skip empty values to avoid parsing issues
			if (value === '') continue;

			props[key] = value;
		}

		const fallbackName = 'Imported Character';
		return { name: fallbackName, ...props };
	}

	static toShareString(props: Record<string, string>): string {
		const keyValuePairs = Object.entries(props)
			.filter(([key, value]) => !StatType.values.some(stat => stat.name === key) || value !== '0')
			.filter(([key, value]) => !Object.keys(RESOURCES).some(resource => resource === key) || value !== '-1')
			.filter(([, value]) => value !== '')
			.map(([key, value]) => `${key}: ${value}`)
			.join('\n');
		return ShareString.encode(keyValuePairs);
	}
}

export const extractCustomCoreParameters = (props: Record<string, string>): Record<string, string> => {
	return Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith('core.')));
};
