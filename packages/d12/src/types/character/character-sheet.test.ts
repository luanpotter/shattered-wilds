import { describe, expect, it } from 'vitest';

import { CharacterClass } from '../core/classes.js';
import { Feat, FEATS } from '../core/feats.js';
import { Race, Upbringing } from '../core/races.js';
import { Size } from '../core/size.js';
import { DivineSection } from '../sections/divine/divine-section.js';
import { ShareString } from '../share-string.js';
import { CharacterSheet } from './character-sheet.js';
import { Circumstances } from './circumstances.js';
import { Equipment, Item, SlotType } from './equipment.js';
import { Personality, Protean, ProteanDomain } from './personality.js';

const share = (props: Record<string, string>) => CharacterSheet.toShareString({ name: 'Test', ...props });
const shareItem = (item: unknown) => share({ equipment: JSON.stringify(item) });
const shareMode = (mode: unknown) => shareItem({ name: 'Sword', slot: 'One Hand', modes: [mode] });

const villager = CharacterSheet.from({ name: 'Villager' });
const wizard = CharacterSheet.from({ name: 'Wizard', class: CharacterClass.Wizard });

describe('CharacterSheet', () => {
	it('does not make up what was not chosen', () => {
		expect(villager).toMatchObject({ race: undefined, upbringing: undefined, characterClass: undefined });
		expect(villager.raceAndClass).toBe('Humanoid');
		expect(villager.size).toBe(Size.M);
		expect(villager.feats.featInfos).toEqual([]);
		expect(villager.getAllModifiers()).toEqual([]);
		expect(CharacterSheet.from(villager.toProps())).toEqual(villager);
	});

	it('gives the feats of an upbringing as its modifiers are chosen', () => {
		const getFeats = (props: Record<string, string>) => {
			const sheet = CharacterSheet.from({ name: 'Villager', upbringing: Upbringing.Nomadic, ...props });
			expect(CharacterSheet.from(sheet.toProps())).toEqual(sheet);
			return sheet.feats.featInfos.map(info => info.feat.key);
		};
		const feats = [Feat.SpecializedKnowledge, Feat.NomadicAlertness];
		expect(getFeats({})).toEqual(feats);
		expect(getFeats({ 'upbringing.plus': 'WIS' })).toEqual([Feat.UpbringingFavoredModifier, ...feats]);
		expect(getFeats({ 'upbringing.minus': 'INT' })).toEqual([Feat.UpbringingDisfavoredModifier, ...feats]);
	});

	it('only gives class feats to those with a class', () => {
		expect(wizard.feats.hasFeat(Feat.ClassSpecialization)).toBe(true);
		expect(villager.feats.hasFeat(Feat.ClassSpecialization)).toBe(false);
		expect(villager.fitsFeat(FEATS[Feat.KnowThyEnemy])).toBe(false);
		expect(villager.fitsFeat(FEATS[Feat.LipReading])).toBe(true);
	});

	it('only gives magic to the right classes', () => {
		const cleric = CharacterSheet.from({ name: 'Cleric', class: CharacterClass.Cleric });
		const magic = [villager, wizard, cleric].map(({ isCaster, isMystic }) => ({ isCaster, isMystic }));
		expect(magic).toEqual([
			{ isCaster: false, isMystic: false },
			{ isCaster: true, isMystic: false },
			{ isCaster: false, isMystic: true },
		]);
		expect(DivineSection.create({ characterId: 'villager', characterSheet: villager })).toBeUndefined();
	});

	it.each(['class', 'race', 'race.half', 'STR', 'FocusPoint', 'conditions', 'equipment', 'feat.1.Minor.0'])(
		'does not allow a blank %s, only a missing one',
		key => {
			expect(() => CharacterSheet.from({ name: 'Villager', race: Race.Human, [key]: '' })).toThrow(`(at ${key}`);
		},
	);

	it('keeps the parameters of core feats', () => {
		const props = { name: 'Wizard', class: CharacterClass.Wizard, 'core.SignatureSpell': 'Fireball' };
		expect(CharacterSheet.from(props).toProps()).toMatchObject(props);
	});
});

describe('character share strings', () => {
	it('names characters without a name', () => {
		const props = CharacterSheet.parsePropsFromShareString(ShareString.encode('STR: 2'));
		expect(props).toEqual({ name: 'Imported Character', STR: '2' });
	});

	it('keeps text with several lines', () => {
		const props = {
			name: 'Test',
			backstory: 'Born at sea.\n\nclass: none\n\tIndented: yes\n',
		};
		expect(CharacterSheet.parsePropsFromShareString(CharacterSheet.toShareString(props))).toEqual(props);
	});

	it('always writes the props in the order of the sheet', () => {
		const props = {
			name: 'Test',
			race: 'Elf',
			class: 'Wizard',
			'core.SignatureSpell': 'Fireball',
			'feat.2.Major.0': 'ReactiveCasting',
			'feat.10.Minor.0': 'LipReading',
			Level: '10',
			INT: '1',
			equipment: '{"name":"Torch","slot":"None"}',
			FocusPoint: '2',
			conditions: 'Prone',
			backstory: 'Born at sea.',
			misc: 'Owes 5 gold.',
		};
		const reversed = Object.fromEntries(Object.entries(props).toReversed());
		const imported = CharacterSheet.parsePropsFromShareString(CharacterSheet.toShareString(reversed));
		expect(Object.entries(imported)).toEqual(Object.entries(props));
	});

	it('allows any character in what is typed by the player', () => {
		const text = String.raw`a, b#c: "d" \, \n {e} _f.g_ 🦤`;
		const domains = [
			new ProteanDomain({ name: 'Storms, and seas', details: text }),
			new ProteanDomain({ name: 'Sailors', details: undefined }),
		];
		const personality = new Personality({
			calling: text,
			backstory: `${text}\nname: ${text}\n\t${text}`,
			protean: new Protean({ name: text, connection: text, domains }),
		});
		const equipment = new Equipment([
			new Item({ name: text, description: `${text}\n${text}`, slot: SlotType.None }),
			new Item({ name: 'Torch', slot: SlotType.None }),
		]);
		const others = [text, 'Hungry'];

		const props = CharacterSheet.parsePropsFromShareString(
			share({
				name: text,
				'feat.1.Minor.0': `${Feat.TradeSpecialization}#${text}`,
				otherCircumstances: Circumstances.serializeOthers(others)!,
				...personality.toProps(),
				...equipment.toProps(),
			}),
		);
		const sheet = CharacterSheet.from(props);
		expect(sheet.name).toBe(text);
		expect(sheet.personality).toEqual(personality);
		expect(sheet.equipment).toEqual(equipment);
		expect(sheet.circumstances.otherCircumstances).toEqual(others);
		expect(sheet.feats.getSlottedFeats()[0]!.parameter).toBe(text);
		expect(CharacterSheet.from(sheet.toProps())).toEqual(sheet);
	});

	it.each([
		['random text', 'hello!', 'This is not a character share string'],
		['a map', ShareString.encode('{"name":"Woods","map":{}}'), 'This is not a character share string'],
		['a line that is not a prop', ShareString.encode('name: Test\nBorn at sea.'), 'invalid line: Born at sea.'],
		['empty part of a list', share({ conditions: 'Prone,,Blessed' }), 'Unknown value: "" (at conditions[1].name)'],
		['unknown prop', share({ clas: 'Wizard' }), 'Unknown prop: clas'],
		['repeated prop', ShareString.encode('name: Test\nSTR: 1\nSTR: 2'), 'Repeated prop: STR'],
		['negative points', share({ STR: '-1' }), 'Expected a whole number (at STR)'],
		['blank line in a list', share({ otherCircumstances: 'Lost\n\nHungry' }), '(at otherCircumstances[1])'],
		['unknown class', share({ class: 'Wizrd' }), 'Unknown value: "Wizrd" (at class)'],
		['unknown race', share({ race: 'Orcish' }), 'Unknown value: "Orcish" (at race)'],
		['unknown half race', share({ race: 'Elf', 'race.half': 'Orcish' }), 'Unknown value: "Orcish" (at race.half)'],
		['half race without a race', share({ 'race.half': 'Orc' }), 'Missing prop: race, needed by race.half'],
		['unknown stat', share({ upbringing: 'Urban', 'upbringing.plus': 'LUK' }), '"LUK" (at upbringing.plus)'],
		['modifier without an upbringing', share({ 'upbringing.plus': 'INT' }), 'Missing prop: upbringing'],
		['text as points', share({ STR: 'two' }), 'Expected a whole number (at STR)'],
		['text as resource', share({ FocusPoint: 'all' }), 'Expected a whole number (at FocusPoint)'],
		['unknown condition', share({ conditions: 'Prone, Proned#1' }), '"Proned" (at conditions[1].name)'],
		['text as rank', share({ consequences: 'Exhaustion#x' }), 'whole number (at consequences[0].rank)'],
		['unknown feat', share({ 'feat.1.Minor.0': 'Flying' }), 'Unknown value: "Flying" (at feat.1.Minor.0)'],
		['unknown slot type', share({ 'feat.1.Tiny.0': 'LipReading' }), 'Unknown value: "Tiny" (at feat.1.Tiny.0)'],
		['invalid slot', share({ 'feat.one': 'LipReading' }), 'Invalid feat slot: feat.one'],
		['missing parameter', share({ 'feat.1.Minor.0': 'SkillSpecialization' }), '(at feat.1.Minor.0)'],
		['unknown parameter', share({ 'feat.1.Minor.0': 'SkillSpecialization#Juggling' }), 'Unknown value: "Juggling"'],
		['extra parameter', share({ 'feat.1.Minor.0': 'LipReading#Fast' }), 'has no parameter (at feat.1.Minor.0)'],
		[
			'domain without a name',
			share({ 'protean.name': 'Tharn', 'protean.domains': 'Storms\n#Only at sea' }),
			'(at protean.domains[1].name)',
		],
		['broken equipment', share({ equipment: '[{' }), 'Invalid JSON (at equipment[0])'],
		['item without a name', shareItem({ slot: 'None' }), '(at equipment[0].name)'],
		['unknown slot', shareItem({ name: 'Hat', slot: 'Head' }), 'Unknown value: "Head" (at equipment[0].slot)'],
		['unknown mode', shareMode({ __type: 'HatMode' }), '(at equipment[0].modes[0].__type)'],
		[
			'mode without a bonus',
			shareMode({ __type: 'WeaponMode', type: 'Light Melee' }),
			'(at equipment[0].modes[0].bonus)',
		],
	])('rejects %s', (_, shareString, message) => {
		expect(() => CharacterSheet.parsePropsFromShareString(shareString)).toThrow(message);
	});
});
