import {
	CharacterSheet,
	CircumstancesSection,
	Resource,
	RESOURCES,
	StatNode,
	StatTree,
	StatType,
} from '@shattered-wilds/d12';
import React from 'react';

import { getRealmColorWithAlpha } from '../stat-tree/shared-logic';

import { Bold, Dash, ValueBox } from './print-friendly-commons';

const REALM_RESOURCES = [
	{ realm: StatType.Body, resource: Resource.VitalityPoint },
	{ realm: StatType.Mind, resource: Resource.FocusPoint },
	{ realm: StatType.Soul, resource: Resource.SpiritPoint },
];

export const PrintFriendlyTree = ({ characterSheet }: { characterSheet: CharacterSheet }) => {
	const statTree = characterSheet.getStatTree();
	const { resources } = CircumstancesSection.create({ characterSheet });

	return (
		<div style={{ display: 'flex', gap: '1rem' }}>
			{/* Vertical Realm Labels Column */}
			<div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
				{REALM_RESOURCES.map(({ realm, resource }) => (
					<RealmLabel
						key={realm.name}
						statTree={statTree}
						statType={realm}
						resource={resource}
						maxResource={resources[resource].max}
					/>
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
					<AttributePanel key={attribute.name} statTree={statTree} statType={attribute} />
				))}
			</div>
		</div>
	);
};

const ModifierBox = ({ statTree, statNode }: { statTree: StatTree; statNode: StatNode }) => {
	const modifier = statTree.getModifier(statNode.type);
	return <ValueBox value={modifier.value} />;
};

const RealmLabel: React.FC<{
	statTree: StatTree;
	statType: StatType;
	resource: Resource;
	maxResource: number;
}> = ({ statTree, statType, resource, maxResource }) => {
	return (
		<div
			style={{
				width: '120px',
				display: 'flex',
			}}
		>
			<div
				style={{
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					justifyContent: 'center',
					gap: '0.5rem',
					padding: '1rem 0.5rem',
					boxSizing: 'border-box',
				}}
			>
				<ModifierBox statTree={statTree} statNode={statTree.getNode(statType)} />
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
						textDecoration: 'underline',
						textDecorationColor: getRealmColorWithAlpha(statType, 1),
					}}
				>
					<span>{statType.name}</span>
				</div>
			</div>
			<div
				style={{
					flex: 1,
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					justifyContent: 'start',
					border: '1px solid black',
					gap: '4px',
				}}
			>
				<Bold>{RESOURCES[resource].shortCode}</Bold>
				{Array.from({ length: maxResource }, (_, idx) => (
					<div key={idx} style={{ width: '16px', height: '16px', border: '1px solid black' }} />
				))}
			</div>
		</div>
	);
};

const AttributePanel: React.FC<{ statTree: StatTree; statType: StatType }> = ({ statTree, statType }) => {
	const node = statTree.getNode(statType);
	return (
		<div
			style={{
				border: '1px solid black',
				overflow: 'hidden',
				display: 'flex',
				flexDirection: 'column',
			}}
		>
			<div
				style={{
					padding: '0.1em 0.75rem',
					borderBottom: '1px solid black',
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
				}}
			>
				<Bold>{statType.name}</Bold>
				<Dash />
				<ModifierBox statTree={statTree} statNode={node} />
			</div>

			<div style={{ padding: '0.5rem 0.75rem' }}>
				{node.children.map(skill => (
					<div
						key={skill.type.name}
						style={{
							display: 'flex',
							justifyContent: 'space-between',
							alignItems: 'center',
							padding: '0.1em 0',
						}}
					>
						<span>{skill.type.name}</span>
						<Dash />
						<ModifierBox statTree={statTree} statNode={skill} />
					</div>
				))}
			</div>
		</div>
	);
};
