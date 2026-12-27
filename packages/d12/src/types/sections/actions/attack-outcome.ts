import { AttackEffect } from '../../core/actions.js';
import { Condition } from '../../core/conditions.js';
import { beatsTarget, calculateShifts, ContestedRoll } from '../../stats/dice-roller.js';
import { Resource } from '../../stats/resources.js';

/** What happens to the target of an attack; it has no effects if it misses. */
export interface AttackOutcome {
	hit: boolean;
	shifts: number;
	/** How many more Shifts it needs to hit, if it beats the defense but that is not enough. */
	missingShifts: number;
	damage?: { resource: Resource; amount: number } | undefined;
	condition?: Condition | undefined;
	/** The attacker can choose to use a Shift to also cause it. */
	shiftCondition?: Condition | undefined;
	/** In hexes, away from the attacker. */
	push?: number | undefined;
	disarms?: boolean | undefined;
}

export const AttackOutcomes = {
	resolve: (effect: AttackEffect, attack: ContestedRoll, defense: ContestedRoll): AttackOutcome => {
		if (!beatsTarget(attack, defense.total)) {
			return { hit: false, shifts: 0, missingShifts: 0 };
		}

		const { damage, condition, requiredShifts = 0, shiftCondition, push, disarms } = effect;
		const shifts = calculateShifts(attack.total - defense.total);
		if (shifts < requiredShifts) {
			return { hit: false, shifts, missingShifts: requiredShifts - shifts };
		}

		return {
			hit: true,
			shifts,
			missingShifts: 0,
			damage: damage && { resource: damage.resource, amount: damage.base + shifts },
			condition,
			shiftCondition: shifts > 0 ? shiftCondition : undefined,
			push,
			disarms,
		};
	},
};
