import { PropFormat } from '../../prop-format.js';
import { Schemas } from '../../schemas.js';
import { z } from '../../zod.js';

const TextSchema = z.optional(z.string().check(z.trim()));

const ProteanDomainSchema = z.object({
	name: z.string().check(z.minLength(1)),
	details: z.optional(z.string()),
});

export class ProteanDomain extends Schemas.classOf(ProteanDomainSchema) {}

const readDomain = (value: string): unknown => {
	const { name, detail: details } = PropFormat.detail.read(value);
	return { name, details };
};

/** One per line, such as `Storms#Only at sea`. */
const DomainsSchema = PropFormat.lines.schemaOf(z.pipe(z.transform(readDomain), Schemas.instanceOf(ProteanDomain)));

const ProteanSchema = z.object({
	name: z.string().check(z.trim()),
	connection: TextSchema,
	domains: z._default(DomainsSchema, () => []),
});

export class Protean extends Schemas.classOf(ProteanSchema) {
	static readonly propKeys = Object.keys(ProteanSchema.shape).map(key => `protean.${key}`);

	toProps(): Record<string, string> {
		const domains = this.domains.map(({ name, details }) => PropFormat.detail.write(name, details));
		const domainsProp = PropFormat.lines.write(domains);
		return {
			'protean.name': this.name,
			...(this.connection ? { 'protean.connection': this.connection } : {}),
			...(domainsProp ? { 'protean.domains': domainsProp } : {}),
		};
	}

	static fromProps(props: Record<string, string>): Protean | undefined {
		const name = props['protean.name'];
		if (!name) return undefined;

		const data = { name, connection: props['protean.connection'], domains: props['protean.domains'] };
		return Schemas.parse(Schemas.instanceOf(Protean), data, 'protean');
	}
}

const PersonalityPropsSchema = z.object({
	calling: TextSchema,
	vice: TextSchema,
	aversion: TextSchema,
	tenet: TextSchema,
	leanings: TextSchema,
	backstory: TextSchema,
});

const PersonalitySchema = z.extend(PersonalityPropsSchema, { protean: z.optional(z.instanceof(Protean)) });

export class Personality extends Schemas.classOf(PersonalitySchema) {
	static readonly propKeys = [...Object.keys(PersonalityPropsSchema.shape), ...Protean.propKeys];

	toProps(): Record<string, string> {
		return {
			...(this.calling ? { calling: this.calling } : {}),
			...(this.vice ? { vice: this.vice } : {}),
			...(this.aversion ? { aversion: this.aversion } : {}),
			...(this.tenet ? { tenet: this.tenet } : {}),
			...(this.leanings ? { leanings: this.leanings } : {}),
			...(this.protean ? this.protean.toProps() : {}),
			...(this.backstory ? { backstory: this.backstory } : {}),
		};
	}

	static from(props: Record<string, string>): Personality {
		return Schemas.parse(Schemas.instanceOf(Personality), { ...props, protean: Protean.fromProps(props) });
	}

	hasAny(): boolean {
		return !!(
			this.calling ||
			this.vice ||
			this.aversion ||
			this.tenet ||
			this.leanings ||
			this.protean ||
			this.backstory
		);
	}
}
