import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';

export interface Value {
	value: number;
	description: string;
}

const ValueSchema = z.object({ value: z.number() });

export class Bonus extends Schemas.classOf(ValueSchema) implements Value {
	get isZero(): boolean {
		return this.value === 0;
	}

	get isNotZero(): boolean {
		return !this.isZero;
	}

	get description(): string {
		const sign = this.value >= 0 ? '+' : '-';
		return `${sign}${Math.abs(this.value)}`;
	}

	static add(values: Bonus[]): Bonus {
		return Bonus.of(values.reduce((sum, e) => sum + e.value, 0));
	}

	static of(value: number): Bonus {
		return new Bonus({ value });
	}

	static zero(): Bonus {
		return Bonus.of(0);
	}

	static fromJSON(data: { value: number }): Bonus {
		if (data instanceof Bonus) return data;
		return Bonus.of(data.value);
	}
}

export class Distance extends Schemas.classOf(ValueSchema) implements Value {
	constructor({ value }: { value: number }) {
		super({ value: Math.max(value, 1) });
	}

	get description(): string {
		if (this.value === 1) {
			return `${this.value} Hex`;
		} else {
			return `${this.value} Hexes`;
		}
	}

	times(factor: number): Distance {
		return Distance.of(this.value * factor);
	}

	isMelee(): boolean {
		return this.value === 1;
	}

	static of(value: number): Distance {
		return new Distance({ value });
	}

	static melee(): Distance {
		return Distance.of(1);
	}
}
