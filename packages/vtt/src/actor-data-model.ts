import { Foundry } from './foundry-shim.js';
import { SYSTEM_RESOURCES } from './helpers/resources.js';

const { TypeDataModel } = Foundry.foundry.abstract;
const { NumberField, SchemaField } = Foundry.foundry.data.fields;

/**
 * What Foundry itself knows about our actors, which is only what its token bars need.
 * The character is stored in the actor's flags.
 */
class ActorDataModel extends TypeDataModel {
	static defineSchema() {
		const resources = Object.keys(SYSTEM_RESOURCES).map(key => [key, createResourceField()]);
		return { resources: new SchemaField(Object.fromEntries(resources)) };
	}
}

const createResourceField = () => new SchemaField({ value: createCountField(), max: createCountField() });

const createCountField = () => new NumberField({ required: true, nullable: false, integer: true, initial: 0 });

export const registerActorDataModels = (): void => {
	Foundry.CONFIG.Actor.dataModels = { character: ActorDataModel, npc: ActorDataModel };
};
