/**
 * Build-time code generation infrastructure for d12 package
 *
 * This module provides utilities to generate TypeScript source files from
 * YAML and Markdown data files at build time. This ensures:
 * - No runtime file loading needed
 * - Type-safe data access
 * - Single source of truth in human-friendly formats
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'fs';
import { join, basename, dirname } from 'path';
import * as yaml from 'js-yaml';
import { EnumFieldDescriptor, FieldDescriptor, ProseFieldGenerator } from './fields';
import { filterInstanceOf } from '@shattered-wilds/commons';

const DATA_DIR = join(import.meta.dirname, '../data');
const DOCS_LEXICON_DIR = join(import.meta.dirname, '../../../docs/lexicon');
const GENERATED_DIR = join(import.meta.dirname, '../src/generated');

/**
 * Clean and recreate the generated directory
 */
export const cleanGeneratedDir = (): void => {
	if (existsSync(GENERATED_DIR)) {
		rmSync(GENERATED_DIR, { recursive: true });
	}
	mkdirSync(GENERATED_DIR, { recursive: true });
};

interface DataTypeConfig {
	key: string;
	exportName: string;
	className: string;
	/** Module (relative to src/types) that defines the class and its enums. */
	module: string;
	fields: FieldDescriptor[];
}

/** Modules for shared imports that are not defined alongside the data type's class. */
const SHARED_MODULES: Record<string, string> = {
	Bonus: '../types/stats/value.js',
	prose: '@shattered-wilds/commons',
};

/**
 * Import from the defining modules rather than the types.js barrel, as the barrel
 * itself depends on the generated files, which would create an import cycle.
 */
const generateImports = (config: DataTypeConfig): string => {
	const names = [config.className, ...config.fields.map(f => f.import()).filter(item => item !== undefined)];
	const byModule = Object.groupBy(new Set(names), name => SHARED_MODULES[name] ?? `../types/${config.module}`);
	return Object.entries(byModule)
		.map(([module, items = []]) => `import { ${items.join(', ')} } from '${module}';`)
		.join('\n');
};

/**
 * Generic data generator for enum-keyed types
 */
export const generateDataType = (config: DataTypeConfig): void => {
	const yamlFile = `${config.key}.yaml`;
	const yamlContent = readFileSync(join(DATA_DIR, yamlFile), 'utf-8');
	const data = yaml.load(yamlContent) as Record<string, Record<string, Record<string, unknown>>>;
	const items = data[config.key];

	if (!items) {
		throw new Error(`No '${config.key}' key found in ${yamlFile}`);
	}

	const keyField = filterInstanceOf(config.fields, EnumFieldDescriptor).find(f => f.key);
	if (!keyField) {
		throw new Error(`No key enum field defined in config for ${config.key}`);
	}

	const entries = Object.values(items).map(entry => {
		const fields = config.fields
			.map(field => field.generate(entry[field.name]))
			.map(line => `\t\t${line}`)
			.join(',\n');
		const enumKey = (entry[keyField.name] as string).replace(/ /g, '');
		return `\t[${keyField.enumName}.${enumKey}]: new ${config.className}({\n${fields},\n\t})`;
	});

	const output = `// AUTO-GENERATED FILE - DO NOT EDIT
// Generated from data/${yamlFile} by scripts/generate-data.ts

${generateImports(config)}

export const ${config.exportName}: Record<${keyField.enumName}, ${config.className}> = {
${entries.join(',\n')},
};
`;

	const outputFile = `${config.key}-data.ts`;
	writeFileSync(join(GENERATED_DIR, outputFile), output);
	console.log(`Generated ${outputFile}`);
};

const generateLexiconEntry = (file: string): string => {
	const toTitle = (path: string) => JSON.stringify(basename(path, '.md').replace(/_/g, ' '));
	const folder = dirname(file);
	const content = readFileSync(join(DOCS_LEXICON_DIR, file), 'utf-8').trim();
	const fields = [
		...(folder === '.' ? [] : [`parent: ${toTitle(folder)}`]),
		ProseFieldGenerator.generate('content', content),
	];
	const lines = fields.map(field => `\t\t${field},`).join('\n');
	return `\t${toTitle(file)}: {\n${lines}\n\t}`;
};

/**
 * Generate lexicon data from Markdown files in docs/lexicon/, with subfolders named after their parent entry
 */
export const generateLexicon = (): void => {
	const files = readdirSync(DOCS_LEXICON_DIR, { encoding: 'utf-8', recursive: true }).filter(f => f.endsWith('.md'));
	if (files.length === 0) {
		throw new Error(`No markdown files found in ${DOCS_LEXICON_DIR}`);
	}

	const entries = files.map(generateLexiconEntry);

	const output = `// AUTO-GENERATED FILE - DO NOT EDIT
// Generated from docs/lexicon/**/*.md by scripts/generate-data.ts

import { Prose, prose } from '@shattered-wilds/commons';

export const LEXICON: Record<string, { parent?: string; content: Prose }> = {
${entries.join(',\n')},
};
`;

	writeFileSync(join(GENERATED_DIR, 'lexicon.ts'), output);
	console.log('Generated lexicon.ts with', files.length, 'entries');
};

/**
 * Generate the barrel export file
 */
export const generateIndex = (dataTypes: string[]): void => {
	const exports = [...dataTypes.map(t => `export * from './${t}-data.js';`), "export * from './lexicon.js';"].join(
		'\n',
	);

	const output = `// AUTO-GENERATED FILE - DO NOT EDIT
// Barrel export for all generated data

${exports}
`;

	writeFileSync(join(GENERATED_DIR, 'index.ts'), output);
	console.log('Generated index.ts');
};
