import type { Check } from '@shattered-wilds/d12';

import { ModalRow } from './modal-form.js';

/** Everything that adds up to the modifier of a check. */
export const CheckBreakdown = ({ check }: { check: Check }) => (
	<div>
		{check.statModifier.breakdown().map(({ name, value }) => (
			<ModalRow key={name} label={name}>
				{value}
			</ModalRow>
		))}
		<ModalRow label='Total' variant='total'>
			{check.modifierValue.description}
		</ModalRow>
	</div>
);
