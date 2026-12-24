import { CharacterSheet, StatNode, StatType } from '@shattered-wilds/d12';
import React from 'react';

import { LevelSection } from './LevelSection';
import { PointAllocationWarning } from './PointAllocationWarning';
import { getRealmBackgroundColor } from './shared-logic';
import { StatValueComponent } from './StatValueComponent';

interface StatTreeGridComponentProps {
	characterSheet: CharacterSheet;
	onUpdateCharacterProp: (key: string, value: string) => void;
	disabled?: boolean;
	characterId: string;
}

/** Everything that is needed to render the value of any given node. */
type StatValueProps = Omit<React.ComponentProps<typeof StatValueComponent>, 'node'>;

export const StatTreeGridComponent: React.FC<StatTreeGridComponentProps> = ({
	characterSheet,
	onUpdateCharacterProp,
	characterId,
}) => {
	const tree = characterSheet.getStatTree();
	const valueProps: StatValueProps = { characterSheet, tree, onUpdateCharacterProp, characterId };

	return (
		<div style={{ width: '100%', padding: '1rem', boxSizing: 'border-box' }}>
			{/* Level Section */}
			<LevelSection
				tree={tree}
				onUpdateCharacterProp={onUpdateCharacterProp}
				attributeValueNode={<StatValueComponent {...valueProps} node={tree.root} />}
				variant='default'
			/>

			{/* Main Grid Layout */}
			<div style={{ display: 'flex', gap: '1rem' }}>
				{/* Vertical Realm Labels Column */}
				<div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
					{StatType.realms.map(realm => (
						<RealmLabel key={realm.name} realm={tree.getNode(realm)} valueProps={valueProps} />
					))}
				</div>

				{/* 3x3 Attribute Grid, with one row per realm */}
				<div
					style={{
						display: 'grid',
						gridTemplateColumns: 'repeat(3, 1fr)',
						gridTemplateRows: 'repeat(3, 1fr)',
						gap: '1rem',
						flex: 1,
					}}
				>
					{StatType.attributes.map(attribute => (
						<AttributePanel key={attribute.name} attribute={tree.getNode(attribute)} valueProps={valueProps} />
					))}
				</div>
			</div>
		</div>
	);
};

const AttributePanel: React.FC<{ attribute: StatNode; valueProps: StatValueProps }> = ({ attribute, valueProps }) => {
	return (
		<div
			style={{
				border: '1px solid var(--text)',
				borderRadius: '8px',
				backgroundColor: 'var(--background-alt)',
				overflow: 'hidden',
				display: 'flex',
				flexDirection: 'column',
			}}
		>
			{/* Header */}
			<div
				style={{
					padding: '0.75rem',
					borderBottom: '1px solid var(--text)',
					backgroundColor: 'var(--background)',
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
				}}
			>
				<div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
					<span style={{ fontWeight: 'bold', fontSize: '1.1rem' }}>{attribute.type.name}</span>
					<PointAllocationWarning node={attribute} />
				</div>
				<StatValueComponent {...valueProps} node={attribute} />
			</div>

			{/* Skills */}
			<div style={{ padding: '0.5rem 0.75rem' }}>
				{attribute.children.map((skill, index) => (
					<div
						key={skill.type.name}
						style={{
							display: 'flex',
							justifyContent: 'space-between',
							alignItems: 'center',
							padding: '0.25rem 0',
							...(index < attribute.children.length - 1 && {
								borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
							}),
							fontSize: '0.9rem',
						}}
					>
						<span style={{ flex: 1 }}>{skill.type.name}</span>
						<StatValueComponent {...valueProps} node={skill} />
					</div>
				))}
			</div>
		</div>
	);
};

const RealmLabel: React.FC<{ realm: StatNode; valueProps: StatValueProps }> = ({ realm, valueProps }) => {
	return (
		<div
			style={{
				width: '120px',
				height: '100%',
				border: '1px solid var(--text)',
				borderRadius: '8px',
				backgroundColor: getRealmBackgroundColor(realm.type),
				display: 'flex',
				flexDirection: 'column',
				alignItems: 'center',
				justifyContent: 'center',
				gap: '0.5rem',
				padding: '1rem 0.5rem',
				boxSizing: 'border-box',
			}}
		>
			<div
				style={{
					writingMode: 'vertical-lr',
					textOrientation: 'mixed',
					textTransform: 'uppercase',
					fontWeight: 'bold',
					fontSize: '2rem',
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					gap: '0.5rem',
					transform: 'rotate(180deg)',
				}}
			>
				<span>{realm.type.name}</span>
			</div>
			<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
				<StatValueComponent {...valueProps} node={realm} />
				<PointAllocationWarning node={realm} />
			</div>
		</div>
	);
};
