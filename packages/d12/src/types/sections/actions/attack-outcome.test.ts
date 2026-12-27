import { describe, expect, it } from 'vitest';

import { Action, ACTIONS } from '../../core/actions.js';
import { Condition } from '../../core/conditions.js';
import { ContestedRoll } from '../../stats/dice-roller.js';
import { Resource } from '../../stats/resources.js';
import { AttackOutcomes } from './attack-outcome.js';

const DEFENSE_TOTAL = 20;

const roll = (total: number, changes: Partial<ContestedRoll> = {}): ContestedRoll => {
	return { total, critModifiers: 0, autoFail: false, ...changes };
};

/** The total of the attack is relative to the defense. */
const resolve = (action: Action, excess: number, changes?: Partial<ContestedRoll>) => {
	const attack = roll(DEFENSE_TOTAL + excess, changes);
	return AttackOutcomes.resolve(ACTIONS[action].attackEffect!, attack, roll(DEFENSE_TOTAL));
};

describe('attack outcomes', () => {
	it('must beat the defense, and only win ties with a crit', () => {
		expect(resolve(Action.Strike, 1).hit).toBe(true);
		expect(resolve(Action.Strike, 0).hit).toBe(false);
		expect(resolve(Action.Strike, 0, { critModifiers: 6 }).hit).toBe(true);
	});

	it('always miss with a pair of 1s', () => {
		const outcome = resolve(Action.Strike, 10, { critModifiers: 6, autoFail: true });
		expect(outcome).toEqual({ hit: false, shifts: 0, missingShifts: 0 });
	});

	it('deal more damage with Shifts', () => {
		expect(resolve(Action.Strike, 1).damage).toEqual({ resource: Resource.VitalityPoint, amount: 1 });
		expect(resolve(Action.Strike, 6).damage).toEqual({ resource: Resource.VitalityPoint, amount: 2 });
		expect(resolve(Action.Feint, 1)).toMatchObject({
			damage: { resource: Resource.FocusPoint, amount: 0 },
			condition: Condition.Distracted,
		});
	});

	it('Shove pushes, and can use a Shift to cause Prone', () => {
		expect(resolve(Action.Shove, 1)).toMatchObject({ push: 1, shiftCondition: undefined });
		expect(resolve(Action.Shove, 6)).toMatchObject({ push: 1, shiftCondition: Condition.Prone });
	});

	it('Disarm needs a Shift', () => {
		expect(resolve(Action.Disarm, 5)).toEqual({ hit: false, shifts: 0, missingShifts: 1 });
		expect(resolve(Action.Disarm, 6)).toMatchObject({ hit: true, disarms: true });
	});
});
