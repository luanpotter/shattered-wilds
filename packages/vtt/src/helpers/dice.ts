import { Check, DiceRoll, DiceRoller, EntropyProvider } from '@shattered-wilds/d12';
import { Foundry, FoundryRoll } from '../foundry-shim';
import { DiceRollModal } from '../modals/dice-modal';
import { renderDiceMessage } from './dice-message';

export interface RollDiceRequest {
	actorId: string;
	characterName: string;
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

export const rollDice = async (request: RollDiceRequest): Promise<void> => {
	if (request.useModal) {
		await DiceRollModal.open({
			actorId: request.actorId,
			targetDC: request.targetDC,
			check: request.check,
		});
	} else {
		const rollRequest: DiceRoll = {
			characterName: request.characterName,
			check: request.check,
			extra: undefined,
			luck: undefined,
			targetDC: request.targetDC,
		};

		await executeEnhancedRoll(rollRequest);
	}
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
