import { CharacterSheet, ResourceCost, RESOURCES } from '@shattered-wilds/d12';
import { useState } from 'react';

import { ActorLike, ApplicationV2Instance, showNotification } from '../foundry-shim.js';
import { consumeActionResources } from '../helpers/resources.js';
import { ReactModal } from './react-modal.js';

interface ConsumeResourceModalOptions {
	parent: ApplicationV2Instance;
	actor: ActorLike;
	characterSheet: CharacterSheet;
	costs: ResourceCost[];
	actionName: string;
}

export const openConsumeResourceModal = async ({
	parent,
	actor,
	characterSheet,
	costs,
	actionName,
}: ConsumeResourceModalOptions): Promise<void> => {
	const consume = async (adjustedCosts: ResourceCost[]): Promise<boolean> => {
		try {
			await consumeActionResources(actor, adjustedCosts);
			showNotification('info', `Resources consumed for ${actionName}`);
			return true;
		} catch (error) {
			console.error('Failed to consume resources:', error);
			showNotification('error', 'Failed to consume resources');
			return false;
		}
	};

	await ReactModal.open({
		id: 'sw-consume-resource-modal',
		parent,
		title: `Consume Resources - ${actionName}`,
		width: 450,
		render: close => {
			const onConsume = async (adjustedCosts: ResourceCost[]) => {
				if (await consume(adjustedCosts)) close();
			};
			return <ConsumeResources characterSheet={characterSheet} costs={costs} onCancel={close} onConsume={onConsume} />;
		},
	});
};

interface ConsumeResourcesProps {
	characterSheet: CharacterSheet;
	costs: ResourceCost[];
	onCancel: () => void;
	onConsume: (adjustedCosts: ResourceCost[]) => Promise<void>;
}

const ConsumeResources = ({ characterSheet, costs, onCancel, onConsume }: ConsumeResourcesProps) => {
	const [adjustedCosts, setAdjustedCosts] = useState(costs);
	const canAfford = adjustedCosts.every(cost => characterSheet.getResource(cost.resource).current >= cost.amount);

	const setCost = (index: number, cost: ResourceCost) => {
		setAdjustedCosts(current => current.with(index, cost));
	};

	return (
		<div className='sw-consume-resource-modal'>
			<div className='sw-consume-modal-header'>
				<h3>
					<i className='fas fa-coins'></i> Consume Resources
				</h3>
			</div>

			<div className='sw-consume-modal-content'>
				<div className='sw-consume-resources-list'>
					{adjustedCosts.map((cost, index) => (
						<CostRow
							key={cost.resource}
							characterSheet={characterSheet}
							cost={cost}
							onChange={changed => setCost(index, changed)}
						/>
					))}
				</div>
			</div>

			<div className='sw-consume-modal-footer'>
				<button type='button' className='sw-consume-modal-btn cancel' onClick={onCancel}>
					<i className='fas fa-times'></i> Cancel
				</button>
				<button
					type='button'
					className='sw-consume-modal-btn confirm'
					disabled={!canAfford}
					onClick={() => void onConsume(adjustedCosts)}
				>
					<i className='fas fa-check'></i> Consume
				</button>
			</div>
		</div>
	);
};

interface CostRowProps {
	characterSheet: CharacterSheet;
	cost: ResourceCost;
	onChange: (cost: ResourceCost) => void;
}

const CostRow = ({ characterSheet, cost, onChange }: CostRowProps) => {
	const { shortName } = RESOURCES[cost.resource];
	const { current, max } = characterSheet.getResource(cost.resource);
	const insufficient = current < cost.amount ? 'insufficient' : '';

	const adjust = (delta: number) => onChange(new ResourceCost({ ...cost, amount: cost.amount + delta }));

	return (
		<div className='sw-consume-resource-item'>
			<div className='sw-consume-resource-info'>
				<div className={`sw-consume-resource-name ${insufficient}`}>{shortName}</div>
				<div className='sw-consume-resource-available'>
					{current}/{max} available
				</div>
			</div>

			<div className='sw-consume-resource-controls'>
				{cost.variable && (
					<button
						type='button'
						className='sw-consume-adjust-btn'
						aria-label={`Decrease ${shortName} cost`}
						disabled={cost.amount <= 0}
						onClick={() => adjust(-1)}
					>
						<i className='fas fa-minus'></i>
					</button>
				)}
				<div className={`sw-consume-cost-amount ${insufficient}`}>{cost.amount}</div>
				{cost.variable && (
					<button
						type='button'
						className='sw-consume-adjust-btn'
						aria-label={`Increase ${shortName} cost`}
						onClick={() => adjust(1)}
					>
						<i className='fas fa-plus'></i>
					</button>
				)}
			</div>
		</div>
	);
};
