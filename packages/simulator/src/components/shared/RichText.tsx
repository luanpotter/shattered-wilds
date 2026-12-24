import { Prose } from '@shattered-wilds/commons';
import { METADATA_CLASSES, MetadataClass } from '@shattered-wilds/d12';
import React from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';

import { toLexiconMarkdown } from '../../utils/lexiconMarkdown';

import { WikiLink } from './WikiLink';

const WIKI_PATH = '/wiki/';

// The text can include user-input, such as feat parameters, so only known HTML is allowed
const SCHEMA: typeof defaultSchema = {
	...defaultSchema,
	tagNames: [...(defaultSchema.tagNames ?? []), 'mark'],
	attributes: {
		...defaultSchema.attributes,
		span: [['className', 'item-metadata', ...Object.values(MetadataClass)]],
	},
};

interface RichTextProps {
	children: Prose;
	/** Whether wiki links open as a modal or as a page. */
	wikiLinks?: 'modal' | 'page';
}

/** Renders game text, including markdown, wiki links, lexicon shortcodes and basic HTML. */
export const RichText: React.FC<RichTextProps> = ({ children, wikiLinks = 'modal' }) => {
	return (
		<ReactMarkdown
			remarkPlugins={[remarkGfm]}
			rehypePlugins={[rehypeRaw, [rehypeSanitize, SCHEMA]]}
			components={{
				p: ({ children }) => <p style={{ margin: 0 }}>{children}</p>,
				a: ({ href, children }) => {
					if (wikiLinks === 'modal' && href?.startsWith(WIKI_PATH)) {
						return <WikiLink slug={href.slice(WIKI_PATH.length)} title={children} />;
					}
					return <a href={href}>{children}</a>;
				},
				span: ({ className, children }) => {
					const color = METADATA_CLASSES[className as MetadataClass]?.color;
					return (
						<span className={className} style={{ color }}>
							{children}
						</span>
					);
				},
			}}
		>
			{toLexiconMarkdown(children)}
		</ReactMarkdown>
	);
};
