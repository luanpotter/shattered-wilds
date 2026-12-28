import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';
import { CharacterClass, CLASS_DEFINITIONS, ClassDefinition } from '../core/classes.js';
import { FeatInfo, FEATS, FeatType } from '../core/feats.js';

const ClassPropsSchema = z.object({ class: z.optional(Schemas.enumOf(CharacterClass)) });

export class ClassInfo {
	static readonly propKeys = Object.keys(ClassPropsSchema.shape);

	characterClass: CharacterClass;

	constructor({ characterClass }: { characterClass: CharacterClass }) {
		this.characterClass = characterClass;
	}

	/** Heroes always have a class, but others might not, such as villagers. */
	static from(props: Record<string, string>): ClassInfo | undefined {
		const { class: characterClass } = Schemas.parse(ClassPropsSchema, props);
		return characterClass && new ClassInfo({ characterClass });
	}

	get definition(): ClassDefinition {
		return CLASS_DEFINITIONS[this.characterClass];
	}

	getCoreFeats(customCoreFeatParameters: Record<string, string>): FeatInfo<string | void>[] {
		const classFeats = Object.values(FEATS)
			.filter(feat => feat.fits({ classDef: this.definition }))
			.filter(feat => feat.type === FeatType.Core);

		const classDefinition = CLASS_DEFINITIONS[this.characterClass];
		const parameters = {
			'class-role': classDefinition.role,
			stat: classDefinition.primaryAttribute.name,
			...customCoreFeatParameters,
		};
		return FeatInfo.hydrateFeatDefinitions(classFeats, parameters);
	}

	toString(): string {
		return this.characterClass;
	}

	toProps(): Record<string, string> {
		return {
			class: this.characterClass,
		};
	}
}
