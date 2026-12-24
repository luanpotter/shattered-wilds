import { Prose } from '@shattered-wilds/commons';
import { METADATA_CLASSES, StatTypeName, WikiDatum } from '@shattered-wilds/d12';
import React from 'react';

import { Button } from '../shared/Button';
import { RichText } from '../shared/RichText';
import { WikiLink } from '../shared/WikiLink';

interface LexiconModalProps {
	entry: WikiDatum;
	onClose: () => void;
}

export const LexiconModal: React.FC<LexiconModalProps> = ({ entry, onClose }) => {
	return (
		<div style={{ display: 'flex', flexDirection: 'column' }}>
			<div className='item-header'>
				<div className='item-metadata'>
					{entry.metadata.map(({ metadataClass, key, value }, index) => {
						const css = METADATA_CLASSES[metadataClass];
						return (
							<span key={index} style={{ color: css.color }}>
								{key.slug ? <WikiLink slug={key.slug} title={key.text} overrideStyle={true} /> : key.text}
								{value !== undefined && (
									<>
										:{' '}
										{value.slug ? (
											<WikiLink slug={value.slug} title={`${value.text}`} overrideStyle={true} />
										) : (
											value.text
										)}
									</>
								)}
							</span>
						);
					})}
				</div>

				<Breadcrumb entry={entry} />
			</div>
			<div
				style={{
					margin: '0.5rem 0 0 0',
					color: 'var(--text-light)',
					fontSize: '0.9em',
					marginBottom: '0.5rem',
					borderBottom: '1px solid var(--border)',
					textAlign: 'justify',
					padding: '0 0.5em 0.5em 0.5em',
					maxHeight: '60vh',
					overflowY: 'scroll',
				}}
			>
				<RichText>{entry.content}</RichText>
				{renderExtraContent(entry)}
			</div>
			<Button variant='inline' onClick={onClose} title='Close' />
		</div>
	);
};

const Breadcrumb: React.FC<{ entry: WikiDatum }> = ({ entry }) => {
	const { group, groupSlug } = entry;
	if (!group || !groupSlug) {
		return null;
	}
	return (
		entry.group && (
			<div className='breadcrumb'>
				<WikiLink slug={groupSlug} title={`← ${group.replace(/_/g, ' ')}`} />
			</div>
		)
	);
};

const renderExtraContent = (entry: WikiDatum) => {
	if (entry.group === 'Stat') {
		return renderStatExtraContent(entry);
	}
	return null;
};

interface AttributeExtraFields {
	longDescription?: Prose;
	hierarchy?: string;
	childHierarchy?: string;
	parent?: string;
	parentSlug?: string;
	children?: StatTypeName[];
	exampleUsages?: Prose[];
}

const renderStatExtraContent = (lexicon: WikiDatum & AttributeExtraFields) => {
	return (
		<>
			{lexicon.longDescription ? <RichText>{lexicon.longDescription}</RichText> : null}
			{lexicon.parent ? (
				<p>
					<strong>{lexicon.title}</strong> is a {lexicon.hierarchy} of{' '}
					<WikiLink slug={lexicon.parent} title={lexicon.parent} />.
				</p>
			) : null}
			{lexicon.children && lexicon.children.length > 0 ? (
				<>
					<p>It has the following {lexicon.childHierarchy}s:</p>
					<ul>
						{lexicon.children.map(child => (
							<li key={child}>
								<WikiLink slug={child} title={child} />
							</li>
						))}
					</ul>
				</>
			) : null}
			{lexicon.exampleUsages && lexicon.exampleUsages.length > 0 ? (
				<>
					<h3>Example Usages</h3>
					<ul>
						{lexicon.exampleUsages.map((usage, index) => (
							<li key={index}>
								<RichText>{usage}</RichText>
							</li>
						))}
					</ul>
				</>
			) : null}
		</>
	);
};
