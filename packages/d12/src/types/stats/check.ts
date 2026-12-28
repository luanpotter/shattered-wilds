import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';
import { CircumstanceModifier, StatModifier } from './stat-tree.js';
import { StatType } from './stat-type.js';
import { Bonus } from './value.js';

export enum CheckMode {
	Static = 'Static',
	Contested = 'Contested',
}

export enum CheckNature {
	Active = 'Active',
	Resisted = 'Resisted',
}

export type CheckType = `${CheckMode}-${CheckNature}`;

export const CHECK_TYPES = Object.values(CheckMode).flatMap(mode =>
	Object.values(CheckNature).map((nature): CheckType => `${mode}-${nature}`),
);

const CheckSchema = z.object({
	mode: Schemas.enumOf(CheckMode),
	nature: Schemas.enumOf(CheckNature),
	descriptor: z.string(),
	statModifier: Schemas.instanceOf(StatModifier),
});

export class Check extends Schemas.classOf(CheckSchema) {
	get type(): CheckType {
		return `${this.mode}-${this.nature}`;
	}

	/** Whether it is compared to a number; if not, its result is what the opponent has to beat. */
	get hasTargetDC(): boolean {
		return !(this.mode === CheckMode.Contested && this.nature === CheckNature.Resisted);
	}

	get modifierValue(): Bonus {
		return this.statModifier.value;
	}

	get name(): string {
		if (this.statModifier.statType instanceof StatType) {
			return this.statModifier.statType.name;
		}
		return this.statModifier.statType;
	}

	// NOTE: we typically try to build the check with all the parameters it needs at once,
	// but these withX methods are used for "last mile" adjustments (e.g., on the Dice Roll dialog itself)
	withAdditionalCM(cm: CircumstanceModifier): Check {
		return this.copyWith({ statModifier: this.statModifier.withAdditionalCM(cm) });
	}

	withType(type: CheckType): Check {
		const [mode, nature] = type.split('-') as [CheckMode, CheckNature];
		return this.copyWith({ mode, nature });
	}
}
