import { Prose, prose } from '@shattered-wilds/commons';
import { CharacterSheet, ResourceCost, RESOURCES } from '@shattered-wilds/d12';

import { ActorLike, showNotification } from '../foundry-shim.js';
import { parseCharacterProps } from './character.js';
import { postToChat } from './chat.js';
import { consumeActionResources } from './resources.js';

export interface Payment {
	costs: ResourceCost[];
	actionName: string;
}

/** Spends the points and tells everyone in the chat. Returns whether it worked; if not, the player is notified. */
export const payCosts = async (actor: ActorLike, payment: Payment): Promise<boolean> => {
	try {
		await consumeActionResources(actor, payment.costs);
		await postToChat(actor, describePayment(actor, payment));
		return true;
	} catch (error) {
		console.error('Failed to consume resources:', error);
		showNotification('error', 'Failed to consume resources');
		return false;
	}
};

const describePayment = (actor: ActorLike, { costs, actionName }: Payment): Prose => {
	const characterSheet = CharacterSheet.from(parseCharacterProps(actor));
	const lines = costs.map(({ resource, amount }) => {
		const { current, max } = characterSheet.getResource(resource);
		return prose`• ${RESOURCES[resource].fullName}: -${amount} (${current}/${max} left)`;
	});
	return prose`${[prose`**${actionName}**`, ...lines]}`;
};
