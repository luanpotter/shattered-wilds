import { HtmlBasePlugin } from '@11ty/eleventy';
import * as yaml from 'js-yaml';
import markdownIt from 'markdown-it';
import markdownItAnchor from 'markdown-it-anchor';
import markdownItAttrs from 'markdown-it-attrs';
import { toTemplateEntry } from './src/_config/templateEntry.js';
import { TextProcessor } from './src/_config/TextProcessor.js';
import { wikiLinks } from './src/_config/wikiLinks.js';
import { Comparing } from '@shattered-wilds/commons';
import { LEXICON, WIKI, wikiPath } from '@shattered-wilds/d12';

export default function (eleventyConfig) {
	// NOTE: kept to allow for a different prefix in the future
	const pathPrefix = process.env.ENV === 'production' ? '' : '';

	eleventyConfig.setDataDeepMerge(true);
	eleventyConfig.addPlugin(HtmlBasePlugin, { baseHref: pathPrefix });

	const wikiPages = WIKI.map(toTemplateEntry);
	// The entries written in `docs/lexicon`
	const lexiconPages = wikiPages.filter(e => e.title in LEXICON);

	const groupPages = pages => {
		const inGroups = pages.filter(e => e.group).sort(Comparing.asc(e => e.group.name));
		return Object.groupBy(inGroups, e => e.group.name);
	};
	// Any lexicon entry can be a group, and most of them are empty
	const emptyGroups = Object.fromEntries(lexiconPages.map(({ title }) => [title, []]));
	const wikiByGroup = { ...emptyGroups, ...groupPages(wikiPages) };
	const wikiByTrait = Object.fromEntries(
		wikiByGroup['Trait'].map(({ title }) => [title, groupPages(wikiPages.filter(e => e.traits?.includes(title)))]),
	);

	const slugs = wikiPages.map(e => e.slug);
	const duplicateSlugs = slugs.filter((slug, idx) => slugs.indexOf(slug) !== idx);
	if (duplicateSlugs.length > 0) {
		throw new Error(`Duplicate slugs in wikiPages: ${duplicateSlugs.join(', ')}`);
	}
	const wiki = {
		pages: wikiPages,
		lexicon: lexiconPages,
		byGroup: wikiByGroup,
		// The entries with each trait, by group
		byTrait: wikiByTrait,
	};
	eleventyConfig.addGlobalData('wiki', wiki);

	// Pages can set links to the pages before and after them
	eleventyConfig.addGlobalData('previous', null);
	eleventyConfig.addGlobalData('next', null);

	// A page at `/rules/combat` is served from `rules/combat.html`, so that its address has no trailing slash
	eleventyConfig.addGlobalData('permalink', () => {
		return ({ lexicon, page }) => `${lexicon ? lexicon.url : page.filePathStem}.html`;
	});

	const processor = new TextProcessor(WIKI);

	// Set default layout for all pages
	eleventyConfig.addGlobalData('layout', 'main');

	eleventyConfig.addPassthroughCopy({
		'../../node_modules/simpledotcss/simple.min.css': 'simple.min.css',
	});
	eleventyConfig.addPassthroughCopy('src/bundle.css');
	eleventyConfig.addPassthroughCopy('assets', { expand: true });

	const md = markdownIt({ html: true })
		.use(markdownItAnchor)
		.use(markdownItAttrs)
		.use(wikiLinks)
		.use(md => {
			const refine = (tokens, idx) => {
				return processor.mdPreProcessor.process(tokens[idx].content);
			};
			md.renderer.rules.text = refine;
			md.renderer.rules.html_inline = refine;
			md.renderer.rules.html_block = refine;
		});

	processor.md = md;

	eleventyConfig.setLibrary('md', md);
	eleventyConfig.setLiquidOptions({
		// `_includes/docs` is a link to the root `docs`, and Liquid only follows links into the folders listed here
		root: ['src/_includes', 'src', '../../docs'],
		// Unknown variables fail the build, so optional ones have to be `null` when they are missing
		strictVariables: true,
	});
	eleventyConfig.addDataExtension('yaml', contents => yaml.load(contents));
	eleventyConfig.addLiquidFilter('wiki_path', wikiPath);
	eleventyConfig.addLiquidFilter('mdb', text => processor.processMarkdown(text, { inline: false }));
	eleventyConfig.addLiquidFilter('mdi', text => processor.processMarkdown(text, { inline: true }));
	eleventyConfig.addLiquidFilter('per_page', function (arr, size) {
		if (!Array.isArray(arr) || !size || size < 1) return [];
		const result = [];
		for (let i = 0; i < arr.length; i += size) {
			result.push(arr.slice(i, i + size));
		}
		return result;
	});

	// Register shortcodes using the processor's shortcodes field
	eleventyConfig.addShortcode('item', processor.shortcodes.item);
	eleventyConfig.addShortcode('text', processor.shortcodes.text);
	eleventyConfig.addShortcode('list', processor.shortcodes.list);
	eleventyConfig.addShortcode('list_feats_for_class', processor.shortcodes.list_feats_for_class);
	eleventyConfig.addShortcode('list_feats_for_source', processor.shortcodes.list_feats_for_source);
	eleventyConfig.addShortcode('class_table', processor.shortcodes.class_table);

	return {
		passthroughFileCopy: true,
		dir: {
			input: 'src',
			output: '_site',
			includes: '_includes',
			data: '_data',
		},
	};
}
