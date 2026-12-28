import { Prose } from '@shattered-wilds/commons';
import React, { useState } from 'react';

import { semanticClick } from '../../utils';

import { RichText } from './RichText';

/** Shows the first paragraph, with a link to show the others if there are any. */
export const ExpandableText: React.FC<{ children: Prose }> = ({ children }) => {
	const [isExpanded, setIsExpanded] = useState(false);

	const summary = children.firstParagraph();
	const hasMore = `${summary}` !== `${children}`;

	return (
		<>
			<RichText>{isExpanded ? children : summary}</RichText>
			{hasMore && (
				<a
					{...semanticClick('button', () => setIsExpanded(!isExpanded))}
					aria-expanded={isExpanded}
					style={{ cursor: 'pointer', fontSize: '0.9em' }}
				>
					{isExpanded ? 'Show less' : 'Show more'}
				</a>
			)}
		</>
	);
};
