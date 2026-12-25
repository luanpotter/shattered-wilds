import { METADATA_CLASSES, WikiDatum, WikiDatumOf } from '@shattered-wilds/d12';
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
				{entry.kind === 'stat' && <StatDetails stat={entry} />}
			</div>
			<Button variant='inline' onClick={onClose} title='Close' />
		</div>
	);
};

const Breadcrumb: React.FC<{ entry: WikiDatum }> = ({ entry }) => {
	const { group } = entry;
	if (!group) {
		return null;
	}
	return (
		<div className='breadcrumb'>
			<WikiLink slug={group.slug} title={`← ${group.name}`} />
		</div>
	);
};

const StatDetails: React.FC<{ stat: WikiDatumOf<'stat'> }> = ({ stat }) => {
	return (
		<>
			{stat.longDescription ? <RichText>{stat.longDescription}</RichText> : null}
			{stat.parent ? (
				<p>
					<strong>{stat.title}</strong> is a {stat.hierarchy} of{' '}
					<WikiLink slug={stat.parent.slug} title={stat.parent.name} />.
				</p>
			) : null}
			{stat.children.length > 0 ? (
				<>
					<p>It has the following {stat.childHierarchy}s:</p>
					<ul>
						{stat.children.map(({ name, slug }) => (
							<li key={slug}>
								<WikiLink slug={slug} title={name} />
							</li>
						))}
					</ul>
				</>
			) : null}
			{stat.exampleUsages.length > 0 ? (
				<>
					<h3>Example Usages</h3>
					<ul>
						{stat.exampleUsages.map((usage, index) => (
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
