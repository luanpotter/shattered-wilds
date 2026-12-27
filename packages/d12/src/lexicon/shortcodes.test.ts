import { Comparing } from 'comparrot';
import { describe, expect, it } from 'vitest';

import { ActionType, SIZES } from '../types/types.js';
import { MarkdownPreProcessor } from './MarkdownPreProcessor.js';
import { createShortcodes, Shortcode } from './shortcodes.js';
import { WIKI } from './wiki.js';

const shortcodes: Record<string, Shortcode> = createShortcodes(WIKI, {
	item: (entry, metadata) => `${entry.slug}(${metadata.map(tag => tag.key.text).join()})`,
	text: entry => `text of ${entry.slug}`,
	list: items => items.join('\n'),
	statTree: () => 'stat tree',
	markdown: text => text,
	classTable: ({ flavors, rows }) => {
		const header = flavors.map(flavor => flavor.slug).join();
		const toLine = ({ role, primaryAttribute, cells }: (typeof rows)[number]) => {
			return `${role.slug} ${primaryAttribute.slug}: ${cells.map(cell => cell.map(c => c.slug).join('+')).join()}`;
		};
		return [header, ...rows.map(toLine)].join('\n');
	},
});

const run = (name: string, ...args: string[]) => shortcodes[name]!(...args);

describe('shortcodes', () => {
	it('hides the excluded tags of an item', () => {
		expect(run('item', 'Melee Warrior')).toBe('melee-warrior(Realm,Primary Attribute)');
		expect(run('item', 'Melee Warrior', 'Realm, Primary Attribute')).toBe('melee-warrior()');
	});

	it('sorts and filters lists', () => {
		const slugs = run('list', 'Cover', 'order').replace(/\([^)]*\)/g, '');
		const expected = WIKI.filter(e => e.kind === 'cover').sort(Comparing.asc(e => e.order));
		expect(slugs).toBe(expected.map(e => e.slug).join('\n'));

		const attacks = WIKI.filter(e => e.kind === 'action').filter(e => e.type === ActionType.Attack);
		expect(run('list', 'Action', 'title', 'type', 'Attack').split('\n')).toHaveLength(attacks.length);
	});

	it('hides the tags that a list is filtered by', () => {
		expect(run('item', 'Strike')).toContain('Type');
		expect(run('list', 'Action', 'title', 'type', 'Attack')).not.toContain('Type');
		expect(run('list_feats_for_source', 'General', 'type', 'Major')).not.toContain('Type');

		expect(run('item', 'Polearm')).toBe('polearm(Equipment)');
		expect(run('list', 'Trait', 'title', 'target', 'Equipment')).toContain('polearm()');
	});

	it('lists the feats for a source', () => {
		const feats = run('list_feats_for_source', 'General', 'type', 'Major');
		expect(feats).not.toBe('');
		expect(feats).not.toContain('Source');
	});

	it('builds the class table', () => {
		expect(run('class_table', 'Warrior').split('\n').slice(0, 2)).toEqual([
			'martial-warrior,survivalist-warrior,scoundrel-warrior',
			'melee-warrior str: fighter,berserker,swashbuckler',
		]);
	});

	it('rejects unknown entries and realms', () => {
		expect(() => run('item', 'Nope')).toThrow('Missing lexicon entry: Nope');
		expect(() => run('class_table', 'Nope')).toThrow('Unknown class realm: Nope');
		expect(() => run('list_feats_for_class', 'Strike')).toThrow('Not a class: Strike');
	});

	it('takes names with spaces, not underscores', () => {
		expect(run('text', 'Melee Warrior')).toBe(run('text', 'melee-warrior'));
		expect(() => run('text', 'Melee_Warrior')).toThrow('Invalid entry name: Melee_Warrior');
	});

	it('rejects unknown fields', () => {
		expect(() => run('list', 'Action', 'nope')).toThrow('Unknown field nope');
		expect(() => run('list', 'Action', 'title', 'nope', 'Attack')).toThrow('Unknown field nope');
		expect(() => run('list', 'Action', 'traits')).toThrow('Cannot sort by traits');
	});

	it('rejects empty lists', () => {
		expect(() => run('list', 'Nope', 'title')).toThrow('Empty list: Nope');
		expect(() => run('list', 'Action', 'title', 'type', 'Nope')).toThrow('Empty list: Action type Nope');
		expect(() => run('list_feats_for_source', 'Nope')).toThrow('Empty list: Feats for source Nope');
	});

	it('includes other entries and the stat tree', () => {
		expect(run('include', 'docs/lexicon/Arcane_Schools.md')).toBe('text of arcane-schools');
		expect(run('include', 'stat-tree.html')).toBe('stat tree');
		expect(() => run('include', 'nope.html')).toThrow('Unknown include: nope.html');
	});

	// The simulator only expands them when a page is opened, so this is what fails its build
	it('expands every shortcode in the lexicon', () => {
		const processor = new MarkdownPreProcessor({ shortcodes });
		WIKI.forEach(e => expect(() => processor.process(`${e.content}`), e.title).not.toThrow());
	});

	it('lists every size in the table', () => {
		const lines = run('size_table').split('\n');
		expect(lines).toHaveLength(2 + Object.keys(SIZES).length);
		expect(lines.at(-1)).toBe('| Colossal | 7 |');
	});
});
