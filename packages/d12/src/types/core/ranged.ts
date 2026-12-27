import { numberToOrdinal } from '@shattered-wilds/commons';
import { COVER_TYPES } from '../../generated/covers-data.js';
import { WeaponModeOption } from '../character/equipment.js';
import { CircumstanceModifier, ModifierSource } from '../stats/stat-tree.js';
import { Bonus, Distance } from '../stats/value.js';
import { PassiveCoverType } from './cover.js';

export const HEIGHT_INCREMENTS_TOOLTIP =
	'How many height increments the attacker is above the target; negative if the target is higher.';

/** How an action changes the range of a weapon. */
export interface RangeAdjustments {
	/** How many hexes are added to the base range. */
	baseRangeBonus: number;
	/** How many range increments past the base range have no penalty. */
	ignoredIncrements: number;
}

export const Ranged = {
	computeRangeIncrementModifier: ({
		weaponModeOption,
		range,
		adjustments: { baseRangeBonus, ignoredIncrements } = { baseRangeBonus: 0, ignoredIncrements: 0 },
	}: {
		weaponModeOption: WeaponModeOption;
		range: Distance;
		adjustments?: RangeAdjustments | undefined;
	}): CircumstanceModifier | null => {
		const baseRange = weaponModeOption.mode.range.value + baseRangeBonus;
		const totalIncrements = Math.floor((range.value - 1) / baseRange);
		const rangeIncrements = Math.max(0, totalIncrements - ignoredIncrements);

		if (rangeIncrements === 0) {
			return null;
		}

		return new CircumstanceModifier({
			source: ModifierSource.Circumstance,
			name: `${numberToOrdinal(rangeIncrements)} Range Increment Penalty`,
			value: Bonus.of(rangeIncrements * -3),
		});
	},

	computeCoverModifier: (cover: PassiveCoverType): CircumstanceModifier | null => {
		if (cover === PassiveCoverType.None) {
			return null;
		}
		return COVER_TYPES[cover].modifier;
	},

	/** For example, "Lesser (-3)". */
	describeCover: (cover: PassiveCoverType): string => {
		const { bonus } = COVER_TYPES[cover];
		return bonus.isNotZero ? `${cover} (${bonus.description})` : cover;
	},

	computeHeightIncrementsModifier: (heightIncrements: number): CircumstanceModifier | null => {
		if (heightIncrements === 0) {
			return null;
		}
		return new CircumstanceModifier({
			source: ModifierSource.Circumstance,
			name: `Height Increments (${heightIncrements})`,
			value: Bonus.of(heightIncrements * 3),
		});
	},
};
