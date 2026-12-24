import htmlPlugin from '@html-eslint/eslint-plugin';
import htmlParser from '@html-eslint/parser';

// The Handlebars templates must not go through a formatter like prettier: it treats Handlebars as plain text, so it
// joins separate blocks into one line, and re-wrapping tags can break how Foundry renders them.
// For the same reason, do not enable rules here that move tags or attributes to other lines.
//
// Run this with `bun --config=/dev/null`, or it also loads the rules from the root bunfig.toml, which do not work here.
export default [
	{
		files: ['templates/**/*.html'],
		languageOptions: {
			parser: htmlParser,
			parserOptions: { templateEngineSyntax: htmlParser.TEMPLATE_ENGINE_SYNTAX.HANDLEBAR },
		},
		plugins: { '@html-eslint': htmlPlugin },
		rules: {
			// whitespace
			'@html-eslint/indent': ['error', 'tab'],
			'@html-eslint/no-multiple-empty-lines': 'error',
			'@html-eslint/no-trailing-spaces': 'error',

			// broken or outdated HTML
			'@html-eslint/no-duplicate-attrs': 'error',
			'@html-eslint/no-duplicate-class': 'error',
			'@html-eslint/no-duplicate-id': 'error',
			'@html-eslint/no-nested-interactive': 'error',
			'@html-eslint/no-obsolete-tags': 'error',
			'@html-eslint/require-closing-tags': ['error', { selfClosing: 'always' }],
			'@html-eslint/require-li-container': 'error',

			// a button without a type submits the form that it is in
			'@html-eslint/require-button-type': 'error',

			// links and accessibility
			'@html-eslint/no-invalid-role': 'error',
			'@html-eslint/no-positive-tabindex': 'error',
			'@html-eslint/no-target-blank': 'error',
			'@html-eslint/require-img-alt': 'error',
		},
	},
];
