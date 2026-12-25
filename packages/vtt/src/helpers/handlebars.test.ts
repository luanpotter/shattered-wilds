/// <reference types="node" />
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import Handlebars from 'handlebars';
import { describe, expect, it } from 'vitest';

import { PARTIALS, registerHelpers } from './handlebars.js';

const TEMPLATES_DIR = join(import.meta.dirname, '../../templates');

const findTemplates = (dir: string): string[] => {
	return readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.html'));
};

const readTemplate = (file: string): string => readFileSync(join(TEMPLATES_DIR, file), 'utf8');

const createHandlebars = (): typeof Handlebars => {
	const handlebars = Handlebars.create();
	registerHelpers(handlebars);
	return handlebars;
};

const findUsedPartials = (template: string): string[] => {
	const partials: string[] = [];
	const visitor = new Handlebars.Visitor();
	visitor.PartialStatement = ({ name }) => {
		partials.push('original' in name ? `${name.original}` : '(dynamic)');
	};
	visitor.accept(Handlebars.parse(template));
	return partials;
};

/** Finds what is printed without being escaped, i.e. using `{{{ }}}`. */
const findRawOutputs = (template: string): string[] => {
	const outputs: string[] = [];
	const visitor = new Handlebars.Visitor();
	visitor.MustacheStatement = ({ escaped, path }) => {
		if (!escaped) outputs.push('original' in path ? `${path.original}` : '(literal)');
	};
	visitor.accept(Handlebars.parse(template));
	return outputs;
};

describe('templates', () => {
	const knownHelpers = Object.fromEntries(Object.keys(createHandlebars().helpers).map(name => [name, true]));

	// This checks every branch without needing any data. It does not know about Foundry's own helpers on purpose, as we
	// do not want to depend on them.
	it.each(findTemplates(TEMPLATES_DIR))('%s compiles and only uses our helpers', file => {
		expect(() => Handlebars.precompile(readTemplate(file), { knownHelpers, knownHelpersOnly: true })).not.toThrow();
	});

	it.each(findTemplates(TEMPLATES_DIR))('%s only uses registered partials', file => {
		const unknown = findUsedPartials(readTemplate(file)).filter(partial => !PARTIALS.includes(partial));
		expect(unknown).toEqual([]);
	});

	it.each(findTemplates(TEMPLATES_DIR))('%s only renders HTML from rich text', file => {
		const unsafe = findRawOutputs(readTemplate(file)).filter(name => name !== 'processRichText');
		expect(unsafe).toEqual([]);
	});

	it('registers every partial that exists', () => {
		const existing = findTemplates(join(TEMPLATES_DIR, 'partials')).map(file => file.replace('.html', ''));
		expect([...PARTIALS].sort()).toEqual(existing.sort());
	});
});

describe('helpers', () => {
	const render = (template: string, data: Record<string, unknown> = {}): string => {
		return createHandlebars().compile(template)(data);
	};

	it('does not replace the helpers built into Handlebars', () => {
		const ours: string[] = [];
		registerHelpers({ registerHelper: name => ours.push(name), registerPartial: () => {} });

		const builtIn = Object.keys(Handlebars.create().helpers);
		expect(ours.filter(name => builtIn.includes(name))).toEqual([]);
	});

	it('prints text only if the condition is met', () => {
		const template = `{{checkedIf on}}|{{selectedIf on}}|{{disabledIf on}}|{{activeIf on}}|{{textIf on 'text'}}`;
		expect(render(template, { on: true })).toBe('checked|selected|disabled|active|text');
		expect(render(template, { on: false })).toBe('||||');
	});

	it('combines conditions', () => {
		const template = `{{textIf (isNot on) 'off'}}|{{textIf (isEqual type 'a') 'is a'}}`;
		expect(render(template, { on: false, type: 'a' })).toBe('off|is a');
		expect(render(template, { on: true, type: 'b' })).toBe('|');
	});
});
