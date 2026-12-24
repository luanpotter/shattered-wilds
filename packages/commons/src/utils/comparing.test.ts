import { describe, expect, it } from 'vitest';

import { Comparator, Comparing } from './comparing.js';

type Item = { name: string; score: number | null; nickname: string | null };

const ana: Item = { name: 'Ana', score: 2, nickname: 'b' };
const bob: Item = { name: 'Bob', score: null, nickname: 'C' };
const cid: Item = { name: 'Cid', score: 7, nickname: null };
const dan: Item = { name: 'Dan', score: 2, nickname: 'a' };
const items = [bob, dan, cid, ana];

const byLength = Comparing.order<string>((a, b) => a.length - b.length);

describe('Comparing', () => {
	it('compares the items themselves', () => {
		expect([10, 1, 2].toSorted(Comparing.asc())).toEqual([1, 2, 10]);
		expect([10, 1, 2].toSorted(Comparing.desc())).toEqual([10, 2, 1]);
		expect([true, false].toSorted(Comparing.asc())).toEqual([false, true]);
	});

	it('compares dates by time', () => {
		const older = new Date('2025-01-01');
		const newer = new Date('2026-01-01');
		expect([newer, older].toSorted(Comparing.asc())).toEqual([older, newer]);
		expect(Comparing.asc<Date>()(older, new Date(older))).toBe(0);
	});

	it('compares a selected value', () => {
		expect(items.toSorted(Comparing.asc(item => item.name))).toEqual([ana, bob, cid, dan]);
		expect(items.toSorted(Comparing.desc(item => item.name))).toEqual([dan, cid, bob, ana]);
	});

	it('uses the next comparator on ties', () => {
		const comparator: Comparator<Item> = Comparing.by(
			Comparing.desc(item => item.score, Comparing.nullsLast()),
			Comparing.asc(item => item.name),
		);
		expect(items.toSorted(comparator)).toEqual([cid, ana, dan, bob]);
	});

	it('keeps the order without comparators', () => {
		expect(items.toSorted(Comparing.by())).toEqual(items);
	});

	it('compares text regardless of case', () => {
		const words = ['b', 'C', 'é', 'f', 'a'];
		expect(words.toSorted(Comparing.asc())).toEqual(['C', 'a', 'b', 'f', 'é']);
		expect(words.toSorted(Comparing.asc(word => word, Comparing.text))).toEqual(['a', 'b', 'C', 'é', 'f']);
		expect(words.toSorted(Comparing.desc(word => word, Comparing.text))).toEqual(['f', 'é', 'C', 'b', 'a']);
	});

	it('compares by a custom order', () => {
		const words = ['ccc', 'a', 'bb'];
		expect(words.toSorted(Comparing.asc(word => word, byLength))).toEqual(['a', 'bb', 'ccc']);
		expect(words.toSorted(Comparing.desc(word => word, byLength))).toEqual(['ccc', 'bb', 'a']);
	});

	it('places missing values regardless of the direction', () => {
		const { asc, desc, nullsFirst, nullsLast } = Comparing;
		expect(items.toSorted(asc(item => item.score, nullsLast()))).toEqual([dan, ana, cid, bob]);
		expect(items.toSorted(desc(item => item.score, nullsLast()))).toEqual([cid, dan, ana, bob]);
		expect(items.toSorted(asc(item => item.score, nullsFirst()))).toEqual([bob, dan, ana, cid]);
		expect(items.toSorted(desc(item => item.score, nullsFirst()))).toEqual([bob, cid, dan, ana]);
	});

	it('combines missing values with another order', () => {
		const order = Comparing.nullsLast(Comparing.text);
		expect(items.toSorted(Comparing.asc(item => item.nickname, order))).toEqual([dan, ana, bob, cid]);
		expect(items.toSorted(Comparing.desc(item => item.nickname, order))).toEqual([bob, ana, dan, cid]);
	});
});
