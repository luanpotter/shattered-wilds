/**
 * Data generation definitions for d12 package
 * Add new data types here by calling generateDataType with the appropriate config.
 */

import { Fields } from './fields.js';
import { cleanGeneratedDir, generateDataType, generateIndex, generateLexicon } from './generator.js';

const { str, prose, bonus, bool, enumField } = Fields;

const conditions = {
	key: 'conditions',
	exportName: 'CONDITIONS',
	className: 'ConditionDefinition',
	module: 'core/conditions.js',
	fields: [enumField('name', 'Condition', { key: true }), bool('ranked'), prose('description')],
};

const covers = {
	key: 'covers',
	exportName: 'COVER_TYPES',
	className: 'PassiveCoverDefinition',
	module: 'core/cover.js',
	fields: [enumField('type', 'PassiveCoverType', { key: true }), str('examples'), bonus('bonus')],
};

const upbringings = {
	key: 'upbringings',
	exportName: 'UPBRINGING_DEFINITIONS',
	className: 'UpbringingDefinition',
	module: 'core/races.js',
	fields: [enumField('name', 'Upbringing', { key: true }), prose('description')],
};

const types = [
	conditions, //
	covers, //
	upbringings, //
];

const main = () => {
	console.log('Generating data files...');
	cleanGeneratedDir();
	generateLexicon();
	for (const type of types) {
		generateDataType(type);
	}
	generateIndex(types.map(t => t.key));
	console.log('Done!');
};

main();
