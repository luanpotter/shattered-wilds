import { describe, expect, it } from 'vitest';

import { createTable } from './tables.js';

const getLines = (name: string, ...args: string[]) => createTable(name, ...args).split('\n');

describe('createTable', () => {
	it('has a header and a line for each row', () => {
		expect(getLines('Size').slice(0, 3)).toEqual(['| Size | Hex Grid Size |', '| --- | --- |', '| Fine | 1 |']);
	});

	it('describes the modifiers of each race', () => {
		const lines = getLines('Race');
		expect(lines).toContain('| Human | Neutral | Medium | Urban, Nomadic |');
		expect(lines).toContain('| Elf | +1 [[DEX]], -1 [[CON]] | Medium | Urban, Sylvan |');
	});

	it('describes the weapon types', () => {
		expect(getLines('Primary Weapon Type')).toContain('| Light Melee | [[DEX]] | T2 |');
	});

	it('shows the classes of a realm by role and flavor', () => {
		const lines = getLines('Class', 'Warrior');
		expect(lines[0]).toBe(
			'| Role / Flavor | [[Martial Warrior | Martial]] | [[Survivalist Warrior | Survivalist]] | [[Scoundrel Warrior | Scoundrel]] |',
		);
		expect(lines[2]).toBe('| [[Melee Warrior | Melee]] ([[STR]]) | [[Fighter]] | [[Berserker]] | [[Swashbuckler]] |');
	});

	it('rejects unknown tables and realms', () => {
		expect(() => createTable('Nope')).toThrow('Unknown table: Nope');
		expect(() => createTable('Class', 'Nope')).toThrow('Unknown class realm: Nope');
	});
});
