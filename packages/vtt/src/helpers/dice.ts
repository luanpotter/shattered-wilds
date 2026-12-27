import { CharacterSheet, Check, DiceRoll, DiceRoller, EntropyProvider } from '@shattered-wilds/d12';
import { ApplicationV2Instance, Foundry, FoundryRoll } from '../foundry-shim';
import { openDiceModal } from '../modals/dice-modal';
import { renderDiceMessage } from './dice-message';

export interface RollDiceRequest {
	/** The window that asks for the roll. If it is popped out, the dice popup must open in that same browser window. */
	parent: ApplicationV2Instance;
	characterSheet: CharacterSheet;
	check: Check;
	targetDC: number | undefined;
	useModal: boolean;
}

/**
 * EntropyProvider that uses Foundry's Roll to generate d12 values.
 * Returns the FoundryRoll as context for later use with .toMessage().
 */
const foundryEntropyProvider: EntropyProvider<FoundryRoll> = async (count: number) => {
	const foundryRoll = await Foundry.Roll.create(`${count}d12`);
	await foundryRoll.evaluate();

	const values: number[] = [];
	for (let i = 0; i < count; i++) {
		const result = foundryRoll.terms[0]?.results?.[i]?.result;
		if (result === undefined) {
			throw new Error(`No result at index ${i}`);
		}
		values.push(result);
	}

	return { values, context: foundryRoll };
};

export const rollDice = async ({ useModal, ...request }: RollDiceRequest): Promise<void> => {
	if (useModal) {
		return openDiceModal({ ...request, onRoll: executeEnhancedRoll });
	}

	const { characterSheet, check, targetDC } = request;
	await executeEnhancedRoll({
		characterName: characterSheet.name,
		check,
		extra: undefined,
		luck: undefined,
		targetDC,
	});
};

export const executeEnhancedRoll = async (roll: DiceRoll): Promise<number> => {
	const diceRoller = new DiceRoller(foundryEntropyProvider);
	const results = await diceRoller.roll(roll);

	const { characterName, check } = roll;
	await results.context.toMessage({
		speaker: {
			alias: `${check.name} Check [${check.modifierValue.description}] - ${characterName}`,
		},
		flavor: renderDiceMessage(roll, results),
	});

	return results.total;
};
