import { Prose } from '@shattered-wilds/commons';
import type { ComponentProps } from 'react';

import { processRichText } from './rich-text.js';

interface RichTextProps extends Pick<ComponentProps<'div'>, 'className' | 'ref'> {
	text: Prose;
}

/** `Prose` is always safe to render, as anything typed by a player is escaped. */
export const RichText = ({ text, ...divProps }: RichTextProps) => (
	<div {...divProps} dangerouslySetInnerHTML={{ __html: processRichText(text) }} />
);
