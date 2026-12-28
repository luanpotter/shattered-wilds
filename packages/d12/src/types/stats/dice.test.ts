import { describe, expect, it } from 'vitest';

import { PREDEFINED_CHARACTERS } from '../../predefined/index.js';
import { CheckFactory } from '../engine/check-factory.js';
import { CheckMode, CheckNature } from './check.js';
import { DiceRoll, DiceRollCommand } from './dice.js';
import { StatType } from './stat-type.js';

const factory = new CheckFactory({ characterSheet: PREDEFINED_CHARACTERS[0]! });
const stat = factory.stat({ statType: StatType.Finesse, mode: CheckMode.Static, nature: CheckNature.Active });

describe('DiceRollCommand', () => {
	it.each([
		['a stat', { check: stat, extra: { name: 'STR', value: 3 }, targetDC: 15 }],
		['a derived stat', { check: factory.initiative(), luck: { value: 2 } }],
	])('keeps a roll of %s', (_, roll: DiceRoll) => {
		const { check, ...others } = DiceRollCommand.decode(DiceRollCommand.encode(roll));
		expect({ ...others, check: roll.check }).toEqual(roll);
		expect([check.type, check.name, check.descriptor]).toEqual([
			roll.check.type,
			roll.check.name,
			roll.check.descriptor,
		]);
		expect(check.modifierValue).toEqual(roll.check.modifierValue);
		expect(check.statModifier.breakdown()).toEqual(roll.check.statModifier.breakdown());
	});

	it.each([
		['/roll 2d12', 'This is not a /d12 command'],
		['/d12 {"check":', 'Invalid JSON'],
		['/d12 {"targetDC":15}', '(at check'],
		[DiceRollCommand.encode({ check: stat }).replaceAll('Finesse', 'Fines'), 'statType)'],
	])('rejects %s', (command, message) => {
		expect(() => DiceRollCommand.decode(command)).toThrow(message);
	});
});
