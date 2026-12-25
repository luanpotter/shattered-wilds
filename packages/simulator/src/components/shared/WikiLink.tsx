import { WIKI, wikiPath } from '@shattered-wilds/d12';
import React from 'react';

import { useModals } from '../../hooks/useModals';
import { semanticClick } from '../../utils';

interface WikiLinkProps {
	slug: string;
	title: React.ReactNode;
	overrideStyle?: boolean;
}

/** Opens a lexicon entry as a modal. */
export const WikiLink: React.FC<WikiLinkProps> = ({ slug, title, overrideStyle = false }) => {
	const { openLexiconModal } = useModals();
	const entry = WIKI.find(e => e.slug === slug);
	const style = overrideStyle ? { color: 'inherit', cursor: 'pointer' } : { cursor: 'pointer' };
	if (!entry) {
		console.error(`WikiLink entry not found for slug: ${slug}`);
		return (
			<a style={style} href={wikiPath(slug)}>
				{title}
			</a>
		);
	}
	const handleClick = (e: React.SyntheticEvent) => {
		// Links can be inside clickable cards
		e.stopPropagation();
		openLexiconModal({ entry });
	};
	return (
		<a style={style} {...semanticClick('button', handleClick)}>
			{title}
		</a>
	);
};
