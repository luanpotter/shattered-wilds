import { AppliedCircumstance, CircumstancesSection } from '@shattered-wilds/d12';

import { CircumstanceKind, CONDITION_KIND, CONSEQUENCE_KIND } from '../helpers/circumstances.js';
import { SheetActions } from './sheet-actions.js';
import { useSheet } from './sheet-state.js';

/** A summary of the conditions and consequences, which are described in their own tab. */
export const CircumstanceChips = () => {
	const { characterSheet } = useSheet();
	const { conditions, consequences } = CircumstancesSection.create({ characterSheet });

	return (
		<div className='circumstance-chips'>
			<KindChips kind={CONDITION_KIND} circumstances={conditions} />
			<KindChips kind={CONSEQUENCE_KIND} circumstances={consequences} />
		</div>
	);
};

interface KindChipsProps<T extends string> {
	kind: CircumstanceKind<T>;
	circumstances: AppliedCircumstance<T>[];
}

const KindChips = <T extends string>({ kind, circumstances }: KindChipsProps<T>) => {
	const sheet = useSheet();

	return (
		<>
			{circumstances.map(({ name, rank }) => (
				<div key={name} className='circumstance-chip'>
					<button type='button' title='See details' onClick={() => sheet.updateState({ tab: 'circumstances' })}>
						{name}
						{kind.definitions[name].ranked && ` (${rank})`}
					</button>
					<button
						type='button'
						title={`Remove ${name}`}
						aria-label={`Remove ${name}`}
						onClick={() => SheetActions.removeCircumstance(sheet, kind, name)}
					>
						<i className='fas fa-times'></i>
					</button>
				</div>
			))}
			<div className='circumstance-chip'>
				<button type='button' title={`Add ${kind.label}`} onClick={() => SheetActions.addCircumstance(sheet, kind)}>
					<i className='fas fa-plus'></i> {kind.label}
				</button>
			</div>
		</>
	);
};
