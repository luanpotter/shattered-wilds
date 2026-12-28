import { ActorLike, Foundry, showNotification } from '../foundry-shim.js';
import { CharacterSheet, Resource } from '@shattered-wilds/d12';
import { configureDefaultTokenBars } from '../token-bars.js';
import { parseCharacterProps, sanitizeProps } from './character.js';

/** The resources by their name in the actor's `system` data, which is where token bars read them from. */
export const SYSTEM_RESOURCES = {
	hp: Resource.HeroismPoint,
	vp: Resource.VitalityPoint,
	fp: Resource.FocusPoint,
	sp: Resource.SpiritPoint,
	ap: Resource.ActionPoint,
} as const;

/** The data to create an actor for a character. */
export const createActorData = (character: CharacterSheet) => ({
	name: character.name,
	type: 'character',
	system: { resources: getSystemResourceData(character) },
	flags: { 'shattered-wilds': { props: sanitizeProps(character.toProps()) } },
});

/**
 * Saves the character in its actor, deleting the props that are undefined. Foundry then refreshes its open sheets and
 * linked tokens.
 */
export async function updateActorProps(
	actor: ActorLike,
	updatedProps: Record<string, string | undefined>,
): Promise<void> {
	if (!actor) return;

	try {
		const isDefined = (prop: [string, string | undefined]): prop is [string, string] => prop[1] !== undefined;
		const props = Object.fromEntries(Object.entries(updatedProps).filter(isDefined));
		await actor.update?.({
			// by default, Foundry merges objects, so it would keep the props that were removed
			'flags.shattered-wilds.props': Foundry._replace(sanitizeProps(props)),
			'system.resources': getSystemResourceData(CharacterSheet.from(props)),
		});
	} catch (error) {
		console.error('Failed to update actor resources:', error);
		throw error;
	}
}

/** Replaces the whole character. The player is told whether it worked. */
export async function importActorPropsFromShareString(actor: ActorLike, shareString: string): Promise<void> {
	try {
		await updateActorProps(actor, CharacterSheet.parsePropsFromShareString(shareString));
		await configureDefaultTokenBars(actor);
		showNotification('info', 'Character imported');
	} catch (err) {
		console.error('Failed to import character', err);
		showNotification('error', `Failed to import character: ${(err as Error).message}`);
	}
}

export async function syncResourcesToSystemData(actor: ActorLike, characterSheet: CharacterSheet): Promise<void> {
	try {
		const resourceData = getSystemResourceData(characterSheet);

		const currentSystemData = actor.system?.resources || {};
		let needsUpdate = false;

		for (const [key, data] of Object.entries(resourceData)) {
			const current = currentSystemData[key];
			if (!current || current.value !== data.value || current.max !== data.max) {
				needsUpdate = true;
				break;
			}
		}

		if (needsUpdate && actor.update) {
			await actor.update({
				'system.resources': resourceData,
			});
		}
	} catch (err) {
		console.warn('Failed to sync resources to system data:', err);
	}
}

/**
 * Simplified resource change function for common operations like +/- buttons
 */
export async function changeActorResource(actor: ActorLike, resource: Resource, delta: number): Promise<number> {
	if (!actor) throw new Error('Actor not found');

	// Get current props and create character sheet
	const currentProps = parseCharacterProps(actor);
	const characterSheet = CharacterSheet.from(currentProps);

	// Apply the change and get new value
	const newValue = characterSheet.updateResourceByDelta(resource, delta);

	// Update with new props
	const updatedProps = { ...currentProps, [resource]: newValue.toString() };
	await updateActorProps(actor, updatedProps);

	return newValue;
}

/**
 * Perform a long rest for the actor
 */
export async function performLongRest(actor: ActorLike): Promise<void> {
	if (!actor) throw new Error('Actor not found');

	const currentProps = parseCharacterProps(actor);
	const characterSheet = CharacterSheet.from(currentProps);
	const updatedProps = { ...currentProps };

	// Apply long rest logic
	Object.values(Resource).forEach(resource => {
		const { current, max } = characterSheet.getResource(resource);
		const updatedValue = resource === Resource.HeroismPoint ? (current < max ? current + 1 : max) : max;
		updatedProps[resource] = updatedValue.toString();
	});

	await updateActorProps(actor, updatedProps);
}

/**
 * Consume resources for an action
 */
export async function consumeActionResources(
	actor: ActorLike,
	resourceCosts: Array<{ resource: Resource; amount: number }>,
): Promise<void> {
	if (!actor) throw new Error('Actor not found');

	const currentProps = parseCharacterProps(actor);
	const characterSheet = CharacterSheet.from(currentProps);
	const updatedProps = { ...currentProps };

	// Check if all resources are available
	for (const cost of resourceCosts) {
		const { current } = characterSheet.getResource(cost.resource);
		if (current < cost.amount) {
			throw new Error(`Insufficient ${cost.resource}: has ${current}, needs ${cost.amount}`);
		}
	}

	// Apply all costs
	for (const cost of resourceCosts) {
		const newValue = characterSheet.updateResourceByDelta(cost.resource, -cost.amount);
		updatedProps[cost.resource] = newValue.toString();
	}

	await updateActorProps(actor, updatedProps);
}

function getSystemResourceData(sheet: CharacterSheet): Record<string, { value: number; max: number }> {
	const resources = Object.entries(SYSTEM_RESOURCES).map(([key, resource]) => [key, extractResource(sheet, resource)]);
	return Object.fromEntries(resources);
}

function extractResource(sheet: CharacterSheet, resource: Resource): { value: number; max: number } {
	const info = sheet.getResource(resource);
	return { value: info.current, max: info.max };
}
