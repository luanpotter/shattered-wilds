import { Check, CheckNature } from './check.js';
import { StatHierarchy, StatType } from './stat-type.js';

/** Which dice can be added to a check, on top of the usual two. */
export const BonusDice = {
	/** The attributes that can be used for the Extra Die: none unless it is a skill check. */
	getExtraAttributes({ statModifier: { statType } }: Check): StatType[] {
		if (!(statType instanceof StatType) || statType.hierarchy !== StatHierarchy.Skill) {
			return [];
		}
		return StatType.attributes.filter(attribute => attribute !== statType.parent && attribute !== StatType.LCK);
	},

	/** Luck only helps with active checks, and cannot help itself. */
	canUseLuck({ nature, statModifier: { statType } }: Check): boolean {
		if (nature !== CheckNature.Active) {
			return false;
		}
		const isLuck = statType instanceof StatType && [statType, statType.parent].includes(StatType.LCK);
		return !isLuck;
	},
};
