import { CharacterSheet, StatNode, StatType } from '@shattered-wilds/d12';
import React from 'react';

import { LevelSection } from './LevelSection';
import { PointAllocationWarning } from './PointAllocationWarning';
import { getRealmBackgroundColor } from './shared-logic';
import { StatValueComponent } from './StatValueComponent';

interface StatTreeGridComponentProps {
	characterSheet: CharacterSheet;
	onUpdateCharacterProp: (key: string, value: string) => void;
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
		<div>
			<LevelSection
				tree={tree}
				onUpdateCharacterProp={onUpdateCharacterProp}
				attributeValueNode={<StatValueComponent {...valueProps} node={tree.root} />}
			/>

			{/* One row per realm, with its label followed by its attributes */}
			<div style={{ display: 'grid', gridTemplateColumns: '80px repeat(3, 1fr)', gap: '6px' }}>
				{StatType.realms
					.map(realm => tree.getNode(realm))
					.map(realm => (
						<React.Fragment key={realm.type.name}>
							<RealmLabel realm={realm} valueProps={valueProps} />
							{realm.children.map(attribute => (
								<AttributePanel key={attribute.type.name} attribute={attribute} valueProps={valueProps} />
							))}
						</React.Fragment>
					))}
			</div>
		</div>
	);
};

const AttributePanel: React.FC<{ attribute: StatNode; valueProps: StatValueProps }> = ({ attribute, valueProps }) => {
	return (
		<div
			style={{
				border: '1px solid var(--text)',
				borderRadius: '6px',
				backgroundColor: 'var(--background-alt)',
				overflow: 'hidden',
			}}
		>
			<div
				style={{
					padding: '4px 6px',
					borderBottom: '1px solid var(--text)',
					backgroundColor: 'var(--background)',
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
				}}
			>
				<div style={{ display: 'flex', alignItems: 'center' }}>
					<span style={{ fontWeight: 'bold' }}>{attribute.type.name}</span>
					<PointAllocationWarning node={attribute} />
				</div>
				<StatValueComponent {...valueProps} node={attribute} />
			</div>

			<div style={{ padding: '2px 6px' }}>
				{attribute.children.map((skill, index) => (
					<div
						key={skill.type.name}
						style={{
							display: 'flex',
							justifyContent: 'space-between',
							alignItems: 'center',
							padding: '2px 0',
							...(index < attribute.children.length - 1 && {
								borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
							}),
							fontSize: '0.9em',
						}}
					>
						<span>{skill.type.name}</span>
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
				border: '1px solid var(--text)',
				borderRadius: '6px',
				backgroundColor: getRealmBackgroundColor(realm.type),
				display: 'flex',
				flexDirection: 'column',
				alignItems: 'center',
				justifyContent: 'center',
				gap: '4px',
				padding: '6px 4px',
			}}
		>
			<span
				style={{
					writingMode: 'vertical-rl',
					transform: 'rotate(180deg)',
					textTransform: 'uppercase',
					fontWeight: 'bold',
					fontSize: '1.5em',
				}}
			>
				{realm.type.name}
			</span>
			<StatValueComponent {...valueProps} node={realm} />
			<PointAllocationWarning node={realm} />
		</div>
	);
};
