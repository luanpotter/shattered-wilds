import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';
import { Check } from './check.js';

const DiceRollSchema = z.object({
	check: Schemas.instanceOf(Check),
	/** Whether to add the Extra Die, and the attribute that decides if it is valid. */
	extra: z.optional(z.object({ name: z.string(), value: z.number() })),
	/** Whether to add the Luck Die, and the value that decides if it is valid. */
	luck: z.optional(z.object({ value: z.number() })),
	targetDC: z.optional(z.number()),
});

/** Everything needed to roll a check. */
export type DiceRoll = z.output<typeof DiceRollSchema>;

/** A chat command with a roll, to copy it from the simulator into Foundry. */
export const DiceRollCommand = {
	PATTERN: /^\/d12 (.+)$/,

	encode: (roll: DiceRoll): string => `/d12 ${JSON.stringify(roll)}`,

	/** Throws an error meant for the user if the command is invalid. */
	decode(command: string): DiceRoll {
		const json = DiceRollCommand.PATTERN.exec(command.trim())?.[1];
		if (!json) {
			throw new Error('This is not a /d12 command');
		}
		return Schemas.parse(Schemas.jsonOf(DiceRollSchema), json);
	},
};
