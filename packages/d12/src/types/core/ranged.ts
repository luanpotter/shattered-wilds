import { numberToOrdinal } from '@shattered-wilds/commons';
import { COVER_TYPES } from '../../generated/covers-data.js';
import { WeaponModeOption } from '../character/equipment.js';
import { CircumstanceModifier, ModifierSource } from '../stats/stat-tree.js';
import { Bonus, Distance } from '../stats/value.js';
import { PassiveCoverType } from './cover.js';

export const HEIGHT_INCREMENTS_TOOLTIP =
	'How many height increments the attacker is above the target; negative if the target is higher.';

export const Ranged = {
	computeRangeIncrementModifier: ({
		weaponModeOption,
		range,
		ignoredIncrements = 0,
	}: {
		weaponModeOption: WeaponModeOption;
		range: Distance;
		ignoredIncrements?: number;
	}): CircumstanceModifier | null => {
		const weaponRange = weaponModeOption.mode.range;
		const totalIncrements = Math.floor((range.value - 1) / weaponRange.value);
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
