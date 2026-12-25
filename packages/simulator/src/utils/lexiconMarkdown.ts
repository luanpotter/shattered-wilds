import { Prose } from '@shattered-wilds/commons';
import {
	ClassTable,
	createShortcodes,
	MarkdownPreProcessor,
	refTo,
	Shortcode,
	WIKI,
	WikiDatum,
	WikiMetadata,
	WikiMetadataComponent,
	wikiPath,
	WikiRef,
} from '@shattered-wilds/d12';

const LEXICON_FILE = /^docs\/lexicon\/(\w+)\.md$/;

/** Expands the shortcodes and wiki links in game text to markdown, which can include some HTML. */
export const toLexiconMarkdown = (content: Prose): string => preProcessor.process(`${content}`);

const renderLink = ({ text, slug }: WikiMetadataComponent): string => (slug ? `[${text}](${wikiPath(slug)})` : text);

/** Separates the markdown from any HTML around it, so that it is still parsed. */
const renderBlock = (markdown: string): string => `\n\n${markdown}\n\n`;

const renderMetadata = (metadata: WikiMetadata[]): string => {
	if (metadata.length === 0) return '';
	const tags = metadata.map(({ metadataClass, key, value }) => {
		return `<span class="${metadataClass}">${renderLink(key)}${value ? `: ${renderLink(value)}` : ''}</span>`;
	});
	return `<span class="item-metadata">${tags.join('')}</span> `;
};

const renderItem = (entry: WikiDatum, metadata: WikiMetadata[]): string => {
	const link = renderLink({ text: entry.title, slug: entry.slug });
	const summary = `${entry.content.firstParagraph()}`.replace(/\n/g, ' ');
	return `**${link}**: ${renderMetadata(metadata)}${summary}`;
};

const renderClassTable = ({ flavors, rows }: ClassTable): string => {
	const toRow = (cells: string[]) => `| ${cells.join(' | ')} |`;
	const lines = [
		toRow(['Role / Flavor', ...flavors.map(renderLink)]),
		toRow(['---', ...flavors.map(() => '---')]),
		...rows.map(({ role, primaryAttribute, cells }) => {
			const title = `${renderLink(role)} (${renderLink(primaryAttribute)})`;
			return toRow([title, ...cells.map(classes => classes.map(renderLink).join(', '))]);
		}),
	];
	return renderBlock(lines.join('\n'));
};

const renderStatTree = ({ name, slug }: WikiRef, depth = 0): string => {
	const children = WIKI.filter(e => e.kind === 'stat').find(e => e.slug === slug)?.children ?? [];
	const line = `${'  '.repeat(depth)}* ${renderLink({ text: name, slug })}`;
	return [line, ...children.map(child => renderStatTree(child, depth + 1))].join('\n');
};

const include = (path: string): string => {
	if (path === 'stat-tree.html') return renderBlock(renderStatTree(refTo('Level')));

	const name = path.match(LEXICON_FILE)?.[1];
	if (!name) throw new Error(`Unknown include: ${path}`);
	return shortcodes.text(name.replaceAll('_', ' '));
};

const shortcodes = {
	...createShortcodes(WIKI, {
		item: renderItem,
		text: entry => renderBlock(toLexiconMarkdown(entry.content)),
		list: items => renderBlock(items.map(item => `* ${item}`).join('\n')),
		classTable: renderClassTable,
	}),
	include,
};

const preProcessor = new MarkdownPreProcessor({
	renderer: (tagName, ...args) => {
		const shortcode = (shortcodes as Record<string, Shortcode>)[tagName];
		try {
			return shortcode?.(...args) ?? null;
		} catch (error) {
			// Show the shortcode as it was written, instead of breaking the whole page
			console.error(`Failed to render shortcode: ${tagName}`, error);
			return null;
		}
	},
});
