import { Prose } from '@shattered-wilds/commons';

import { Handlebars } from '../foundry-shim.js';
import { processRichText } from './rich-text.js';

export const PARTIALS = [
	'action-row',
	'sections/stats-section',
	'sections/circumstances-section',
	'sections/feats-section',
	'sections/equipment-section',
	'sections/actions-section',
	'sections/arcane-section',
	'sections/divine-section',
	'sections/personality-section',
	'sections/misc-section',
	'sections/debug-section',
];

export const registerHelpers = (handlebars: Handlebars): void => {
	// Helpers are global, so the names must not clash with Foundry's own helpers or with the data of other templates.
	handlebars.registerHelper('processRichText', (input: unknown) => {
		if (!(input instanceof Prose)) {
			throw new Error(`Only Prose can be rendered as rich text: ${input}`);
		}
		return processRichText(input);
	});
	handlebars.registerHelper('isEqual', (a: unknown, b: unknown) => a === b);
	handlebars.registerHelper('isNot', (condition: unknown) => !condition);

	// These are for toggling text within a tag, since using blocks like `{{#if}}` there breaks most linters.
	handlebars.registerHelper('checkedIf', (condition: unknown) => (condition ? 'checked' : ''));
	handlebars.registerHelper('selectedIf', (condition: unknown) => (condition ? 'selected' : ''));
	handlebars.registerHelper('disabledIf', (condition: unknown) => (condition ? 'disabled' : ''));
	handlebars.registerHelper('activeIf', (condition: unknown) => (condition ? 'active' : ''));
	handlebars.registerHelper('textIf', (condition: unknown, text: unknown) => (condition ? text : ''));
};

export const registerPartials = async (handlebars: Handlebars): Promise<void> => {
	for (const partial of PARTIALS) {
		try {
			const response = await fetch(`systems/shattered-wilds/templates/partials/${partial}.html`);
			if (response.ok) {
				const template = await response.text();
				handlebars.registerPartial(partial, template);
				console.log(`Registered ${partial} partial`);
			} else {
				console.error(`Failed to fetch ${partial} partial:`, response.status);
			}
		} catch (err) {
			console.error(`Failed to register ${partial} partial:`, err);
		}
	}
};
