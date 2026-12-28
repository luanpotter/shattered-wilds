import { describe, expect, it } from 'vitest';

import { Prose, prose } from './prose.js';

describe('prose', () => {
	it('removes the indentation of the code around it', () => {
		const text = prose`
			First paragraph.

			Second paragraph:
			* item
			  * nested item
		`;
		expect(`${text}`).toBe('First paragraph.\n\nSecond paragraph:\n* item\n  * nested item');
	});

	it('supports text that starts on the opening line', () => {
		expect(`${prose`One line.`}`).toBe('One line.');
		const text = prose`First paragraph.

			Second paragraph.`;
		expect(`${text}`).toBe('First paragraph.\n\nSecond paragraph.');
	});

	it('keeps text that is not indented', () => {
		const text = prose`First paragraph.

Second paragraph:
  * nested item`;
		expect(`${text}`).toBe('First paragraph.\n\nSecond paragraph:\n  * nested item');
	});

	it('inserts other prose as it is', () => {
		const text = prose`
			You have ${3} [[Points]]:
			${['one', 'two'].map(name => prose`* ${name}`)}

			${prose`**The end**`}.
		`;
		expect(`${text}`).toBe('You have 3 [[Points]]:\n* one\n* two\n\n**The end**.');
	});

	it('escapes the strings it inserts, but not the template', () => {
		expect(`${prose`<mark>${'<b>'}</mark> **${'*'}**`}`).toBe('<mark>&#60;b&#62;</mark> **&#42;**');
		expect(`${prose`You get ${'+3 (Light Melee), -1.'}`}`).toBe('You get +3 (Light Melee), -1.');
	});

	it('extracts the first paragraph', () => {
		const first = (text: string) => `${Prose.fromPlayer(text).firstParagraph()}`;
		expect(first('Only paragraph.')).toBe('Only paragraph.');
		expect(first('First.\n\nSecond.\n\nThird.')).toBe('First.');
		expect(first('First.\r\n\r\nSecond.')).toBe('First.');
		expect(first('First.\nSecond line.\n \nSecond.')).toBe('First.  \nSecond line.');
		expect(first('')).toBe('');
	});

	it('knows if there is more than one paragraph', () => {
		expect(Prose.fromPlayer('Only paragraph.\nSecond line.').hasMoreParagraphs()).toBe(false);
		expect(Prose.fromPlayer('First.\n\nSecond.').hasMoreParagraphs()).toBe(true);
	});
});

describe('Prose.fromPlayer', () => {
	const escape = (text: string) => `${Prose.fromPlayer(text)}`;

	it('escapes HTML, markdown, links and shortcodes', () => {
		expect(escape('<img src=x>')).toBe('&#60;img src=x&#62;');
		expect(escape('&lt;')).toBe('&#38;lt;');
		expect(escape('**a** _b_ `c`')).toBe('&#42;&#42;a&#42;&#42; &#95;b&#95; &#96;c&#96;');
		expect(escape('[a](javascript:b)')).toBe('&#91;a&#93;(javascript:b)');
		expect(escape('[[Strike]] {% text "Strike" %}')).not.toMatch(/[[\]{}]/);
	});

	it('escapes what is only special at the start of a line', () => {
		expect(escape('Kit:\n- rope\n1. torch\n    code')).toBe('Kit:  \n&#45; rope  \n&#49;. torch  \n&#32;   code');
		expect(escape('+3 to climb - or 1.5')).toBe('+3 to climb - or 1.5');
	});
});
