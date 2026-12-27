import { Prose } from '@shattered-wilds/commons';

import { processRichText } from './rich-text.js';

/** `Prose` is always safe to render, as anything typed by a player is escaped. */
export const RichText = ({ text, className }: { text: Prose; className?: string }) => (
	<div className={className} dangerouslySetInnerHTML={{ __html: processRichText(text) }} />
);
