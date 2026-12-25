import { Prose, slugify } from '@shattered-wilds/commons';
import { wikiPath } from '@shattered-wilds/d12';

/** Renders game text as HTML. */
export const processRichText = (text: Prose): string => {
	let processed = `${text}`;

	// First, protect code blocks from other processing
	const codeBlocks: string[] = [];
	processed = processed.replace(/`([^`]+)`/g, (_match, code) => {
		const placeholder = `__CODE_BLOCK_${codeBlocks.length}__`;
		codeBlocks.push(code);
		return placeholder;
	});

	// Process wiki links: [[Link Text]] or [[Link Text | Display Text]]
	processed = processed.replace(/\[\[([^\]|]+)(\|([^\]]+))?\]\]/g, (_match, linkText, _, displayText) => {
		const display = displayText ? displayText.trim() : linkText.trim();
		return `<a href="https://d12.nexus${wikiPath(slugify(linkText))}" target="_blank" rel="noopener">${display}</a>`;
	});

	// Process basic markdown
	// Important: Process bold BEFORE italic to avoid conflicts with **
	// Bold: **text**
	processed = processed.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

	// Italic: *text* but NOT **text** (already processed)
	// Use negative lookahead/lookbehind to avoid matching asterisks from bold
	processed = processed.replace(/(?<!\*)\*(?!\*)([^*]+)\*(?!\*)/g, '<em>$1</em>');

	// Also support underscore italics: _text_ (but not in the middle of words)
	processed = processed.replace(/\b_([^_]+)_\b/g, '<em>$1</em>');

	// Restore code blocks with proper inline styling
	codeBlocks.forEach((code, index) => {
		const placeholder = `__CODE_BLOCK_${index}__`;
		processed = processed.replace(placeholder, `<code>${code}</code>`);
	});

	// Line breaks
	processed = processed.replace(/\n/g, '<br>');

	return processed;
};
