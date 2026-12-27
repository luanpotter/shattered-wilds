import { AttackOutcome, Item, RESOURCES } from '@shattered-wilds/d12';
import React from 'react';

import { describeHexes } from '../../types/grid-actions';
import { LabeledCheckbox } from '../shared/LabeledCheckbox';
import LabeledDropdown from '../shared/LabeledDropdown';

interface AttackOutcomeFieldsProps {
	outcome: AttackOutcome;
	isUsingShift: boolean;
	onChangeIsUsingShift: (isUsingShift: boolean) => void;
	/** What the defender can be disarmed of. */
	heldItems: Item[];
	disarmedItem: Item | undefined;
	onChangeDisarmedItem: (item: Item) => void;
	/** Whether there is a free hex to push the defender into. */
	canPush: boolean;
}

/** What an attack does to its target, with the choices that the attacker has about it. */
export const AttackOutcomeFields: React.FC<AttackOutcomeFieldsProps> = ({
	outcome,
	isUsingShift,
	onChangeIsUsingShift,
	heldItems,
	disarmedItem,
	onChangeDisarmedItem,
	canPush,
}) => {
	const { hit, shifts, missingShifts, damage, condition, shiftCondition, push, disarms } = outcome;

	const style: React.CSSProperties = {
		marginTop: '20px',
		padding: '16px',
		backgroundColor: hit ? 'rgba(0, 255, 0, 0.1)' : 'rgba(255, 0, 0, 0.1)',
		border: `1px solid ${hit ? 'green' : 'red'}`,
		borderRadius: '4px',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		gap: '4px',
	};

	return (
		<div style={style}>
			<h4 style={{ margin: 0 }}>
				{hit ? '🎯 HIT!' : '🛡️ MISS!'}
				{shifts > 0 && ` (${describeShifts(shifts)})`}
			</h4>
			{missingShifts > 0 && <div>Beats the defense, but needs {describeShifts(missingShifts)} more</div>}
			{damage && damage.amount > 0 && (
				<div>
					Damage: {damage.amount} {RESOURCES[damage.resource].shortCode}
				</div>
			)}
			{condition && <div>Causes {condition}</div>}
			{push && (
				<div>{canPush ? `Pushed ${describeHexes(push)} away` : 'Stays in place: no free hex to be pushed into'}</div>
			)}
			{shiftCondition && (
				<LabeledCheckbox
					label={`Use a Shift: ${shiftCondition}`}
					checked={isUsingShift}
					onChange={onChangeIsUsingShift}
				/>
			)}
			{disarms && !disarmedItem && <div>Not holding anything to drop</div>}
			{disarms && disarmedItem && (
				<LabeledDropdown
					label='Drops'
					variant='inline'
					value={disarmedItem}
					options={heldItems}
					describe={item => item.name}
					onChange={onChangeDisarmedItem}
				/>
			)}
		</div>
	);
};

const describeShifts = (shifts: number): string => (shifts === 1 ? '1 Shift' : `${shifts} Shifts`);
