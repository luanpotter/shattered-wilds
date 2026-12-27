import { CharacterSheet, ResourceCost, RESOURCES } from '@shattered-wilds/d12';
import { useState } from 'react';

import { ActorLike, ApplicationV2Instance } from '../foundry-shim.js';
import { payCosts, type Payment } from '../helpers/payment.js';
import { Button } from './button.js';
import { ModalForm, ModalRow } from './modal-form.js';
import { ReactModal } from './react-modal.js';

interface ConsumeResourceModalOptions extends Payment {
	parent: ApplicationV2Instance;
	actor: ActorLike;
	characterSheet: CharacterSheet;
}

export const openConsumeResourceModal = async ({
	parent,
	actor,
	characterSheet,
	costs,
	actionName,
}: ConsumeResourceModalOptions): Promise<void> => {
	await ReactModal.open({
		id: 'sw-consume-resource-modal',
		parent,
		title: `Consume Resources - ${actionName}`,
		width: 400,
		render: close => {
			const onConsume = async (adjustedCosts: ResourceCost[]) => {
				if (await payCosts(actor, { costs: adjustedCosts, actionName })) close();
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
		<ModalForm
			submitLabel='Consume'
			canSubmit={canAfford}
			onSubmit={() => void onConsume(adjustedCosts)}
			onCancel={onCancel}
		>
			<div>
				{adjustedCosts.map((cost, index) => (
					<CostRow
						key={cost.resource}
						characterSheet={characterSheet}
						cost={cost}
						onChange={changed => setCost(index, changed)}
					/>
				))}
			</div>
		</ModalForm>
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
	const isInsufficient = current < cost.amount;

	const adjust = (delta: number) => onChange(new ResourceCost({ ...cost, amount: cost.amount + delta }));

	return (
		<ModalRow label={shortName} note={`${current}/${max} available`} {...(isInsufficient && { variant: 'error' })}>
			{cost.variable && (
				<Button
					icon='fa-minus'
					aria-label={`Decrease ${shortName} cost`}
					disabled={cost.amount <= 0}
					onClick={() => adjust(-1)}
				/>
			)}
			{cost.amount}
			{cost.variable && <Button icon='fa-plus' aria-label={`Increase ${shortName} cost`} onClick={() => adjust(1)} />}
		</ModalRow>
	);
};
