import { NodeStatModifier, StatNode, StatType } from '@shattered-wilds/d12';

import { SheetActions } from './sheet-actions.js';
import { Clickable } from './sheet-fields.js';
import { useSheet } from './sheet-state.js';

export const StatsTab = () => {
	const statTree = useSheet().characterSheet.getStatTree();
	const realms = StatType.realms.map(realm => statTree.getNode(realm));

	return (
		<div className='stat-tree-grid'>
			<div className='level-section'>
				<div className='level-display'>
					<span className='level-label'>Level:</span>
					<StatValue node={statTree.root} />
				</div>
			</div>

			<div className='stat-grid-container'>
				<div className='realm-labels'>
					{realms.map(realm => (
						<div key={realm.type.name} className={`realm-label ${realm.type.name}`}>
							<div className='realm-name'>{realm.type.name}</div>
							<StatValue node={realm} />
						</div>
					))}
				</div>

				<div className='attributes-grid'>
					{realms
						.flatMap(realm => realm.children)
						.map(attribute => (
							<AttributePanel key={attribute.type.name} attribute={attribute} />
						))}
				</div>
			</div>
		</div>
	);
};

const AttributePanel = ({ attribute }: { attribute: StatNode }) => (
	<div className='attribute-panel'>
		<div className='attribute-header'>
			<span className='attribute-name'>{attribute.type.name}</span>
			<StatValue node={attribute} />
		</div>
		<div className='skills-list'>
			{attribute.children.map(skill => (
				<div key={skill.type.name} className='skill-row'>
					<span className='skill-name'>{skill.type.name}</span>
					<StatValue node={skill} />
				</div>
			))}
		</div>
	</div>
);

const StatValue = ({ node }: { node: StatNode }) => {
	const sheet = useSheet();
	const modifier = sheet.characterSheet.getStatTree().getNodeModifier(node);
	const warnings = getWarnings(node, modifier);
	const tooltip = [...modifier.appliedModifiers.map(mod => mod.description), ...warnings].join('\n');
	const icon = warnings.length > 0 ? 'warning fa-exclamation-triangle' : 'info fa-info-circle';

	return (
		<Clickable
			className='stat-value stat-clickable'
			title={`Click for modal • Shift+Click for quick ${node.type.name} roll`}
			onClick={modifiers => SheetActions.rollStat(sheet, node.type, modifiers)}
		>
			<span className='points-circle' title={tooltip}>
				{node.points}
			</span>
			<span className='modifier-value' title={tooltip}>
				{modifier.value.description}
				{tooltip && <i className={`stat-icon fas ${icon}`} title={tooltip}></i>}
			</span>
			<i className='fas fa-dice-d12 dice-icon'></i>
		</Clickable>
	);
};

const getWarnings = (node: StatNode, modifier: NodeStatModifier): string[] => {
	const { wasLevelCapped, baseValuePreCap, baseValue } = modifier;
	const levelCap = wasLevelCapped
		? [`This stat was capped from ${baseValuePreCap.description} to ${baseValue.description}.`]
		: [];
	return [...levelCap, ...getUnallocatedWarnings(node)];
};

const getUnallocatedWarnings = (node: StatNode): string[] => {
	if (!node.childrenHaveUnallocatedPoints) return [];
	if (!node.hasUnallocatedPoints) return ['Children contain unallocated points.'];
	return [
		`Contains ${node.unallocatedPoints} unallocated points.`,
		`${node.allocatedPoints} / ${node.allocatablePoints} points allocated.`,
	];
};
