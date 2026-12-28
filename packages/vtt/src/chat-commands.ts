import { DiceRollCommand } from '@shattered-wilds/d12';
import { Foundry } from './foundry-shim.js';
import { executeEnhancedRoll } from './helpers/dice.js';

/** Adds `/d12`, for the rolls that are copied from the simulator. */
export const registerChatCommands = (): void => {
	Foundry.foundry.applications.sidebar.tabs.ChatLog.CHAT_COMMANDS['d12'] = {
		rgx: DiceRollCommand.PATTERN,
		isRoll: true,
		fn: async (_, [command], { speaker }) => {
			await executeEnhancedRoll(speaker.alias, DiceRollCommand.decode(command));
			return false; // the roll posts its own message
		},
	};
};
