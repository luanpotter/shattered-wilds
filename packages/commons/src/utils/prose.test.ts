import { describe, expect, it } from 'vitest';

import { prose } from './prose.js';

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

	it('inserts values as they are', () => {
		const list = '* one\n\t* two';
		const text = prose`
			You have ${3} [[Points]]:
			${list}

			${prose`**The end**`}.
		`;
		expect(`${text}`).toBe('You have 3 [[Points]]:\n* one\n\t* two\n\n**The end**.');
	});

	it('extracts the first paragraph', () => {
		const first = (text: string) => `${prose`${text}`.firstParagraph()}`;
		expect(first('Only paragraph.')).toBe('Only paragraph.');
		expect(first('First.\n\nSecond.\n\nThird.')).toBe('First.');
		expect(first('First.\r\n\r\nSecond.')).toBe('First.');
		expect(first('First.\nSecond line.\n \nSecond.')).toBe('First.\nSecond line.');
		expect(first('')).toBe('');
	});
});
