import { Prose, prose } from '@shattered-wilds/commons';
import { describe, expect, it } from 'vitest';

import { processRichText } from './rich-text.js';

describe('processRichText', () => {
	it('renders markdown and wiki links', () => {
		const html = processRichText(prose`**Glows** near \`2\` [[Bow & Arrows | bows]]`);
		expect(html).toContain(
			'<strong>Glows</strong> near <code>2</code> <a href="https://d12.nexus/wiki/bow-and-arrows"',
		);
	});

	it('shows text from players exactly as it was typed', () => {
		const html = processRichText(Prose.fromPlayer('<b>*a*</b> _b_ `c` [[Strike]]\nd'));
		expect(html).not.toMatch(/<(?!br>)/);
		expect(html).toContain('<br>d');
	});

	it('renders game text around text from players', () => {
		const html = processRichText(prose`Proficient with **${'<img src=x>'}**`);
		expect(html).toBe('Proficient with <strong>&#60;img src=x&#62;</strong>');
	});
});
