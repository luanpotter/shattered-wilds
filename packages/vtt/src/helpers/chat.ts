import { Prose } from '@shattered-wilds/commons';

import { ActorLike, Foundry, showNotification } from '../foundry-shim.js';
import { processRichText } from './rich-text.js';

/**
 * Tells the table what a character did, for things that matter to the others too. It is only sent after the fact, so if it
 * fails that is reported here, instead of making it look like the action itself failed.
 */
export const postToChat = async (actor: ActorLike, message: Prose): Promise<void> => {
	try {
		await Foundry.ChatMessage.create(
			{ speaker: { alias: actor.name }, content: processRichText(message) },
			// Foundry only does this by itself for rolls; otherwise the secret actions of a GM would be shown to everyone
			{ messageMode: Foundry.game.settings.get('core', 'messageMode') },
		);
	} catch (error) {
		console.error('Failed to post to the chat:', error);
		showNotification('error', 'Failed to post to the chat');
	}
};
