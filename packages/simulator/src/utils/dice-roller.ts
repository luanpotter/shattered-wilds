import { Check, ContestedRoll, DiceRoller, EntropyProvider } from '@shattered-wilds/d12';

const entropyProvider: EntropyProvider<void> = async (count: number) => ({
	values: Array.from({ length: count }, () => Math.floor(Math.random() * 12) + 1),
	context: undefined,
});

export const diceRoller = new DiceRoller(entropyProvider);

/** Rolls a check without any bonus dice, for when the full modal is not needed. */
export const rollCheck = (check: Check, characterName: string): Promise<ContestedRoll> => {
	return diceRoller.roll({ characterName, check, targetDC: undefined, extra: undefined, luck: undefined });
};
