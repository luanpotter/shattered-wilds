import { createShortcodes, MarkdownPreProcessor, wikiPath } from '@shattered-wilds/d12';
import { readFileSync } from 'node:fs';
import { renderClassTable } from './classTable.js';

const STAT_TREE = new URL('../_includes/stat-tree.html', import.meta.url);

export class TextProcessor {
	constructor(wiki) {
		this.shortcodes = createShortcodes(wiki, {
			item: this.renderItem,
			text: entry => this.processMarkdown(entry.content, { inline: false }),
			list: items => `<ul>${items.map(item => `<li>${item}</li>`).join('')}</ul>`,
			classTable: renderClassTable,
			statTree: () => this.mdPreProcessor.process(readFileSync(STAT_TREE, 'utf8')),
			markdown: text => this.processMarkdown(text, { inline: false }),
		});

		this.mdPreProcessor = new MarkdownPreProcessor({ shortcodes: this.shortcodes });
	}

	renderItem = (entry, metadata) => {
		const descFirstParagraph = entry.content.firstParagraph();
		const markdown = this.processMarkdown(descFirstParagraph, { inline: true });
		return `<strong><a href="${entry.url}">${entry.title}</a></strong>: ${this.renderMetadata(metadata)}${markdown}`;
	};

	renderMetadata = metadata => {
		if (metadata.length === 0) {
			return '';
		}
		const renderComponent = c => (c.slug ? `<a href="${wikiPath(c.slug)}">${c.text}</a>` : c.text);
		const tags = metadata.map(tag => {
			const value = tag.value ? `: ${renderComponent(tag.value)}` : '';
			return `<span class="${tag.metadataClass}">${renderComponent(tag.key)}${value}</span>`;
		});
		return `<span class="item-metadata">${tags.join(' ')}</span> `;
	};

	processMarkdown = (value, { inline } = { inline: true }) => {
		if (value === undefined) {
			return undefined;
		}
		const render = inline ? 'renderInline' : 'render';
		return this.md[render](`${value}`);
	};
}
