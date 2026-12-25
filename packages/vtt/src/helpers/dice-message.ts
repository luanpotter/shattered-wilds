import { Prose, prose } from '@shattered-wilds/commons';
import { Check, DiceRoll, DieResult, RollResults } from '@shattered-wilds/d12';

import { processRichText } from './rich-text.js';

type DiceMessageResults = Omit<RollResults, 'context'>;

/** Builds the HTML of the chat message for a roll. */
export const renderDiceMessage = (roll: DiceRoll, results: DiceMessageResults): string => {
	const sections = [
		section('title', [prose`${roll.check.descriptor}`]),
		section('modifiers', describeModifiers(roll.check)),
		section('dice', describeDice(roll, results)),
		...renderOutcome(roll, results),
	];
	return `<div class="dice-message">${sections.join('')}</div>`;
};

const section = (name: string, lines: Prose[]): string => {
	return `<div class="dice-message-${name}">${processRichText(prose`${lines}`)}</div>`;
};

const describeModifiers = (check: Check): Prose[] => {
	return [
		...check.statModifier.breakdown().map(({ name, value }) => prose`• ${name}: ${value}`),
		prose`**Total Modifier: ${check.modifierValue.description}**`,
	];
};

const describeDice = ({ extra, luck }: DiceRoll, { dice, selectedDice }: DiceMessageResults): Prose[] => {
	const baseDice = dice.filter(die => die.type === 'base').map(die => die.value);
	const extraDie = dice.find(die => die.type === 'extra');
	const luckDie = dice.find(die => die.type === 'luck');

	const lines = [prose`**Base Dice:** ${baseDice.join(', ')}`];
	if (extra && extraDie) {
		lines.push(prose`**Extra Die:** ${extra.name} (${extra.value}): ${describeBonusDie(extraDie)}`);
	}
	if (luck && luckDie) {
		lines.push(prose`**Luck Die:** Fortune (${luck.value}): ${describeBonusDie(luckDie)}`);
	}
	if (extraDie || luckDie) {
		const total = selectedDice.reduce((sum, value) => sum + value, 0);
		lines.push(prose`**Selected Dice:** ${selectedDice.join(', ')} = ${total}`);
	}
	return lines;
};

const describeBonusDie = ({ value, valid }: DieResult): string => `${value} ${valid ? '✓' : '✗'}`;

const renderOutcome = ({ targetDC }: DiceRoll, results: DiceMessageResults): string[] => {
	const { autoFail, critModifiers, critShifts, success, total } = results;
	if (autoFail) {
		return [section('failure', [prose`🎲 AUTO FAIL`]), section('note', [prose`Rolled pair of 1s`])];
	}

	const sections: string[] = [];
	if (critModifiers > 0) {
		sections.push(section('crit', [prose`🎲 Crit Modifiers: +${critModifiers}`]));
	}
	sections.push(section('total', [prose`🎯 Final Total: ${total}`]));
	if (targetDC !== undefined) {
		const outcome = success ? 'success' : 'failure';
		sections.push(section(outcome, [prose`🆚 DC ${targetDC}: ${outcome.toUpperCase()}`]));
	}
	if (success && critShifts > 0) {
		sections.push(section('shifts', [prose`⚡ Shifts: ${critShifts}`]));
	}
	return sections;
};
